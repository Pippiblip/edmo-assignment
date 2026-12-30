"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type CampaignDTO, type ChannelOptionDTO } from "@/lib/api/client";
import { formatUsd, humanizeChannel } from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export function PlanStep({
  campaign,
  onUpdated,
  onApproved,
  onConflict,
  onForbidden,
}: {
  campaign: CampaignDTO;
  onUpdated: () => Promise<void>;
  onApproved: () => Promise<void>;
  onConflict: () => void;
  onForbidden: () => void;
}) {
  const locked = campaign.status === "LAUNCHED";
  const [rows, setRows] = useState<ChannelOptionDTO[]>(campaign.channels ?? []);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRows(campaign.channels ?? []);
    setDirty(false);
  }, [campaign.channels]);

  const selected = rows.filter((r) => r.selected);
  const totalBudget = selected.reduce((sum, r) => sum + (Number(r.budget) || 0), 0);
  const estRegs = selected.reduce(
    (sum, r) => sum + (r.cpr > 0 ? Math.floor((Number(r.budget) || 0) / r.cpr) : 0),
    0
  );
  const overBudget = totalBudget > campaign.paidBudget;
  const pct = campaign.regGoal > 0 ? Math.min(100, Math.round((estRegs / campaign.regGoal) * 100)) : 0;

  const existingAssets = campaign.assets ?? [];
  const approvedCount = existingAssets.filter((a) => a.status === "APPROVED").length;

  function updateRow(id: string, patch: Partial<ChannelOptionDTO>) {
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setDirty(true);
  }

  async function savePlan() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await api.updatePlan(
        campaign.id,
        rows.map((r) => ({ id: r.id, selected: r.selected, budget: Number(r.budget) || 0 }))
      );
      await onUpdated();
      setNotice("Plan saved.");
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else setError(e instanceof Error ? e.message : "Could not save plan.");
    } finally {
      setSaving(false);
    }
  }

  async function runApprove() {
    setConfirmOpen(false);
    setApproving(true);
    setError(null);
    let savedBeforeApprove = false;
    try {
      if (dirty) {
        await api.updatePlan(
          campaign.id,
          rows.map((r) => ({ id: r.id, selected: r.selected, budget: Number(r.budget) || 0 }))
        );
        savedBeforeApprove = true;
      }
      await api.approvePlan(campaign.id);
      await onApproved();
    } catch (e) {
      if (savedBeforeApprove) await onUpdated();
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else setError(e instanceof Error ? e.message : "Could not approve plan.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="max-w-[960px] space-y-4">
      <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-line text-xs text-ink-muted">
              <th className="px-4 py-3 font-medium w-10">Use</th>
              <th className="px-4 py-3 font-medium">Channel</th>
              <th className="px-4 py-3 font-medium text-right">CPR</th>
              <th className="px-4 py-3 font-medium text-right">Budget</th>
              <th className="px-4 py-3 font-medium text-right">Est. registrations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 align-top">
                  <input
                    type="checkbox"
                    aria-label={`Select ${humanizeChannel(r.channel)}`}
                    checked={r.selected}
                    disabled={locked}
                    onChange={(e) => updateRow(r.id, { selected: e.target.checked })}
                    className="h-4 w-4 accent-accent"
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-ink">{humanizeChannel(r.channel)}</div>
                  <p className="text-xs text-ink-muted">{r.audience}</p>
                  <p className="text-xs text-ink-secondary mt-0.5">{r.rationale}</p>
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink-secondary">
                  {r.cpr > 0 ? formatUsd(r.cpr) : "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <input
                    type="number"
                    min={0}
                    step={50}
                    aria-label={`${humanizeChannel(r.channel)} budget`}
                    disabled={locked || !r.selected}
                    value={r.budget}
                    onChange={(e) =>
                      updateRow(r.id, { budget: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-28 rounded-[8px] border border-control bg-surface px-2 py-1 text-right font-mono text-sm tabular-nums disabled:bg-hover disabled:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  />
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">
                  {r.cpr > 0 ? Math.floor((Number(r.budget) || 0) / r.cpr) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-0 rounded-[12px] border border-line bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm">
              Selected budget:{" "}
              <span className={`font-mono font-medium tabular-nums ${overBudget ? "text-danger" : "text-ink"}`}>
                {formatUsd(totalBudget)}
              </span>{" "}
              <span className="text-ink-muted">/ {formatUsd(campaign.paidBudget)} paid budget</span>
            </div>
            {overBudget && (
              <p className="text-xs text-danger">
                Selected budget exceeds the campaign paid budget by {formatUsd(totalBudget - campaign.paidBudget)}.
              </p>
            )}
          </div>

          <div className="min-w-[220px] space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-ink-secondary">Est. registrations</span>
              <span className="font-mono tabular-nums text-ink">
                {estRegs} / {campaign.regGoal}
              </span>
            </div>
            <div className="h-2 rounded-full bg-hover overflow-hidden">
              <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div aria-live="polite" className="text-xs">
          {notice && <span className="text-success">{notice}</span>}
          {error && <span className="text-danger">{error}</span>}
        </div>

        {!locked && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {selected.length === 0 && (
              <span className="text-xs text-ink-muted mr-auto">
                Select at least one channel to approve the plan.
              </span>
            )}
            <Button onClick={savePlan} disabled={!dirty || saving || approving}>
              {saving ? "Saving…" : "Save plan"}
            </Button>
            <Button
              variant="primary"
              disabled={selected.length === 0 || saving || approving}
              onClick={() => (existingAssets.length > 0 ? setConfirmOpen(true) : runApprove())}
            >
              {approving ? "Generating drafts…" : "Approve plan and generate drafts"}
            </Button>
          </div>
        )}
      </div>

      <Dialog open={confirmOpen} title="Replace existing drafts" onClose={() => setConfirmOpen(false)}>
        <p className="text-sm text-ink-secondary mb-4">
          Replaces {existingAssets.length} assets, {approvedCount} approved. All new drafts start unapproved.
        </p>
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={runApprove}>
            Approve plan and replace
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
