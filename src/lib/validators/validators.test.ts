import { describe, expect, it } from "vitest";
import { validateAssetForApproval } from "./compliance";

describe("validateAssetForApproval", () => {
  it("enforces Google Search headline (30) and description (90) limits", () => {
    const res = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: {
        headline: "A".repeat(31),
        description: "B".repeat(91),
      },
    });
    expect(res.valid).toBe(false);
    expect(res.errors).toHaveLength(2);
  });

  it("blocks prohibited claims in AD_COPY and LANDING_PAGE", () => {
    const res = validateAssetForApproval({
      type: "LANDING_PAGE",
      channel: null,
      content: {
        headline: "Apply Today",
        bullets: ["100% placement after graduation", "Guaranteed admission for attendees"],
      },
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("100% placement"))).toBe(true);
    expect(res.errors.some((e) => e.includes("Guaranteed admission"))).toBe(true);
  });

  it("requires emailConsent=true and a required email_consent checkbox on REG_FORM", () => {
    const invalid = validateAssetForApproval({
      type: "REG_FORM",
      channel: null,
      content: {
        emailConsent: false,
        fields: [{ name: "email", type: "email", required: true }],
      },
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toHaveLength(2);

    const valid = validateAssetForApproval({
      type: "REG_FORM",
      channel: null,
      content: {
        emailConsent: true,
        fields: [{ name: "email_consent", type: "checkbox", required: true }],
      },
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors).toEqual([]);
  });
});
