import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { recordAudit } from "@/lib/audit/logger";
import { getCampaignGenerator, toBrief } from "@/lib/generators";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await context.params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {channels: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  if (campaign.status === "LAUNCHED") {
  return NextResponse.json({ error: "Launched campaigns cannot be modified" }, { status: 409 });
}



  const selectedChannels = campaign.channels.filter((c) => c.selected);
  if (selectedChannels.length === 0) {
    return NextResponse.json(
      { error: "At least one channel must be selected before approving the plan" },
      { status: 400 }
    );
  }

  const generator = getCampaignGenerator();
  const brief = toBrief(campaign);

  const [adCopies, landingPage, regForm] = await Promise.all([
    Promise.all(
      selectedChannels.map(async (ch) => ({
        channelOptionId: ch.id,
        content: await generator.generateAdCopy(brief, {
          channel: ch.channel,
          audience: ch.audience,
        }),
      }))
    ),
    generator.generateLandingPage(brief),
    generator.generateRegistrationForm(brief),
  ]);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.asset.deleteMany({ where: { campaignId: id } });
    return tx.campaign.update({
      where: { id },
      data: {
        status: "PLAN_APPROVED",
        assets: {
          create: [
            ...adCopies.map((ad) => ({
              type: "AD_COPY" as const,
              channelOptionId: ad.channelOptionId,
              status: "DRAFT" as const,
              content: ad.content as unknown as Prisma.InputJsonValue,
            })),
            {
              type: "LANDING_PAGE" as const,
              status: "DRAFT" as const,
              content: landingPage as unknown as Prisma.InputJsonValue,
            },
            {
              type: "REG_FORM" as const,
              status: "DRAFT" as const,
              content: regForm as unknown as Prisma.InputJsonValue,
            },
          ],
        },
      },
      include: {
        channels: true,
        assets: { include: { channelOption: true } },
      },
    });
  });

  await recordAudit({
    campaignId: id,
    actor: "marketing-user",
    role: "marketing",
    action: "APPROVE_PLAN",
    details: { selectedChannels: selectedChannels.length, assetsCreated: updated.assets.length },
  });

  return NextResponse.json({ campaign: updated });
}
