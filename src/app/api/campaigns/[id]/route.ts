import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      channels: true,
      assets: { include: { channelOption: true } },
    },
  });

  
  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  return NextResponse.json({ campaign });

  

}



const PAID_CHANNELS = new Set<string>(["META", "LINKEDIN", "GOOGLE_SEARCH", "RETARGETING"]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const { id } = await context.params;
  const existing = await prisma.campaign.findUnique({
    where: { id },
    include: { channels: { where: { selected: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if (existing.status === "LAUNCHED") {
    return NextResponse.json({ error: "Launched campaigns are read-only." }, { status: 409 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const str = (v: unknown, fallback: string): string | null =>
    v === undefined ? fallback : typeof v === "string" && v.trim() ? v.trim() : null;

  const eventType = str(body.eventType, existing.eventType);
  const program = str(body.program, existing.program);
  const title = str(body.title, existing.title);
  const audience = str(body.audience, existing.audience);
  const eventDate =
    body.eventDate === undefined
      ? existing.eventDate
      : typeof body.eventDate === "string" && !Number.isNaN(Date.parse(body.eventDate))
        ? new Date(body.eventDate)
        : null;
  const regGoal =
    body.regGoal === undefined
      ? existing.regGoal
      : typeof body.regGoal === "number" && Number.isInteger(body.regGoal) && body.regGoal > 0
        ? body.regGoal
        : null;
  const paidBudget =
    body.paidBudget === undefined
      ? existing.paidBudget
      : typeof body.paidBudget === "number" && Number.isFinite(body.paidBudget) && body.paidBudget >= 0
        ? body.paidBudget
        : null;

  if (
    !eventType ||
    !program ||
    !title ||
    !audience ||
    !eventDate ||
    regGoal === null ||
    paidBudget === null
  ) {
    return NextResponse.json({ error: "Invalid brief fields." }, { status: 400 });
  }

  const allocatedPaid = existing.channels
    .filter((c) => PAID_CHANNELS.has(c.channel))
    .reduce((sum, c) => sum + c.budget, 0);
  if (paidBudget < allocatedPaid) {
    return NextResponse.json(
      {
        error: `Paid budget ($${paidBudget}) cannot be less than allocated channel spend ($${allocatedPaid}). Lower channel budgets in Plan first.`,
      },
      { status: 400 }
    );
  }

  const campaign = await prisma.$transaction(async (tx) => {
    const updated = await tx.campaign.update({
      where: { id },
      data: {
        eventType,
        program,
        title,
        eventDate,
        audience,
        regGoal,
        paidBudget,
        status: existing.status === "PLAN_APPROVED" ? "BRIEF" : existing.status,
      },
      include: {
        channels: true,
        assets: { include: { channelOption: true } },
      },
    });
    await tx.auditLog.create({
      data: {
        campaignId: id,
        actor: "marketing",
        role: "marketing",
        action: "EDIT_BRIEF",
        details: { paidBudget, regGoal, program, eventDate: eventDate.toISOString() },
      },
    });
    return updated;
  });

  return NextResponse.json({ campaign });
}

