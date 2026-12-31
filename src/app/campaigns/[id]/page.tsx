"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, type AuditLogDTO, type CampaignDTO } from "@/lib/api/client";
import { AppShell, type StepKey } from "@/components/layout/AppShell";
import { BriefForm } from "@/components/campaign/BriefForm";
import { PlanStep } from "@/components/campaign/PlanStep";
import { DraftsStep } from "@/components/campaign/DraftsStep";
import { LaunchStep } from "@/components/campaign/LaunchStep";
import { AuditPanel } from "@/components/campaign/AuditPanel";
import { ChatPanel } from "@/components/campaign/ChatPanel";
import { Button } from "@/components/ui/Button";

function CampaignDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [campaign, setCampaign] = useState<CampaignDTO | null>(null);
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusErr, setStatusErr] = useState<null | 403 | 404>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [conflictText, setConflictText] = useState<string | null>(null);
  const [focusAssetId, setFocusAssetId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatusErr(null);
    setLoadError(null);
    try {
      const [{ campaign: c }, { logs: audit }] = await Promise.all([
        api.getCampaign(id),
        api.getAuditLogs(id),
      ]);
      setCampaign(c);
      setLogs(audit);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
        setStatusErr(e.status);
      } else {
        setLoadError(e instanceof Error ? e.message : "Could not load campaign.");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConflict = (unsaved?: string) => {
    setConflictText(unsaved ?? "");
    load();
  };

  const stepParam = searchParams.get("step") as StepKey | null;
  const activeStep: StepKey =
    stepParam && ["brief", "plan", "drafts", "launch"].includes(stepParam)
      ? stepParam
      : campaign?.status === "LAUNCHED"
        ? "launch"
        : campaign?.status === "PLAN_APPROVED"
          ? "drafts"
          : "plan";

  const goStep = (s: StepKey) => router.replace(`/campaigns/${id}?step=${s}`);

  if (statusErr === 404) {
    return (
      <AppShell onRoleChange={load}>
        <div className="max-w-md mx-auto py-16 text-center space-y-3">
          <h1 className="text-lg font-semibold text-ink">Campaign not found</h1>
          <Link href="/">
            <Button variant="primary">Back to campaigns</Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      blocked={statusErr === 403}
      onRoleChange={() => {
        setLoading(true);
        load();
      }}
      campaign={campaign ?? undefined}
      activeStep={activeStep}
      onSelectStep={goStep}
      renderPanel={(panel) =>
        panel === "history" ? (
          <AuditPanel
            logs={logs}
            existingAssetIds={new Set((campaign?.assets ?? []).map((a) => a.id))}
            onJumpToAsset={(assetId) => {
              setFocusAssetId(assetId);
              goStep("drafts");
            }}
          />
        ) : (
          <ChatPanel
            campaign={campaign ?? undefined}
            onExecuted={load}
            onForbidden={() => setStatusErr(403)}
            onConflict={() => handleConflict()}
          />
        )
      }
    >
      {conflictText !== null && (
        <div
          role="alert"
          className="mb-4 max-w-[720px] rounded-[12px] border border-danger bg-danger-bg p-4 space-y-2"
        >
          <p className="text-sm font-medium text-danger">
            This campaign is already launched. The view is now read-only.
          </p>
          {conflictText && (
            <textarea
              readOnly
              rows={4}
              value={conflictText}
              aria-label="Unsaved copy preserved for copying"
              className="w-full rounded-[8px] border border-control bg-surface p-2 font-mono text-xs text-ink"
            />
          )}
        </div>
      )}

      {loadError && !loading ? (
        <div
          role="alert"
          className="max-w-[720px] rounded-[12px] border border-danger bg-danger-bg p-4 flex items-center justify-between gap-4"
        >
          <span className="text-sm text-danger">{loadError}</span>
          <Button
            onClick={() => {
              setLoading(true);
              load();
            }}
          >
            Retry
          </Button>
        </div>
      ) : loading || !campaign ? (
        <div className="max-w-[720px] space-y-3" aria-busy="true">
          <div className="h-10 rounded-[12px] border border-line bg-surface" />
          <div className="h-48 rounded-[12px] border border-line bg-surface" />
        </div>
      ) : activeStep === "brief" ? (
        <BriefForm
  initial={campaign}
  campaignId={campaign.id}
  readOnly={campaign.status === "LAUNCHED"}
  onSaved={load}
  onConflict={() => handleConflict()}
  onForbidden={() => setStatusErr(403)}
/>


      ) : activeStep === "plan" ? (
        <PlanStep
          campaign={campaign}
          onUpdated={load}
          onApproved={async () => {
            await load();
            goStep("drafts");
          }}
          onConflict={() => handleConflict()}
          onForbidden={() => setStatusErr(403)}
        />
      ) : activeStep === "drafts" ? (
        <DraftsStep
          campaign={campaign}
          logs={logs}
          focusAssetId={focusAssetId}
          onFocusHandled={() => setFocusAssetId(null)}
          onGoToPlan={() => goStep("plan")}
          onMutated={load}
          onConflict={handleConflict}
          onForbidden={() => setStatusErr(403)}
        />
      ) : (
        <LaunchStep
          campaign={campaign}
          logs={logs}
          onGoToDrafts={() => goStep("drafts")}
          onLaunched={load}
          onConflict={() => handleConflict()}
          onForbidden={() => setStatusErr(403)}
        />
      )}
    </AppShell>
  );
}

export default function CampaignDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 max-w-[720px] space-y-3" aria-busy="true">
          <div className="h-10 rounded-[12px] border border-line bg-surface" />
          <div className="h-48 rounded-[12px] border border-line bg-surface" />
        </div>
      }
    >
      <CampaignDetailContent />
    </Suspense>
  );
}
