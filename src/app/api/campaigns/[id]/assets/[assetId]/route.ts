import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { recordAudit } from "@/lib/audit/logger";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id, assetId } = await context.params;
  let body: { content?: unknown };
  try {
    body = (await req.json()) as { content?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.content || typeof body.content !== "object") {
    return NextResponse.json({ error: "content object is required" }, { status: 400 });
  }

    const existing = await prisma.asset.findFirst({
    where: { id: assetId, campaignId: id },
    include: { campaign: { select: { status: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }
  if (existing.campaign.status === "LAUNCHED") {
    return NextResponse.json({ error: "Launched campaigns cannot be modified" }, { status: 409 });
  }

  

  const asset = await prisma.asset.update({
    where: { id: assetId },
    data: {
      content: body.content as Prisma.InputJsonValue,
      status: "DRAFT",
    },
    include: { channelOption: true },
  });

  await recordAudit({
    campaignId: id,
    actor: "marketing-user",
    role: "marketing",
    action: "EDIT_ASSET",
    details: { assetId, previousStatus: existing.status, newStatus: "DRAFT" },
  });

  return NextResponse.json({ asset });
}
