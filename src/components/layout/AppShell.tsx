"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { getRole, setRole, type CampaignDTO, type DemoRole } from "@/lib/api/client";
import { campaignTone, humanizeStatus } from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { ChatIcon, CheckIcon, CloseIcon, HistoryIcon, LockIcon } from "@/components/ui/Icons";
import { StatusTag } from "@/components/ui/StatusTag";

export type StepKey = "brief" | "plan" | "drafts" | "launch";
export type PanelKey = "history" | "chat" | null;

export function AppShell({
  blocked = false,
  onRoleChange,
  campaign,
  activeStep,
  onSelectStep,
  renderPanel,
  children,
}: {
  blocked?: boolean;
  onRoleChange?: (role: DemoRole) => void;
  campaign?: CampaignDTO;
  activeStep?: StepKey;
  onSelectStep?: (step: StepKey) => void;
  renderPanel?: (panel: Exclude<PanelKey, null>) => ReactNode;
  children: ReactNode;
}) {
  const [role, setRoleState] = useState<DemoRole>("marketing");
  const [rightPanel, setRightPanel] = useState<PanelKey>(null);

  useEffect(() => {
    setRoleState(getRole());
  }, []);

  function changeRole(next: DemoRole) {
    setRole(next);
    setRoleState(next);
    if (next === "admissions_advisor") setRightPanel(null);
    onRoleChange?.(next);
  }

  const togglePanel = (p: Exclude<PanelKey, null>) =>
    setRightPanel((cur) => (cur === p ? null : p));

  const assets = campaign?.assets ?? [];
  const allApproved = assets.length > 0 && assets.every((a) => a.status === "APPROVED");

  const steps: Array<{
    key: StepKey;
    num: number;
    label: string;
    done: boolean;
    lockedReason?: string;
  }> = [
    { key: "brief", num: 1, label: "Brief", done: Boolean(campaign) },
    {
      key: "plan",
      num: 2,
      label: "Plan",
      done: campaign?.status === "PLAN_APPROVED" || campaign?.status === "LAUNCHED",
      lockedReason: !campaign ? "Create the brief first" : undefined,
    },
    {
      key: "drafts",
      num: 3,
      label: "Drafts",
      done: allApproved || campaign?.status === "LAUNCHED",
      lockedReason: !campaign || campaign.status === "BRIEF" ? "Approve the plan first" : undefined,
    },
    {
      key: "launch",
      num: 4,
      label: "Launch",
      done: campaign?.status === "LAUNCHED",
      lockedReason: !campaign
        ? "Create the brief first"
        : campaign.status === "BRIEF"
          ? "Approve the plan first"
          : campaign.status === "PLAN_APPROVED" && !allApproved
            ? "Approve all drafts first"
            : undefined,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 h-14 border-b border-line bg-surface px-4 sm:px-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="text-sm font-semibold text-ink hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
        >
          EDMO 360 · Connected University
        </Link>

        <div className="flex items-center gap-2">
          {!blocked && campaign && renderPanel && (
            <Button
              variant={rightPanel === "history" ? "primary" : "ghost"}
              onClick={() => togglePanel("history")}
              aria-pressed={rightPanel === "history"}
            >
              <HistoryIcon />
              <span className="hidden sm:inline">History</span>
            </Button>
          )}
          {!blocked && renderPanel && (
            <Button
              variant={rightPanel === "chat" ? "primary" : "ghost"}
              onClick={() => togglePanel("chat")}
              aria-pressed={rightPanel === "chat"}
            >
              <ChatIcon />
              <span className="hidden sm:inline">Chat</span>
            </Button>
          )}
          <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <span className="hidden md:inline">Demo role</span>
            <select
              aria-label="Demo role"
              value={role}
              onChange={(e) => changeRole(e.target.value as DemoRole)}
              className="rounded-[8px] border border-control bg-surface px-2 py-1 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="marketing">Marketing</option>
              <option value="admissions_advisor">Admissions Advisor</option>
            </select>
          </label>
        </div>
      </header>

      {blocked ? (
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <div className="rounded-[12px] border border-line bg-surface p-6 space-y-3">
            <h1 className="text-xl font-semibold text-ink">
              Admissions advisors cannot access campaigns
            </h1>
            <p className="text-sm text-ink-secondary">
              Campaign reads and edits require the Marketing role. API routes also enforce 403.
            </p>
            <Button variant="primary" onClick={() => changeRole("marketing")}>
              Switch to Marketing
            </Button>
          </div>
        </main>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row">
          {activeStep && (
            <nav
              aria-label="Campaign steps"
              className="border-b md:border-b-0 md:border-r border-line bg-surface md:w-60 shrink-0 p-3 md:p-4"
            >
              <ol className="flex md:flex-col gap-1 overflow-x-auto">
                {steps.map((s) => {
                  const isActive = activeStep === s.key;
                  const locked = Boolean(s.lockedReason) && !isActive;
                  return (
                    <li key={s.key} className="shrink-0">
                      <button
                        type="button"
                        disabled={locked || !onSelectStep}
                        onClick={() => onSelectStep?.(s.key)}
                        className={`w-full text-left rounded-[8px] px-3 py-2 text-sm transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          isActive
                            ? "bg-selected text-accent font-medium"
                            : locked
                              ? "text-ink-muted cursor-not-allowed"
                              : "text-ink hover:bg-hover"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            {s.num} {s.label}
                          </span>
                          {s.done ? (
                            <CheckIcon className="h-3.5 w-3.5 text-success" />
                          ) : locked ? (
                            <LockIcon className="h-3.5 w-3.5 text-ink-muted" />
                          ) : null}
                        </div>
                        {locked && <p className="mt-0.5 text-xs text-ink-muted">{s.lockedReason}</p>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}

          <main className="flex-1 min-w-0 px-4 sm:px-6 py-6">
            {campaign && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 max-w-[960px]">
                <h1 className="text-xl font-semibold text-ink">{campaign.title}</h1>
                <StatusTag
                  tone={campaignTone(campaign.status)}
                  label={humanizeStatus(campaign.status)}
                />
              </div>
            )}
            {children}
          </main>

          {rightPanel && renderPanel && (
            <aside
              aria-label={rightPanel === "history" ? "Audit history" : "Campaign chat"}
              className="fixed inset-0 z-30 bg-surface lg:static lg:inset-auto lg:w-[360px] lg:border-l border-line flex flex-col shrink-0 shadow-lg lg:shadow-none"
            >
              <div className="h-12 border-b border-line px-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  {rightPanel === "history" ? "History" : "Chat"}
                </h2>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setRightPanel(null)}
                  className="rounded-[8px] p-1 text-ink-secondary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderPanel(rightPanel)}</div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
