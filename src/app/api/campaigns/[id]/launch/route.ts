import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { validateAssetForApproval } from "@/lib/validators/compliance";
import { recordAudit } from "@/lib/audit/logger";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await context.params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { assets: { include: { channelOption: true } } },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  if (campaign.status === "LAUNCHED") {
  return NextResponse.json({ error: "Launched campaigns cannot be modified" }, { status: 409 });
}


  if (campaign.status !== "PLAN_APPROVED") {
    return NextResponse.json(
      { error: `Campaign must be PLAN_APPROVED before launch (current: ${campaign.status})` },
      { status: 400 }
    );
  }

  if (campaign.assets.length === 0) {
    return NextResponse.json({ error: "Cannot launch a campaign with no assets" }, { status: 400 });
  }

  const unapproved = campaign.assets.filter((a) => a.status !== "APPROVED");
  if (unapproved.length > 0) {
    return NextResponse.json(
      { error: "All assets must be APPROVED before launch", unapprovedAssetIds: unapproved.map((a) => a.id) },
      { status: 400 }
    );
  }

  const complianceErrors = campaign.assets.flatMap((asset) => {
    const check = validateAssetForApproval(asset);
    return check.valid ? [] : check.errors.map((e) => `${asset.id}: ${e}`);
  });
  if (complianceErrors.length > 0) {
    return NextResponse.json({ errors: complianceErrors }, { status: 400 });
  }

  const launched = await prisma.campaign.update({
    where: { id },
    data: { status: "LAUNCHED" },
    include: { assets: { include: { channelOption: true } } },
  });

  await recordAudit({
    campaignId: id,
    actor: "marketing-user",
    role: "marketing",
    action: "LAUNCH_CAMPAIGN",
    details: { liveAssetCount: launched.assets.length },
  });

  return NextResponse.json({
    campaign: launched,
    summary: {
      campaignId: launched.id,
      status: launched.status,
      liveAssets: launched.assets.map((a) => ({
        id: a.id,
        type: a.type,
        channel: a.channelOption?.channel ?? null,
      })),
    },
  });
}
