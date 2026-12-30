import type { AssetDTO, AuditLogDTO, CampaignStatus } from "@/lib/api/client";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const formatUsd = (n: number) => usd.format(Number.isFinite(n) ? n : 0);

export function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatTimestamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

const STATUS_LABELS: Record<string, string> = {
  BRIEF: "Brief",
  PLAN_APPROVED: "Plan approved",
  LAUNCHED: "Launched",
  DRAFT: "Draft",
  APPROVED: "Approved",
};

const CHANNEL_LABELS: Record<string, string> = {
  META: "Meta",
  LINKEDIN: "LinkedIn",
  GOOGLE_SEARCH: "Google Search",
  RETARGETING: "Retargeting",
  ORGANIC: "Organic",
  EMAIL: "Email",
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_BRIEF: "Created brief",
  UPDATE_PLAN: "Updated plan",
  APPROVE_PLAN: "Approved plan and generated drafts",
  EDIT_ASSET: "Edited asset",
  REGENERATE_ASSET: "Regenerated asset",
  APPROVE_ASSET: "Approved asset",
  LAUNCH_CAMPAIGN: "Launched campaign",
};

export const humanizeStatus = (s: string) => STATUS_LABELS[s] ?? s;
export const humanizeChannel = (c: string) => CHANNEL_LABELS[c] ?? c;
export const humanizeAuditAction = (code: string) =>
  ACTION_LABELS[code] ??
  code.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const campaignTone = (status: CampaignStatus) =>
  status === "LAUNCHED" ? "launched" : status === "PLAN_APPROVED" ? "approved" : "draft";

export function assetLabel(asset: AssetDTO) {
  if (asset.type === "AD_COPY") {
    return `${asset.channelOption ? humanizeChannel(asset.channelOption.channel) : "Channel"} · Ad copy`;
  }
  return asset.type === "LANDING_PAGE" ? "Landing page" : "Registration form";
}

export function auditAssetId(log: AuditLogDTO): string | null {
  if (log.assetId) return log.assetId;
  return typeof log.details?.assetId === "string" ? log.details.assetId : null;
}

export function claimErrorFor(text: string, claim?: string) {
  return claim && text.toLowerCase().includes(claim.toLowerCase())
    ? `Remove prohibited claim "${claim}".`
    : undefined;
}

export interface ParsedComplianceErrors {
  headline?: string;
  description?: string;
  consent?: string;
  prohibitedClaim?: string;
  general: string[];
}

export function parseComplianceErrors(errors: string[]): ParsedComplianceErrors {
  const out: ParsedComplianceErrors = { general: [] };
  for (const raw of errors) {
    const claim = raw.match(/Prohibited claim detected:\s*"([^"]+)"/i);
    if (claim) {
      out.prohibitedClaim = claim[1];
      out.general.push(raw);
    } else if (/headline/i.test(raw)) {
      out.headline = raw;
    } else if (/description/i.test(raw)) {
      out.description = raw;
    } else if (/consent/i.test(raw)) {
      out.consent = raw;
    } else {
      out.general.push(raw);
    }
  }
  return out;
}
