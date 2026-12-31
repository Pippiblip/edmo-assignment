import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { recordAudit } from "@/lib/audit/logger";
import { getCampaignGenerator } from "@/lib/generators";

export async function GET(req: Request) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  const campaigns = await prisma.campaign.findMany({
    orderBy: { createdAt: "desc" },
    include: { channels: true, assets: true },
  });

  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  const denied = requireMarketingRole(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { eventType, program, title, eventDate, audience, regGoal, paidBudget } = body;
  const parsedDate = new Date(String(eventDate ?? ""));
  if (
    typeof eventType !== "string" || !eventType.trim() ||
    typeof program !== "string" || !program.trim() ||
    typeof title !== "string" || !title.trim() ||
    typeof audience !== "string" || !audience.trim() ||
    Number.isNaN(parsedDate.getTime()) ||
    typeof regGoal !== "number" || regGoal <= 0 ||
    typeof paidBudget !== "number" || paidBudget < 0
  ) {
    return NextResponse.json({ error: "Missing or invalid brief fields" }, { status: 400 });
  }

  const brief = {
    eventType: eventType.trim(),
    program: program.trim(),
    title: title.trim(),
    eventDate: parsedDate,
    audience: audience.trim(),
    regGoal,
    paidBudget,
  };

  const recommendations = await getCampaignGenerator().generateRecommendations(brief);

  const campaign = await prisma.campaign.create({
    data: {
      ...brief,
      status: "BRIEF",
      channels: {
        create: recommendations.map((r) => ({
          channel: r.channel,
          audience: r.audience,
          rationale: r.rationale,
          cpr: r.cpr,
          budget: r.budget,
          selected: r.selected,
        })),
      },
    },
    include: { channels: true },
  });

  await recordAudit({
    campaignId: campaign.id,
    actor: "marketing-user",
    role: "marketing",
    action: "CREATE_BRIEF",
    details: { title: campaign.title, channelsGenerated: campaign.channels.length },
  });

  if (campaign.status === "LAUNCHED"){
    return NextResponse.json({ error: "Conflict." }, { status: 409 });

  };
  return NextResponse.json({ campaign }, { status: 201 });

  
}
