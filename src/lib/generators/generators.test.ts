import { afterEach, describe, expect, it, vi } from "vitest";
import { getCampaignGenerator, LLMGenerator, TemplateGenerator } from "./index";

const brief = {
  eventType: "Webinar",
  program: "Online MBA",
  title: "Online MBA Info Session",
  eventDate: new Date("2027-02-15T18:00:00Z"),
  audience: "Mid-career professionals",
  regGoal: 120,
  paidBudget: 4000,
};

afterEach(() => {
  delete process.env.LLM_API_KEY;
  vi.restoreAllMocks();
});

describe("CampaignGenerator", () => {
  it("returns TemplateGenerator when LLM_API_KEY is unset", () => {
    expect(getCampaignGenerator()).toBeInstanceOf(TemplateGenerator);
  });

  it("produces all 6 channels with expected CPR defaults and budget sum", async () => {
    const recs = await new TemplateGenerator().generateRecommendations(brief);
    const byChannel = Object.fromEntries(recs.map((r) => [r.channel, r.cpr]));

    expect(byChannel).toEqual({
      GOOGLE_SEARCH: 45,
      LINKEDIN: 65,
      META: 30,
      RETARGETING: 18,
      ORGANIC: 0,
      EMAIL: 0,
    });
    expect(recs.reduce((sum, r) => sum + r.budget, 0)).toBe(brief.paidBudget);
  });

  it("generates compliant defaults with Connected University email and consent", async () => {
    const gen = new TemplateGenerator();
    const lp = await gen.generateLandingPage(brief);
    const form = await gen.generateRegistrationForm(brief);

    expect(lp.contactEmail).toBe("admissions@connected.example.edu");
    expect(form.emailConsent).toBe(true);
  });

  it("falls back to TemplateGenerator when LLM fetch throws", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    const gen = new LLMGenerator("fake-key");
    const lp = await gen.generateLandingPage(brief);

    expect(lp.contactEmail).toBe("admissions@connected.example.edu");
  });
});
