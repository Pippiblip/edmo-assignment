import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/db";

export type AuditAction =
  | "CREATE_BRIEF"
  | "APPROVE_PLAN"
  | "EDIT_ASSET"
  | "REGENERATE_ASSET"
  | "APPROVE_ASSET"
  | "LAUNCH_CAMPAIGN";

export interface AuditEntry {
  campaignId?: string | null;
  actor: string;
  role: Role;
  action: AuditAction;
  details?: Prisma.InputJsonValue;
}

export async function recordAudit(entry: AuditEntry) {
  return prisma.auditLog.create({
    data: {
      campaignId: entry.campaignId ?? null,
      actor: entry.actor,
      role: entry.role,
      action: entry.action,
      details: entry.details ?? {},
    },
  });
}
