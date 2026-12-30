import { describe, expect, it } from "vitest";
import { requireMarketingRole } from "./rbac";

describe("requireMarketingRole", () => {
  it("blocks admissions_advisor via x-user-role header with 403", async () => {
    const req = new Request("http://localhost/api/campaigns", {
      headers: { "x-user-role": "admissions_advisor" },
    });
    const res = requireMarketingRole(req);
    expect(res?.status).toBe(403);
  });

  it("blocks admissions_advisor via edmo_role cookie with 403", () => {
    const req = new Request("http://localhost/api/campaigns", {
      headers: { cookie: "foo=bar; edmo_role=admissions_advisor" },
    });
    expect(requireMarketingRole(req)?.status).toBe(403);
  });

  it("allows marketing role", () => {
    const req = new Request("http://localhost/api/campaigns", {
      headers: { "x-user-role": "marketing" },
    });
    expect(requireMarketingRole(req)).toBeNull();
  });
});
