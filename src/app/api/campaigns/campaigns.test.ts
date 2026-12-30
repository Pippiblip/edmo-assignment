import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateAssetForApproval } from "@/lib/validators/compliance";
import { getCampaignGenerator } from "@/lib/generators";
import { TemplateGenerator } from "@/lib/generators/template";

const { mockPrisma, mockAudit } = vi.hoisted(() => ({
  mockPrisma: {
    campaign: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    asset: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
  mockAudit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/audit/logger", () => ({ recordAudit: mockAudit }));

import { POST as createCampaign } from "@/app/api/campaigns/route";
import { PATCH as editAsset } from "@/app/api/campaigns/[id]/assets/[assetId]/route";
import { POST as approveAsset } from "@/app/api/campaigns/[id]/assets/[assetId]/approve/route";
import { POST as launchCampaign } from "@/app/api/campaigns/[id]/launch/route";

const marketingHeaders = { "Content-Type": "application/json", "x-user-role": "marketing" };
const advisorHeaders = { "Content-Type": "application/json", "x-user-role": "admissions_advisor" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Sector 3: Compliance, State Machine, RBAC, Audit & Offline Generator", () => {
  it("1. Google Search Headline Limit: rejects 31+ chars and accepts <= 30 chars", () => {
    const tooLong = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: { headline: "A".repeat(31), description: "Valid description", cta: "Apply" },
    });
    const valid = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: { headline: "A".repeat(30), description: "Valid description", cta: "Apply" },
    });
    expect(tooLong.valid).toBe(false);
    expect(valid.valid).toBe(true);
  });

  it("2. Google Search Description Limit: rejects 91+ chars and accepts <= 90 chars", () => {
    const tooLong = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: { headline: "MBA Info Session", description: "B".repeat(91), cta: "RSVP" },
    });
    const valid = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: { headline: "MBA Info Session", description: "B".repeat(90), cta: "RSVP" },
    });
    expect(tooLong.valid).toBe(false);
    expect(valid.valid).toBe(true);
  });

  it("3. Admission Promise Block: rejects 'guaranteed admission' and 'will get you accepted'", () => {
    const r1 = validateAssetForApproval({
      type: "AD_COPY",
      channel: "META",
      content: { headline: "Join Us", description: "Guaranteed admission for attendees", cta: "RSVP" },
    });
    const r2 = validateAssetForApproval({
      type: "LANDING_PAGE",
      channel: null,
      content: { heroHeadline: "This session will get you accepted fast" },
    });
    expect(r1.valid).toBe(false);
    expect(r2.valid).toBe(false);
  });

  it("4. Outcome Promise Block: rejects '100% job placement'", () => {
    const res = validateAssetForApproval({
      type: "AD_COPY",
      channel: "LINKEDIN",
      content: { headline: "MS Data Science", description: "100% job placement after graduation", cta: "Learn More" },
    });
    expect(res.valid).toBe(false);
  });

  it("5. Compliant Copy Pass: accepts clean Connected University ad copy", () => {
    const res = validateAssetForApproval({
      type: "AD_COPY",
      channel: "GOOGLE_SEARCH",
      content: {
        headline: "Connected U MBA Info Session",
        description: "Meet faculty and explore admissions timelines for the Connected University MBA.",
        cta: "Reserve Your Spot",
      },
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("6. Form Email-Consent Check: rejects false/missing emailConsent; accepts valid consent", () => {
    const missing = validateAssetForApproval({
      type: "REG_FORM",
      channel: null,
      content: { emailConsent: false, fields: [] },
    });
    const valid = validateAssetForApproval({
      type: "REG_FORM",
      channel: null,
      content: {
        emailConsent: true,
        fields: [{ name: "email_consent", label: "Email Consent", type: "checkbox", required: true }],
      },
    });
    expect(missing.valid).toBe(false);
    expect(valid.valid).toBe(true);
  });

  it("7. Edit Resets Approval: editing an APPROVED asset forces it back to DRAFT", async () => {
    mockPrisma.asset.findFirst.mockResolvedValue({
    id: "a1",
    campaignId: "c1",
    status: "APPROVED",
    campaign: { status: "PLAN_APPROVED" },
    });
    mockPrisma.asset.update.mockResolvedValue({ id: "a1", status: "DRAFT", content: { headline: "Updated" } });

    const req = new Request("http://localhost/api/campaigns/c1/assets/a1", {
      method: "PATCH",
      headers: marketingHeaders,
      body: JSON.stringify({ content: { headline: "Updated" } }),
    });
    const res = await editAsset(req, { params: Promise.resolve({ id: "c1", assetId: "a1" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.asset.status).toBe("DRAFT");
    expect(mockPrisma.asset.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "DRAFT" }) })
    );
  });

  it("8. Launch Gate (Blocked): returns 400 when 1 asset is unapproved", async () => {
    mockPrisma.campaign.findUnique.mockResolvedValue({
      id: "c1",
      status: "PLAN_APPROVED",
      assets: [
        { id: "a1", type: "LANDING_PAGE", status: "APPROVED", content: { heroHeadline: "Clean" }, channelOption: null },
        { id: "a2", type: "AD_COPY", status: "DRAFT", content: { headline: "Draft" }, channelOption: { channel: "META" } },
      ],
    });

    const req = new Request("http://localhost/api/campaigns/c1/launch", {
      method: "POST",
      headers: marketingHeaders,
    });
    const res = await launchCampaign(req, { params: Promise.resolve({ id: "c1" }) });
    expect(res.status).toBe(400);
    expect(mockPrisma.campaign.update).not.toHaveBeenCalled();
  });

  it("9. Launch Gate (Allowed): returns 200 and sets LAUNCHED when all assets are APPROVED", async () => {
    const approvedAssets = [
      {
        id: "a1",
        type: "AD_COPY",
        status: "APPROVED",
        content: { headline: "MBA Session", description: "Join faculty online.", cta: "RSVP" },
        channelOption: { channel: "GOOGLE_SEARCH" },
      },
    ];
    mockPrisma.campaign.findUnique.mockResolvedValue({
      id: "c1",
      status: "PLAN_APPROVED",
      assets: approvedAssets,
    });
    mockPrisma.campaign.update.mockResolvedValue({
      id: "c1",
      status: "LAUNCHED",
      assets: approvedAssets,
    });

    const req = new Request("http://localhost/api/campaigns/c1/launch", {
      method: "POST",
      headers: marketingHeaders,
    });
    const res = await launchCampaign(req, { params: Promise.resolve({ id: "c1" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.campaign.status).toBe("LAUNCHED");
  });

  it("10. RBAC Enforcement: returns 403 for admissions_advisor on create, approve, edit, launch", async () => {
    const rCreate = await createCampaign(
      new Request("http://localhost/api/campaigns", { method: "POST", headers: advisorHeaders, body: "{}" })
    );
    const rEdit = await editAsset(
      new Request("http://localhost/api/campaigns/c1/assets/a1", { method: "PATCH", headers: advisorHeaders, body: "{}" }),
      { params: Promise.resolve({ id: "c1", assetId: "a1" }) }
    );
    const rApprove = await approveAsset(
      new Request("http://localhost/api/campaigns/c1/assets/a1/approve", { method: "POST", headers: advisorHeaders }),
      { params: Promise.resolve({ id: "c1", assetId: "a1" }) }
    );
    const rLaunch = await launchCampaign(
      new Request("http://localhost/api/campaigns/c1/launch", { method: "POST", headers: advisorHeaders }),
      { params: Promise.resolve({ id: "c1" }) }
    );

    expect([rCreate.status, rEdit.status, rApprove.status, rLaunch.status]).toEqual([403, 403, 403, 403]);
  });

  it("11. Audit Trail Verification: edit, approve, and launch mutations call recordAudit", async () => {
    mockPrisma.asset.findFirst.mockResolvedValue({
  id: "a1",
  campaignId: "c1",
  type: "LANDING_PAGE",
  status: "DRAFT",
  content: { heroHeadline: "Connected University Open House" },
  channelOption: null,
  campaign: { status: "PLAN_APPROVED" },
});

    mockPrisma.asset.update.mockResolvedValue({ id: "a1", type: "LANDING_PAGE", status: "APPROVED" });
    mockPrisma.campaign.findUnique.mockResolvedValue({
      id: "c1",
      status: "PLAN_APPROVED",
      assets: [
        { id: "a1", type: "LANDING_PAGE", status: "APPROVED", content: { heroHeadline: "Clean" }, channelOption: null },
      ],
    });
    mockPrisma.campaign.update.mockResolvedValue({ id: "c1", status: "LAUNCHED", assets: [] });

    await editAsset(
      new Request("http://localhost/api/campaigns/c1/assets/a1", {
        method: "PATCH",
        headers: marketingHeaders,
        body: JSON.stringify({ content: { heroHeadline: "Updated" } }),
      }),
      { params: Promise.resolve({ id: "c1", assetId: "a1" }) }
    );
    await approveAsset(
      new Request("http://localhost/api/campaigns/c1/assets/a1/approve", { method: "POST", headers: marketingHeaders }),
      { params: Promise.resolve({ id: "c1", assetId: "a1" }) }
    );
    await launchCampaign(
      new Request("http://localhost/api/campaigns/c1/launch", { method: "POST", headers: marketingHeaders }),
      { params: Promise.resolve({ id: "c1" }) }
    );

    const actions = mockAudit.mock.calls.map((c) => c[0].action);
    expect(actions).toEqual(["EDIT_ASSET", "APPROVE_ASSET", "LAUNCH_CAMPAIGN"]);
  });

  it("12. Offline Generator Parity: works with no LLM_API_KEY and produces recommendations + drafts", async () => {
    delete process.env.LLM_API_KEY;
    const gen = getCampaignGenerator();
    expect(gen).toBeInstanceOf(TemplateGenerator);

    const brief = {
      eventType: "Info Session",
      program: "MBA",
      title: "Connected University MBA Info Session",
      eventDate: new Date("2027-02-15"),
      audience: "Working professionals",
      regGoal: 100,
      paidBudget: 5000,
    };

    const recs = await gen.generateRecommendations(brief);
    const lp = await gen.generateLandingPage(brief);
    expect(recs.length).toBeGreaterThanOrEqual(4);
    expect(validateAssetForApproval({ type: "LANDING_PAGE", channel: null, content: lp }).valid).toBe(true);

    const ad = await gen.generateAdCopy(brief, { channel: "GOOGLE_SEARCH", audience: brief.audience });
const form = await gen.generateRegistrationForm(brief);
expect(validateAssetForApproval({ type: "AD_COPY", channel: "GOOGLE_SEARCH", content: ad }).valid).toBe(true);
expect(validateAssetForApproval({ type: "REG_FORM", channel: null, content: form }).valid).toBe(true);

  });

    it("13. Launched Lock: returns 409 when trying to edit an asset of a LAUNCHED campaign", async () => {
    mockPrisma.asset.findFirst.mockResolvedValue({
      id: "a1",
      campaignId: "c1",
      status: "APPROVED",
      campaign: { status: "LAUNCHED" },
    });

    const req = new Request("http://localhost/api/campaigns/c1/assets/a1", {
      method: "PATCH",
      headers: marketingHeaders,
      body: JSON.stringify({ content: { headline: "Sneaky Edit" } }),
    });
    const res = await editAsset(req, { params: Promise.resolve({ id: "c1", assetId: "a1" }) });

    expect(res.status).toBe(409);
    expect(mockPrisma.asset.update).not.toHaveBeenCalled();
  });

});
