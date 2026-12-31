import type {
  AdCopyContent,
  CampaignBrief,
  CampaignGenerator,
  ChannelOptionInput,
  ChannelRecommendation,
  LandingPageContent,
  RegFormContent,
} from "./interface";
import { TemplateGenerator } from "./template";

const DEFAULT_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const CHANNELS: readonly ChannelRecommendation["channel"][] = [
  "META",
  "LINKEDIN",
  "GOOGLE_SEARCH",
  "RETARGETING",
  "ORGANIC",
  "EMAIL",
];

const FIELD_TYPES: readonly RegFormContent["fields"][number]["type"][] = [
  "text",
  "email",
  "tel",
  "select",
  "checkbox",
];


const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

const nonNeg = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;

function resolveApiUrl(): string {
  if (process.env.LLM_API_URL) return process.env.LLM_API_URL;
  if (process.env.LLM_BASE_URL) {
    return `${process.env.LLM_BASE_URL.replace(/\/+$/, "")}/chat/completions`;
  }
  return DEFAULT_API_URL;
}

export function parseRecommendations(raw: unknown): ChannelRecommendation[] | null {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.recommendations)
      ? raw.recommendations
      : null;
  if (!list?.length) return null;

  const seen = new Set<ChannelRecommendation["channel"]>();
  const out: ChannelRecommendation[] = [];

  for (const item of list) {
    if (!isRecord(item)) return null;
    const channel = CHANNELS.find((c) => c === item.channel);
    const audience = str(item.audience);
    const rationale = str(item.rationale);
    const cpr = nonNeg(item.cpr);
    const budget = nonNeg(item.budget);
    if (
      !channel ||
      seen.has(channel) ||
      !audience ||
      !rationale ||
      cpr === null ||
      budget === null ||
      typeof item.selected !== "boolean"
    ) {
      return null;
    }
    seen.add(channel);
    out.push({ channel, audience, rationale, cpr, budget, selected: item.selected });
  }
  return out;
}

function parseAdCopy(raw: unknown, channel: ChannelOptionInput["channel"]): AdCopyContent | null {
  if (!isRecord(raw)) return null;
  const headline = str(raw.headline);
  const description = str(raw.description);
  const cta = str(raw.cta);
  return headline && description && cta ? { channel, headline, description, cta } : null;
}


function parseLandingPage(raw: unknown): LandingPageContent | null {
  if (!isRecord(raw) || !Array.isArray(raw.bullets) || raw.bullets.length === 0) return null;
  const heroHeadline = str(raw.heroHeadline);
  const subheadline = str(raw.subheadline);
  const ctaText = str(raw.ctaText);
  const contactEmail = str(raw.contactEmail);
  const bullets = raw.bullets.map(str).filter((b): b is string => b !== null);
  if (
    !heroHeadline ||
    !subheadline ||
    !ctaText ||
    !contactEmail ||
    bullets.length !== raw.bullets.length
  ) {
    return null;
  }
  return { heroHeadline, subheadline, bullets, ctaText, contactEmail };
}

export function parseRegForm(raw: unknown): RegFormContent | null {
  if (
    !isRecord(raw) ||
    typeof raw.emailConsent !== "boolean" ||
    !Array.isArray(raw.fields) ||
    raw.fields.length === 0
  ) {
    return null;
  }
  const consentText = str(raw.consentText);
  if (!consentText) return null;

  const fields: RegFormContent["fields"] = [];
  for (const f of raw.fields) {
    if (!isRecord(f)) return null;
    const name = str(f.name);
    const label = str(f.label);
    const type = FIELD_TYPES.find((t) => t === f.type);
    if (!name || !label || !type || typeof f.required !== "boolean") return null;
    fields.push({ name, label, type, required: f.required });
  }
  return { fields, emailConsent: raw.emailConsent, consentText };
}

export class LLMGenerator implements CampaignGenerator {
  private readonly fallback = new TemplateGenerator();

  constructor(
    private readonly apiKey: string,
    private readonly apiUrl = resolveApiUrl(),
    private readonly model = process.env.LLM_MODEL ?? DEFAULT_MODEL
  ) {}

  private async askOrFallback<T>(
    prompt: string,
    parse: (raw: unknown) => T | null,
    fallbackFn: () => Promise<T>
  ): Promise<T> {
    try {
      const res = await fetch(this.apiUrl, {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You generate compliant US higher-ed marketing JSON for Connected University (admissions@connected.example.edu). Return valid JSON only.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const raw = data.choices?.[0]?.message?.content;
      if (!raw) throw new Error("Empty LLM response");
      const parsed = parse(JSON.parse(raw));
      if (!parsed) throw new Error("LLM output failed schema check");
      return parsed;
    } catch (err) {
      // Surface why LLM fell back without logging apiKey or payloads.
      console.warn("[LLMGenerator] fallback:", err instanceof Error ? err.message : String(err));
      return fallbackFn();
    }
  }

  generateRecommendations(brief: CampaignBrief): Promise<ChannelRecommendation[]> {
    const prompt = [
      'Return JSON object matching {"recommendations":[{"channel":"META"|"LINKEDIN"|"GOOGLE_SEARCH"|"RETARGETING"|"ORGANIC"|"EMAIL","audience":"string","rationale":"string","cpr":number,"budget":number,"selected":boolean}]}.',
      "Use exact uppercase enum values, no duplicate channels, cpr 0 for ORGANIC/EMAIL, and selected paid budgets <= brief.paidBudget.",
      `Brief: ${JSON.stringify(brief)}`,
    ].join(" ");

    return this.askOrFallback(prompt, parseRecommendations, () =>
      this.fallback.generateRecommendations(brief)
    );
  }

  generateAdCopy(brief: CampaignBrief, channel: ChannelOptionInput): Promise<AdCopyContent> {
    const prompt = [
      'Return JSON object matching {"headline":"string","description":"string","cta":"string"}.',
      `Channel: ${channel.channel}. Avoid prohibited claims (e.g. guaranteed admission/job/100% placement).`,
      `Brief: ${JSON.stringify(brief)}`,
    ].join(" ");

    return this.askOrFallback(
      prompt,
      (raw) => parseAdCopy(raw, channel.channel),
      () => this.fallback.generateAdCopy(brief, channel)
    );
  }


  generateLandingPage(brief: CampaignBrief): Promise<LandingPageContent> {
    const prompt = [
      'Return JSON object matching {"heroHeadline":"string","subheadline":"string","bullets":["string"],"ctaText":"string","contactEmail":"admissions@connected.example.edu"}.',
      "Avoid prohibited claims.",
      `Brief: ${JSON.stringify(brief)}`,
    ].join(" ");

    return this.askOrFallback(prompt, parseLandingPage, () =>
      this.fallback.generateLandingPage(brief)
    );
  }

  generateRegistrationForm(brief: CampaignBrief): Promise<RegFormContent> {
    const prompt = [
      'Return JSON object matching {"fields":[{"name":"string","label":"string","type":"text"|"email"|"checkbox","required":boolean}],"emailConsent":true,"consentText":"string"}.',
      'Include a required checkbox field with name "email_consent".',
      `Brief: ${JSON.stringify(brief)}`,
    ].join(" ");

    return this.askOrFallback(prompt, parseRegForm, () =>
      this.fallback.generateRegistrationForm(brief)
    );
  }
}
