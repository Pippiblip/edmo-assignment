import { NextRequest, NextResponse } from "next/server";
import { requireMarketingRole } from "@/lib/auth/rbac";
import type { ChatProposal, ChatResponse } from "@/lib/api/client";
import {
  isAllowedProposal,
  parseOfflineIntent,
  type ChatAssetContext,
} from "@/lib/chat/intent";

type HistoryItem = { role: "user" | "assistant"; content: string };

function parseHistory(raw: unknown): HistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is HistoryItem =>
        typeof m === "object" &&
        m !== null &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.trim() }));
}

function hasValidBriefBody(p: ChatProposal): boolean {
  if (p.method !== "POST" || p.endpoint !== "/api/campaigns") return true;
  const b = p.body as Record<string, unknown> | undefined;
  return Boolean(
    b &&
      typeof b.eventType === "string" &&
      b.eventType.trim() &&
      typeof b.program === "string" &&
      b.program.trim() &&
      typeof b.title === "string" &&
      b.title.trim() &&
      typeof b.eventDate === "string" &&
      !Number.isNaN(Date.parse(b.eventDate)) &&
      typeof b.audience === "string" &&
      b.audience.trim() &&
      typeof b.regGoal === "number" &&
      b.regGoal > 0 &&
      typeof b.paidBudget === "number" &&
      b.paidBudget >= 0
  );
}

async function tryLlmProposal(
  message: string,
  history: HistoryItem[],
  campaignId?: string,
  assets: ChatAssetContext[] = []
): Promise<ChatResponse | null> {
  const key = process.env.LLM_API_KEY?.trim();
  if (!key) return null;

  const url =
    process.env.LLM_API_URL ??
    `${(process.env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1").replace(/\/+$/, "")}/chat/completions`;
  const model = process.env.LLM_MODEL ?? "openai/gpt-oss-20b";
  const today = new Date().toISOString().slice(0, 10);
  const contextNote = campaignId
    ? `Open campaignId: ${campaignId}. Assets: ${JSON.stringify(assets)}.`
    : "No campaign is currently open.";

  const res = await fetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            `Today is ${today}. Propose actions only; never claim an action already ran.`,
            "Combine details across earlier turns in the conversation (for example, if the user previously gave a webinar date and now replies with the program name, build the full proposal immediately).",
            'Return JSON: { "reply": string, "proposal"?: { "label": string, "summary": string, "method": "POST"|"PATCH", "endpoint": string, "body"?: object, "diff"?: [{"field":string,"before":string,"after":string}] } }.',
            "Allowed endpoints ONLY:",
            '1) Create campaign brief: POST /api/campaigns with body { "eventType": string, "program": string, "title": string, "eventDate": ISO-8601 future date string, "audience": string (default "Prospective students"), "regGoal": integer > 0 (default 120), "paidBudget": number >= 0 }. NEVER invent or default "program" or "paidBudget". If the user explicitly says $0, free, or organic-only, set paidBudget to 0; otherwise, if either "program" or "paidBudget" is missing across the conversation, omit "proposal" and ask for the missing detail(s).',

            "2) Approve plan: POST /api/campaigns/<campaignId>/plan/approve",
            '3) Edit asset: PATCH /api/campaigns/<campaignId>/assets/<assetId> with body { "content": full updated asset content } and diff',
            "4) Launch: POST /api/campaigns/<campaignId>/launch",
            contextNote,
          ].join(" "),
        },
        ...history,
        { role: "user", content: message },
      ],
    }),
  });

  if (!res.ok) throw new Error(`LLM status ${res.status}`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) return null;
  const parsed = JSON.parse(raw) as ChatResponse;
  if (typeof parsed.reply !== "string") return null;
  if (parsed.proposal && (!isAllowedProposal(parsed.proposal) || !hasValidBriefBody(parsed.proposal))) {
    console.warn("[chat] rejected invalid proposal:", parsed.proposal);
    return null;
  }
  return parsed;
}

export async function POST(req: NextRequest) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { message, campaignId, context, history } = (await req.json().catch(() => ({}))) as {
    message?: string;
    campaignId?: string;
    context?: { assets?: ChatAssetContext[] };
    history?: unknown;
  };

  if (!message?.trim()) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const msg = message.trim();
  const assets = context?.assets ?? [];
  const cleanHistory = parseHistory(history);
  const offline = parseOfflineIntent(msg, campaignId, assets);

  try {
    const llm = await tryLlmProposal(msg, cleanHistory, campaignId, assets);
    if (llm?.proposal) return NextResponse.json(llm);
    if (llm && !offline.proposal) return NextResponse.json(llm);
  } catch {
    return NextResponse.json({ ...offline, fallbackNote: "LLM unavailable; used offline parser." });
  }

  return NextResponse.json(offline);
}
