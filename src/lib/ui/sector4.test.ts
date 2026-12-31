import { describe, expect, it } from "vitest";
import { parseComplianceErrors } from "./format";
import { isAllowedProposal, parseOfflineIntent } from "@/lib/chat/intent";
import { parseRecommendations, parseRegForm } from "@/lib/generators/llm";


describe("Sector 4 pure logic", () => {
  it("maps compliance server errors to field bindings", () => {
    const res = parseComplianceErrors([
      "Headline exceeds 30 characters",
      'Prohibited claim detected: "guaranteed job"',
      "Email consent checkbox is required",
    ]);
    expect(res.headline).toMatch(/Headline/);
    expect(res.prohibitedClaim).toBe("guaranteed job");
    expect(res.consent).toMatch(/consent/i);
  });

  it("targets a specific channel ad in offline chat edits", () => {
    const out = parseOfflineIntent('Change LinkedIn headline to "Lead with an Online MBA"', "cmp_1", [
      { id: "a1", type: "AD_COPY", channel: "META", content: { headline: "Old Meta" } },
      { id: "a2", type: "AD_COPY", channel: "LINKEDIN", content: { headline: "Old LI" } },
    ]);
    expect(out.proposal?.endpoint).toBe("/api/campaigns/cmp_1/assets/a2");
    expect(out.proposal?.diff?.[0]).toEqual({
      field: "headline",
      before: "Old LI",
      after: "Lead with an Online MBA",
    });
  });

  it("blocks disallowed LLM proposal endpoints", () => {
    expect(
      isAllowedProposal({
        label: "Hack",
        summary: "Bad",
        method: "POST",
        endpoint: "/api/admin/drop",
      })
    ).toBe(false);
    expect(
      isAllowedProposal({
        label: "Create",
        summary: "Ok",
        method: "POST",
        endpoint: "/api/campaigns",
      })
    ).toBe(true);
  });

  

it("rejects duplicate channels and sanitizes reg form output", () => {
  const valid = { channel: "LINKEDIN", audience: "Pros", rationale: "Fit", cpr: 30, budget: 1000, selected: true };
  expect(parseRecommendations({ recommendations: [valid, valid] })).toBeNull();
  expect(
    parseRegForm({
      emailConsent: true,
      consentText: " Yes ",
      extraJunk: true,
      fields: [{ name: " email_consent ", label: " Consent ", type: "checkbox", required: true }],
    })
  ).toEqual({
    emailConsent: true,
    consentText: "Yes",
    fields: [{ name: "email_consent", label: "Consent", type: "checkbox", required: true }],
  });
  expect(
    parseRegForm({
      emailConsent: true,
      consentText: "Yes",
      fields: [{ name: "x", label: "X", type: "banana", required: true }],
    })
  ).toBeNull();
});

});
