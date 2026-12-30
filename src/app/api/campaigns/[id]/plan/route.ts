import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";

interface ChannelUpdate {
  id: string;
  selected?: boolean;
  budget?: number;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await context.params;
  let body: { channelOptions?: ChannelUpdate[] };
  try {
    body = (await req.json()) as { channelOptions?: ChannelUpdate[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!Array.isArray(body.channelOptions) || body.channelOptions.length === 0) {
    return NextResponse.json({ error: "channelOptions array is required" }, { status: 400 });
  }

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  if (campaign.status === "LAUNCHED") {
  return NextResponse.json({ error: "Launched campaigns cannot be modified" }, { status: 409 });
}


  await prisma.$transaction(
    body.channelOptions.map((opt) =>
      prisma.channelOption.updateMany({
        where: { id: opt.id, campaignId: id },
        data: {
          ...(typeof opt.selected === "boolean" ? { selected: opt.selected } : {}),
          ...(typeof opt.budget === "number" && opt.budget >= 0 ? { budget: opt.budget } : {}),
        },
      })
    )
  );

  const updated = await prisma.campaign.findUnique({
    where: { id },
    include: { channels: true },
  });

  return NextResponse.json({ campaign: updated });
}
