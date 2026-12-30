import { NextRequest, NextResponse } from "next/server";
import { requireMarketingRole } from "@/lib/auth/rbac";
import type { ChatResponse } from "@/lib/api/client";
import {
  isAllowedProposal,
  parseOfflineIntent,
  type ChatAssetContext,
} from "@/lib/chat/intent";

async function tryLlmProposal(
  message: string,
  campaignId?: string,
  assets: ChatAssetContext[] = []
): Promise<ChatResponse | null> {
  const key = process.env.LLM_API_KEY ?? process.env.GROQ_API_KEY;
  if (!key) return null;

  const baseUrl = process.env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1";
  const model = process.env.LLM_MODEL ?? "openai/gpt-oss-20b";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Return JSON { "reply": string, "proposal"?: { "label": string, "summary": string, "method": "POST"|"PATCH", "endpoint": string, "body"?: object, "diff"?: [{"field":string,"before":string,"after":string}] } }. Propose only; never execute.',
        },
        { role: "user", content: JSON.stringify({ message, campaignId, assets }) },
      ],
    }),
  });

  if (!res.ok) throw new Error(`LLM status ${res.status}`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) return null;
  const parsed = JSON.parse(raw) as ChatResponse;
  if (typeof parsed.reply !== "string") return null;
  if (parsed.proposal && !isAllowedProposal(parsed.proposal)) delete parsed.proposal;
  return parsed;
}

export async function POST(req: NextRequest) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { message, campaignId, context } = (await req.json().catch(() => ({}))) as {
    message?: string;
    campaignId?: string;
    context?: { assets?: ChatAssetContext[] };
  };

  if (!message?.trim()) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const assets = context?.assets ?? [];
  try {
    const llm = await tryLlmProposal(message.trim(), campaignId, assets);
    if (llm) return NextResponse.json(llm);
  } catch {
    const fallback = parseOfflineIntent(message.trim(), campaignId, assets);
    return NextResponse.json({ ...fallback, fallbackNote: "LLM unavailable; used offline parser." });
  }

  return NextResponse.json(parseOfflineIntent(message.trim(), campaignId, assets));
}
