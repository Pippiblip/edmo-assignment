import type { AssetType, Channel } from "@prisma/client";

export interface ComplianceAssetInput {
  type: AssetType;
  content: unknown;
  channel?: Channel | null;
  channelOption?: { channel: Channel } | null;
}

export interface ComplianceResult {
  valid: boolean;
  errors: string[];
}

export const CHANNEL_LIMITS: Record<Channel, { headline: number; description: number }> = {
  GOOGLE_SEARCH: { headline: 30, description: 90 },
  META: { headline: 40, description: 125 },
  RETARGETING: { headline: 40, description: 125 },
  LINKEDIN: { headline: 70, description: 150 },
  EMAIL: { headline: 60, description: 200 },
  ORGANIC: { headline: 60, description: 200 },
};

const PROHIBITED_PATTERNS: RegExp[] = [
  /guarante(e|ed|ing)\s+(admission|acceptance|enrollment|placement|job|salary)/i,
  /100%\s+(placement|acceptance|admission|employment|job)/i,
  /will\s+get\s+you\s+(accepted|admitted|hired)/i,
  /automatic\s+(admission|acceptance)/i,
  /promise(d|s)?\s+(admission|acceptance|job|career)/i,
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectStrings(v, out);
  }
  return out;
}

export function validateAssetForApproval(asset: ComplianceAssetInput): ComplianceResult {
  const errors: string[] = [];
  const content = asRecord(asset.content);

  // Rule A: Channel character limits (AD_COPY)
  const channel = asset.channel ?? asset.channelOption?.channel ?? null;
  if (asset.type === "AD_COPY" && channel) {
    const limits = CHANNEL_LIMITS[channel];
    const headline = typeof content.headline === "string" ? content.headline : "";
    const description = typeof content.description === "string" ? content.description : "";

    if (headline.length > limits.headline) {
      errors.push(
        `${channel} headline exceeds ${limits.headline} characters (${headline.length}).`,
      );
    }
    if (description.length > limits.description) {
      errors.push(
        `${channel} description exceeds ${limits.description} characters (${description.length}).`,
      );
    }
  }

  // Rule B: Prohibited claims (AD_COPY and LANDING_PAGE)
  if (asset.type === "AD_COPY" || asset.type === "LANDING_PAGE") {
    const texts = collectStrings(content);
    for (const pattern of PROHIBITED_PATTERNS) {
      for (const text of texts) {
        const match = text.match(pattern);
        if (match) {
          errors.push(`Prohibited claim detected: "${match[0]}".`);
          break;
        }
      }
    }
  }

  // Rule C: Registration form email consent (REG_FORM)
  if (asset.type === "REG_FORM") {
    if (content.emailConsent !== true) {
      errors.push("Registration form must have emailConsent set to true.");
    }

    const fields = Array.isArray(content.fields) ? content.fields : [];
    const hasRequiredConsentCheckbox = fields.some((field) => {
      const f = asRecord(field);
      return f.name === "email_consent" && f.type === "checkbox" && f.required === true;
    });

    if (!hasRequiredConsentCheckbox) {
      errors.push(
        'Registration form must include a required "email_consent" checkbox field.',
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
