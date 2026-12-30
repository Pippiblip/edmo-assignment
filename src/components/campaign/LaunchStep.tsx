"use client";

import { useState } from "react";
import { api, ApiError, type AuditLogDTO, type CampaignDTO } from "@/lib/api/client";
import {
  assetLabel,
  auditAssetId,
  formatDate,
  formatTimestamp,
  formatUsd,
  humanizeChannel,
} from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { StatusTag } from "@/components/ui/StatusTag";

export function LaunchStep({
  campaign,
  logs,
  onGoToDrafts,
  onLaunched,
  onConflict,
  onForbidden,
}: {
  campaign: CampaignDTO;
  logs: AuditLogDTO[];
  onGoToDrafts: () => void;
  onLaunched: () => Promise<void>;
  onConflict: () => void;
  onForbidden: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [landingUrl, setLandingUrl] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const selectedChannels = (campaign.channels ?? []).filter((c) => c.selected);
  const totalBudget = selectedChannels.reduce((s, c) => s + c.budget, 0);
  const assets = campaign.assets ?? [];
  const draftAssets = assets.filter((a) => a.status !== "APPROVED");
  const isLaunched = campaign.status === "LAUNCHED";
  const canLaunch =
    campaign.status === "PLAN_APPROVED" && assets.length > 0 && draftAssets.length === 0;

  async function runLaunch() {
    setConfirmOpen(false);
    setLaunching(true);
    setError(null);
    try {
      const res = await api.launchCampaign(campaign.id);
      setLandingUrl(res.landingPageUrl);
      await onLaunched();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else setError(e instanceof Error ? e.message : "Could not launch campaign.");
    } finally {
      setLaunching(false);
    }
  }

  return (
    <div className="max-w-[720px] space-y-5">
      {isLaunched && (
        <div className="rounded-[12px] border border-line bg-hover p-4 text-sm text-ink">
          Campaign locked. Plan and assets are read-only.
          {landingUrl && <p className="mt-1 font-mono text-xs text-accent">{landingUrl}</p>}
        </div>
      )}

      <section className="rounded-[12px] border border-line bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold text-ink">
          {isLaunched ? "Launch receipt" : "Launch check sheet"}
        </h2>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-line pb-4">
          <div>
            <dt className="text-ink-muted">Program</dt>
            <dd className="font-medium text-ink">{campaign.program}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Event date</dt>
            <dd className="font-mono text-ink">{formatDate(campaign.eventDate)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Reg goal</dt>
            <dd className="font-mono tabular-nums text-ink">{campaign.regGoal}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Selected budget</dt>
            <dd className="font-mono tabular-nums text-ink">{formatUsd(totalBudget)}</dd>
          </div>
        </dl>

        <div className="space-y-1">
          <h3 className="text-xs font-medium text-ink-muted">Selected channels</h3>
          <ul className="divide-y divide-line text-sm">
            {selectedChannels.map((c) => (
              <li key={c.id} className="py-1.5 flex justify-between">
                <span>{humanizeChannel(c.channel)}</span>
                <span className="font-mono tabular-nums">{formatUsd(c.budget)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1">
          <h3 className="text-xs font-medium text-ink-muted">Assets</h3>
          <ul className="divide-y divide-line text-sm">
            {assets.map((a) => {
              const log = logs.find((l) => l.action === "APPROVE_ASSET" && auditAssetId(l) === a.id);
              return (
                <li key={a.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-ink">{assetLabel(a)}</span>
                    {log && a.status === "APPROVED" && (
                      <span className="ml-2 font-mono text-xs text-ink-muted">
                        {log.role} · {formatTimestamp(log.timestamp)}
                      </span>
                    )}
                  </div>
                  <StatusTag
                    tone={a.status === "APPROVED" ? "approved" : "draft"}
                    label={a.status === "APPROVED" ? "Approved" : "Draft"}
                  />
                </li>
              );
            })}
          </ul>
        </div>

        <p aria-live="polite" className="sr-only">
          {isLaunched ? "Campaign launched and locked." : error ?? ""}
        </p>

        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}

        {!isLaunched && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line">
            {assets.length === 0 ? (
              <span className="text-xs text-ink-muted">Approve the plan and drafts first.</span>
            ) : draftAssets.length > 0 ? (
              <button type="button" onClick={onGoToDrafts} className="text-xs text-accent underline">
                {draftAssets.length} {draftAssets.length === 1 ? "asset is" : "assets are"} still in Draft
              </button>
            ) : (
              <span className="text-xs text-success">All assets approved and ready.</span>
            )}
            <Button
              variant="primary"
              disabled={!canLaunch || launching}
              onClick={() => setConfirmOpen(true)}
            >
              {launching ? "Launching…" : "Launch campaign"}
            </Button>
          </div>
        )}
      </section>

      <Dialog open={confirmOpen} title="Launch campaign" onClose={() => setConfirmOpen(false)}>
        <p className="text-sm text-ink-secondary mb-4">
          Launch {campaign.title}? The plan and assets lock.
        </p>
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={runLaunch}>
            Launch campaign
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
