import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { validateAssetForApproval } from "@/lib/validators/compliance";
import { recordAudit } from "@/lib/audit/logger";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id, assetId } = await context.params;
  const existing = await prisma.asset.findFirst({
    where: { id: assetId, campaignId: id },
    include: { channelOption: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const result = validateAssetForApproval(existing);
  if (!result.valid) {
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }

  const asset = await prisma.asset.update({
    where: { id: assetId },
    data: { status: "APPROVED" },
    include: { channelOption: true },
  });

  await recordAudit({
    campaignId: id,
    actor: "marketing-user",
    role: "marketing",
    action: "APPROVE_ASSET",
    details: { assetId, type: asset.type },
  });

  return NextResponse.json({ asset });
}
