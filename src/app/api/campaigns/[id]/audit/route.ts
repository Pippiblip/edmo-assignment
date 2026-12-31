import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";


export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await context.params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      channels: true,
      assets: { include: { channelOption: true } },
      auditLogs: { orderBy: { timestamp: "desc" } },
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  if (campaign.status === "LAUNCHED") {
  return NextResponse.json({ error: "Launched campaigns cannot be modified" }, { status: 409 });
}

  return NextResponse.json({ logs: campaign.auditLogs });
}


