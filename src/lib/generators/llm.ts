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

const DEFAULT_API_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4o-mini";

export class LLMGenerator implements CampaignGenerator {
  private readonly fallback = new TemplateGenerator();

  constructor(
    private readonly apiKey: string,
    private readonly apiUrl = process.env.LLM_API_URL ?? DEFAULT_API_URL,
    private readonly model = process.env.LLM_MODEL ?? DEFAULT_MODEL
  ) {}

  // shortcut: trusts JSON shape from LLM; add Zod schema validation before production traffic
  private async askOrFallback<T>(prompt: string, fallbackFn: () => Promise<T>): Promise<T> {
    try {
      const res = await fetch(this.apiUrl, {
        method: "POST",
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
      return JSON.parse(raw) as T;
    } catch {
      return fallbackFn();
    }
  }

  generateRecommendations(brief: CampaignBrief): Promise<ChannelRecommendation[]> {
    return this.askOrFallback(
      `Return JSON array of ChannelRecommendation for brief: ${JSON.stringify(brief)}`,
      () => this.fallback.generateRecommendations(brief)
    );
  }

  generateAdCopy(brief: CampaignBrief, channel: ChannelOptionInput): Promise<AdCopyContent> {
    return this.askOrFallback(
      `Return AdCopyContent JSON for channel ${channel.channel} and brief: ${JSON.stringify(brief)}`,
      () => this.fallback.generateAdCopy(brief, channel)
    );
  }

  generateLandingPage(brief: CampaignBrief): Promise<LandingPageContent> {
    return this.askOrFallback(
      `Return LandingPageContent JSON for brief: ${JSON.stringify(brief)}`,
      () => this.fallback.generateLandingPage(brief)
    );
  }

  generateRegistrationForm(brief: CampaignBrief): Promise<RegFormContent> {
    return this.askOrFallback(
      `Return RegFormContent JSON with emailConsent: true for brief: ${JSON.stringify(brief)}`,
      () => this.fallback.generateRegistrationForm(brief)
    );
  }
}
