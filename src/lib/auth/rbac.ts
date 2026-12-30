import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";

const ROLE_COOKIE = "edmo_role";
const ROLE_HEADER = "x-user-role";
const VALID_ROLES = new Set<Role>(["marketing", "admissions_advisor"]);

function parseCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function getRoleFromRequest(req: Request): Role | null {
  const raw =
    req.headers.get(ROLE_HEADER)?.trim() ||
    parseCookie(req.headers.get("cookie"), ROLE_COOKIE)?.trim() ||
    null;

  if (!raw) {
    // shortcut: defaults to marketing when unset in local dev; require explicit role in production
    return process.env.NODE_ENV === "production" ? null : "marketing";
  }

  return VALID_ROLES.has(raw as Role) ? (raw as Role) : null;
}

export function requireMarketingRole(req: Request): NextResponse | null {
  if (getRoleFromRequest(req) !== "marketing") {
    return NextResponse.json(
      { error: "Forbidden: Admissions Advisors cannot access the campaign planner." },
      { status: 403 },
    );
  }
  return null;
}
