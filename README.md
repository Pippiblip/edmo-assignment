# EDMO 360 Campaign Planner

Human-in-the-loop marketing campaign planner for **Connected University** (`admissions@connected.example.edu`).\
**Core Philosophy:** *"AI proposes, human approves, server enforces."*

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 3.4 · Prisma `^6.1.0` (Neon PostgreSQL) · Vitest 2 · Vercel

> **Status:** Sectors 1–3 (DB schema, generators, compliance, RBAC, audit logs, and campaign API routes) are complete (`npm run typecheck` = 0 errors, `npm test` = 23/23 passing). Sector 4 (4-step UI, Role Switcher, Audit Drawer, Agentic Chat) is up next.

---

## 1. Environment Requirements

* **Database:** A [Neon](https://neon.tech) PostgreSQL database (Prisma is pinned to `^6.1.0`).
* **Env File:** Copy `.env.example` to `.env` and configure the following:

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | — | Neon PostgreSQL connection string. |
| `LLM_API_KEY` | No | Unset | OpenAI-compatible API key. If omitted (or on error), falls back to offline `TemplateGenerator`. |
| `LLM_API_URL` | No | `https://api.groq.com/openai/v1/chat/completions` | Custom OpenAI-compatible endpoint. |
| `LLM_MODEL` | No | `openai/gpt-oss-20b` | Model name for `LLMGenerator`. |

> **RBAC Note:** Locally (`NODE_ENV !== "production"`), requests without a role default to `marketing`. In production (`NODE_ENV === "production"`), requests without an `x-user-role: marketing` header or `edmo_role=marketing` cookie return `403`.

---

## 2. Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (add your Neon DATABASE_URL)
cp .env.example .env

# 3. Validate schema, generate Prisma client, and push tables to Neon
npm run db:validate && npm run db:generate && npm run db:push

# 4. Run typecheck and tests (23/23 tests should pass)
npm run typecheck && npm test

# 5. Start the development server
npm run dev
```

### Vercel Deployment Notes

* Add `"postinstall": "prisma generate"` to `package.json` to prevent Prisma v6 client caching issues on Vercel.
* Set `DATABASE_URL` (and optional `LLM_API_KEY`) in Vercel Environment Variables and run `npx prisma db push` against your production Neon DB.

---

## 3. Project Folder Structure

```text
.
├── prisma/
│   └── schema.prisma                      # Campaign (channels), ChannelOption, Asset (channelOption), AuditLog
└── src/
    ├── components/                        # Reserved for Sector 4 UI
    ├── lib/
    │   ├── db.ts                          # Singleton Prisma client (export: prisma)
    │   ├── audit/
    │   │   └── logger.ts                  # recordAudit() -> prisma.auditLog
    │   ├── auth/
    │   │   ├── rbac.ts                    # getRoleFromRequest(), requireMarketingRole()
    │   │   └── rbac.test.ts               # 3 tests
    │   ├── generators/
    │   │   ├── interface.ts               # CampaignGenerator contract & content types
    │   │   ├── template.ts                # Offline TemplateGenerator (Rule A & C compliant)
    │   │   ├── llm.ts                     # LLMGenerator w/ automatic TemplateGenerator fallback
    │   │   ├── index.ts                   # getCampaignGenerator(), toBrief()
    │   │   └── generators.test.ts         # 4 tests
    │   └── validators/
    │       ├── compliance.ts              # validateAssetForApproval() (Rules A, B, C)
    │       └── compliance.test.ts         # 3 tests
    └── app/
        ├── page.tsx                       # Minimal scaffold (4-step UI in Sector 4)
        └── api/
            ├── chat/                      # Reserved for Sector 4 Agentic Chat
            └── campaigns/
                ├── route.ts               # GET list, POST create brief + channels
                ├── campaigns.test.ts      # 13 tests (compliance, gates, RBAC, audit, 409 lock)
                └── [id]/
                    ├── route.ts           # GET campaign (channels, assets, auditLogs)
                    ├── audit/route.ts     # GET audit logs
                    ├── plan/
                    │   ├── route.ts       # PATCH channels & budgets (409 if LAUNCHED)
                    │   └── approve/route.ts # POST approve plan + generate drafts (409 if LAUNCHED)
                    ├── assets/[assetId]/
                    │   ├── route.ts       # PATCH edit asset -> DRAFT (409 if LAUNCHED)
                    │   ├── approve/route.ts # POST compliance gate -> APPROVED
                    │   └── regenerate/route.ts # POST regenerate -> DRAFT (409 if LAUNCHED)
                    └── launch/route.ts    # POST launch gate -> LAUNCHED
```

---

## Key Server-Side Guarantees

* **RBAC:** Only `marketing` can mutate/access campaign endpoints (`admissions_advisor` and unknown roles get `403`).
* **Compliance Gates:** Enforces per-channel ad character limits (Rule A), blocks prohibited claims recursively (Rule B), and requires an `email_consent` checkbox on registration forms (Rule C).
* **State Machine:** `BRIEF` → `PLAN_APPROVED` → `LAUNCHED`. Editing/regenerating resets assets to `DRAFT`; launched campaigns lock mutations with `409 Conflict`.
* **Audit Trail:** Every mutation logs to `AuditLog` (`onDelete: SetNull` preserves history).
