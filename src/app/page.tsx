"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type CampaignDTO } from "@/lib/api/client";
import { campaignTone, formatDate, humanizeStatus } from "@/lib/ui/format";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { StatusTag } from "@/components/ui/StatusTag";
import { ChatPanel } from "@/components/campaign/ChatPanel";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setBlocked(false);
    try {
      const { campaigns: list } = await api.listCampaigns();
      setCampaigns(list);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setBlocked(true);
      else setError(e instanceof Error ? e.message : "Could not load campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell
      blocked={blocked}
      onRoleChange={load}
      renderPanel={(panel) =>
        panel === "chat" ? (
          <ChatPanel onExecuted={load} onForbidden={() => setBlocked(true)} />
        ) : null
      }
    >
      <div className="mx-auto max-w-[960px] space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold text-ink">Campaigns</h1>
          <Link href="/campaigns/new">
            <Button variant="primary">New campaign</Button>
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger bg-danger-bg p-4 flex items-center justify-between"
          >
            <span className="text-sm text-danger">{error}</span>
            <Button onClick={load}>Retry</Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-[12px] border border-line bg-surface" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-[12px] border border-line bg-surface p-8 text-center space-y-3">
            <p className="text-sm text-ink-secondary">No campaigns yet</p>
            <Link href="/campaigns/new">
              <Button variant="primary">New campaign</Button>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[12px] border border-line bg-surface">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="px-4 py-3 font-medium">Campaign</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Event date</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-hover">
                    <td className="px-4 py-3">
                      <Link
                        href={`/campaigns/${c.id}?step=${c.status === "LAUNCHED" ? "launch" : c.status === "PLAN_APPROVED" ? "drafts" : "plan"}`}
                        className="font-medium text-ink hover:text-accent"
                      >
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusTag tone={campaignTone(c.status)} label={humanizeStatus(c.status)} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                      {formatDate(c.eventDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                      {formatDate(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
