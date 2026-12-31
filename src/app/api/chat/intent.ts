import type { ChatProposal, ChatResponse } from "@/lib/api/client";

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

export interface ChatAssetContext {
  id: string;
  type: "AD_COPY" | "LANDING_PAGE" | "REG_FORM";
  channel?: string;
  content: Record<string, unknown>;
}

const ALLOWED_ENDPOINT =
  /^\/api\/campaigns(\/[a-zA-Z0-9_-]+(\/(plan|plan\/approve|launch|assets\/[a-zA-Z0-9_-]+))?)?$/;

export function isAllowedProposal(p: unknown): p is ChatProposal {
  if (!p || typeof p !== "object") return false;
  const x = p as Partial<ChatProposal>;
  return (
    typeof x.label === "string" &&
    typeof x.summary === "string" &&
    (x.method === "POST" || x.method === "PATCH") &&
    typeof x.endpoint === "string" &&
    ALLOWED_ENDPOINT.test(x.endpoint)
  );
}

function parseUpcomingDate(text: string): string {
  const m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/i);
  const now = new Date();
  if (!m) return new Date(now.getTime() + 21 * 86400_000).toISOString();
  const month = MONTHS[m[1].slice(0, 3).toLowerCase()];
  const day = Number.parseInt(m[2], 10);
  const candidate = new Date(Date.UTC(now.getFullYear(), month, day, 17, 0, 0));
  if (candidate.getTime() < now.getTime()) candidate.setUTCFullYear(now.getFullYear() + 1);
  return candidate.toISOString();
}

export function parseOfflineIntent(
  message: string,
  campaignId?: string,
  assets: ChatAssetContext[] = []
): ChatResponse {
  const lower = message.toLowerCase();

  if (campaignId && /\blaunch\b/.test(lower)) {
    return {
      reply: "Ready to launch this campaign once all drafts are approved.",
      proposal: {
        label: "Launch campaign",
        summary: "Lock plan and assets and launch the campaign.",
        method: "POST",
        endpoint: `/api/campaigns/${campaignId}/launch`,
      },
    };
  }

  if (campaignId && /\bapprove\b.*\bplan\b|\bgenerate\b.*\bdraft/.test(lower)) {
    return {
      reply: "I can approve the current channel plan and generate drafts.",
      proposal: {
        label: "Approve plan and generate drafts",
        summary: "Approve selected channels and create fresh drafts.",
        method: "POST",
        endpoint: `/api/campaigns/${campaignId}/plan/approve`,
      },
    };
  }

  const headlineMatch = message.match(/headline\s+(?:to\s+)?"([^"]+)"/i);
  if (campaignId && headlineMatch) {
    const target =
      assets.find((a) => a.channel && lower.includes(a.channel.toLowerCase().replace("_", " "))) ??
      (lower.includes("landing")
        ? assets.find((a) => a.type === "LANDING_PAGE")
        : assets.find((a) => a.type === "AD_COPY"));

    if (target) {
      const key = target.type === "LANDING_PAGE" ? "heroHeadline" : "headline";
      const before = String(target.content[key] ?? "");
      const after = headlineMatch[1];
      return {
        reply: "Proposed a headline edit. Confirm to save (approved assets reset to Draft).",
        proposal: {
          label: `Edit ${target.channel ?? target.type.toLowerCase()} headline`,
          summary: `Update ${key} to "${after}".`,
          method: "PATCH",
          endpoint: `/api/campaigns/${campaignId}/assets/${target.id}`,
          body: { content: { ...target.content, [key]: after } },
          diff: [{ field: key, before, after }],
        },
      };
    }
  }

  if (/\b(plan|create|brief|webinar|info session|open house|workshop)\b/.test(lower)) {
    const budgetMatch = message.match(/\$\s*([\d,]+)/);
    const hasBudget =
      Boolean(budgetMatch) || /\b(free|organic[- ]only|0\s*(?:usd|dollars|budget))\b/i.test(message);
    const goalMatch = message.match(/(\d+)\s*(?:regs?|registrations?)/i);
    const regGoal = goalMatch ? Number(goalMatch[1]) : 120;
    const typeMatch = message.match(/\b(webinar|info session|open house|workshop)\b/i);
    const eventType = typeMatch
      ? typeMatch[1].replace(/\b\w/g, (c) => c.toUpperCase())
      : "Webinar";
    const progMatch = message.match(/\bfor\s+(?:the\s+)?([A-Za-z0-9\s]+?)(?:\s+on\s|\s+with\s|$)/i);
    const rawProgram = progMatch?.[1]?.trim() ?? "";
    const hasProgram =
      rawProgram.length > 0 &&
      !/^(?:\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,9}|[a-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?|\d{4}-\d{2}-\d{2})$/i.test(
        rawProgram
      );

    const missing: string[] = [];
    if (!hasProgram) missing.push("program or topic");
    if (!hasBudget) missing.push("paid budget (or $0 for organic-only)");
    if (missing.length > 0) {
      return {
        reply: `Please share the ${missing.join(" and ")} for this event. Example: "Plan a webinar for MS Data Science on Jan 14 with $4,000".`,
      };
    }

    const program = rawProgram;
    const paidBudget = budgetMatch ? Number(budgetMatch[1].replace(/,/g, "")) : 0;
    const eventDate = parseUpcomingDate(message);

    const body = {
      eventType,
      program,
      title: `${program} ${eventType}`,
      eventDate,
      audience: `Prospective ${program} applicants`,
      regGoal,
      paidBudget,
    };

    return {
      reply: `Drafted a brief for ${body.title} with a $${paidBudget.toLocaleString()} paid budget.`,
      proposal: {
        label: "Create campaign brief",
        summary: `${body.title} · $${paidBudget.toLocaleString()} budget · ${regGoal} reg goal`,
        method: "POST",
        endpoint: "/api/campaigns",
        body,
      },
    };
  }

  return {
    reply:
      'Try: "Plan a webinar for the Online MBA on Jan 14 with $4,000", "Approve plan", "Change LinkedIn headline to \"...\"", or "Launch campaign".',
  };
}
