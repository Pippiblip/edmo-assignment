
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { recordAudit } from "@/lib/audit/logger";
import { getCampaignGenerator, toBrief } from "@/lib/generators";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id, assetId } = await context.params;
  const existing = await prisma.asset.findFirst({
    where: { id: assetId, campaignId: id },
    include: { campaign: true, channelOption: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const generator = getCampaignGenerator();
  const brief = toBrief(existing.campaign);

  let content: unknown;
  if (existing.type === "AD_COPY") {
    if (!existing.channelOption) {
      return NextResponse.json({ error: "AD_COPY asset is missing channelOption" }, { status: 400 });
    }
    content = await generator.generateAdCopy(brief, {
      channel: existing.channelOption.channel,
      audience: existing.channelOption.audience,
    });
  } else if (existing.type === "LANDING_PAGE") {
    content = await generator.generateLandingPage(brief);
  } else {
    content = await generator.generateRegistrationForm(brief);
  }

  const asset = await prisma.asset.update({
    where: { id: assetId },
    data: {
      content: content as Prisma.InputJsonValue,
      status: "DRAFT",
    },
    include: { channelOption: true },
  });

  await recordAudit({
    campaignId: id,
    actor: "marketing-user",
    role: "marketing",
    action: "REGENERATE_ASSET",
    details: { assetId, type: existing.type },
  });

  return NextResponse.json({ asset });
}
