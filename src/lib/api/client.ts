import type {
  AdCopyContent,
  LandingPageContent,
  RegFormContent,
} from "@/lib/generators/interface";

export type DemoRole = "marketing" | "admissions_advisor";
export type CampaignStatus = "BRIEF" | "PLAN_APPROVED" | "LAUNCHED";
export type AssetStatus = "DRAFT" | "APPROVED";
export type ChannelCode =
  | "META"
  | "LINKEDIN"
  | "GOOGLE_SEARCH"
  | "RETARGETING"
  | "ORGANIC"
  | "EMAIL";

export interface ChannelOptionDTO {
  id: string;
  channel: ChannelCode;
  audience: string;
  rationale: string;
  cpr: number;
  budget: number;
  selected: boolean;
}

interface BaseAssetDTO {
  id: string;
  campaignId: string;
  channelOptionId: string | null;
  channelOption?: { id: string; channel: ChannelCode } | null;
  status: AssetStatus;
}

export type AssetDTO =
  | (BaseAssetDTO & { type: "AD_COPY"; content: AdCopyContent })
  | (BaseAssetDTO & { type: "LANDING_PAGE"; content: LandingPageContent })
  | (BaseAssetDTO & { type: "REG_FORM"; content: RegFormContent });

export interface CampaignDTO {
  id: string;
  eventType: string;
  program: string;
  title: string;
  eventDate: string;
  audience: string;
  regGoal: number;
  paidBudget: number;
  status: CampaignStatus;
  createdAt: string;
  channels?: ChannelOptionDTO[];
  assets?: AssetDTO[];
}

export interface AuditLogDTO {
  id: string;
  campaignId: string;
  assetId?: string | null;
  actor: string;
  role: string;
  action: string;
  timestamp: string;
  details?: Record<string, unknown> | null;
}

export interface ChatProposal {
  label: string;
  summary: string;
  method: "POST" | "PATCH";
  endpoint: string;
  body?: unknown;
  diff?: Array<{ field: string; before: string; after: string }>;
}

export interface ChatResponse {
  reply: string;
  proposal?: ChatProposal;
  fallbackNote?: string;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}




export class ApiError extends Error {
  status: number;
  errors?: string[];
  constructor(status: number, message: string, errors?: string[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const COOKIE_NAME = "edmo_role";

export function getRole(): DemoRole {
  if (typeof document === "undefined") return "marketing";
  const match = document.cookie.match(/(?:^|;\s*)edmo_role=([^;]+)/);
  if (!match) {
    setRole("marketing");
    return "marketing";
  }
  return match[1] === "admissions_advisor" ? "admissions_advisor" : "marketing";
}

export function setRole(role: DemoRole) {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_NAME}=${role}; path=/; SameSite=Lax`;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const role = getRole();
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-user-role": role,
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data.error === "string"
        ? data.error
        : res.status === 403
          ? "Admissions advisors cannot access campaigns."
          : res.status === 404
            ? "Campaign not found."
            : res.status === 409
              ? "This campaign is already launched."
              : "Request failed. Try again.";
    throw new ApiError(
      res.status,
      msg,
      Array.isArray(data.errors) ? data.errors : undefined
    );
  }
  return data as T;
}

export const api = {
  listCampaigns: () => apiFetch<{ campaigns: CampaignDTO[] }>("/api/campaigns"),
  
  getCampaign: (id: string) => apiFetch<{ campaign: CampaignDTO }>(`/api/campaigns/${id}`),
  updateCampaign: (
  id: string,
  body: Partial<{
    eventType: string;
    program: string;
    title: string;
    eventDate: string;
    audience: string;
    regGoal: number;
    paidBudget: number;
  }>
) =>
  apiFetch<{ campaign: CampaignDTO }>(`/api/campaigns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }),

  createCampaign: (body: {
    eventType: string;
    program: string;
    title: string;
    eventDate: string;
    audience: string;
    regGoal: number;
    paidBudget: number;
  }) =>
    apiFetch<{ campaign: CampaignDTO }>("/api/campaigns", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    updatePlan: (
    id: string,
    channels: Array<{ id: string; selected: boolean; budget: number }>
  ) =>
    apiFetch<{ campaign: CampaignDTO }>(`/api/campaigns/${id}/plan`, {
      method: "PATCH",
      body: JSON.stringify({ channelOptions: channels }),
    }),

  approvePlan: (id: string) =>
    apiFetch<{ campaign: CampaignDTO; fallbackNote?: string }>(
      `/api/campaigns/${id}/plan/approve`,
      { method: "POST" }
    ),
  editAsset: (campaignId: string, assetId: string, content: unknown) =>
    apiFetch<{ asset: AssetDTO }>(`/api/campaigns/${campaignId}/assets/${assetId}`, {
      method: "PATCH",
      body: JSON.stringify({ content }),
    }),
  regenerateAsset: (campaignId: string, assetId: string) =>
    apiFetch<{ asset: AssetDTO }>(
      `/api/campaigns/${campaignId}/assets/${assetId}/regenerate`,
      { method: "POST" }
    ),
  approveAsset: (campaignId: string, assetId: string) =>
    apiFetch<{ asset: AssetDTO }>(
      `/api/campaigns/${campaignId}/assets/${assetId}/approve`,
      { method: "POST" }
    ),
  launchCampaign: (id: string) =>
    apiFetch<{ campaign: CampaignDTO; landingPageUrl?: string }>(
      `/api/campaigns/${id}/launch`,
      { method: "POST" }
    ),
  getAuditLogs: (id: string) =>
    apiFetch<{ logs: AuditLogDTO[] }>(`/api/campaigns/${id}/audit`),
sendChat: (payload: {
  message: string;
  campaignId?: string;
  context?: unknown;
  history?: { role: "user" | "assistant"; content: string }[];
}) =>
    apiFetch<ChatResponse>("/api/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  executeProposal: (p: ChatProposal) =>
    apiFetch<Record<string, unknown>>(p.endpoint, {
      method: p.method,
      body: p.body !== undefined ? JSON.stringify(p.body) : undefined,
    }),
    
};
