"use client";

import { useEffect, useState } from "react";
import type { AuditLogDTO, CampaignDTO } from "@/lib/api/client";
import { auditAssetId } from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { AssetCard } from "./AssetCard";

export function DraftsStep({
  campaign,
  logs,
  focusAssetId,
  onFocusHandled,
  onGoToPlan,
  onMutated,
  onConflict,
  onForbidden,
}: {
  campaign: CampaignDTO;
  logs: AuditLogDTO[];
  focusAssetId?: string | null;
  onFocusHandled?: () => void;
  onGoToPlan?: () => void;
  onMutated: () => Promise<void>;
  onConflict: (unsavedText?: string) => void;
  onForbidden: () => void;
}) {
  const [liveMessage, setLiveMessage] = useState("");
  const assets = campaign.assets ?? [];
  const locked = campaign.status === "LAUNCHED";
  const approved = assets.filter((a) => a.status === "APPROVED").length;
  const firstDraft = assets.find((a) => a.status === "DRAFT");

  useEffect(() => {
    if (!focusAssetId) return;
    document.getElementById(`asset-${focusAssetId}`)?.scrollIntoView({ behavior: "smooth" });
    onFocusHandled?.();
  }, [focusAssetId, onFocusHandled]);

  if (campaign.status === "BRIEF" || assets.length === 0) {
    return (
      <div className="max-w-[720px] rounded-[12px] border border-line bg-surface p-6 space-y-3">
        <p className="text-sm text-ink-secondary">
          Approve the channel plan first to generate drafts.
        </p>
        {onGoToPlan && (
          <Button variant="primary" onClick={onGoToPlan}>
            Go to plan
          </Button>
        )}
      </div>
    );
  }

  const ads = assets.filter((a) => a.type === "AD_COPY");
  const pagesAndForms = assets.filter((a) => a.type !== "AD_COPY");

  const latestApproval = (assetId: string) =>
    logs.find((l) => l.action === "APPROVE_ASSET" && auditAssetId(l) === assetId);
  const wasEdited = (assetId: string) =>
    logs.some((l) => l.action === "EDIT_ASSET" && auditAssetId(l) === assetId);

  const renderList = (items: typeof assets) =>
    items.map((a) => (
      <AssetCard
        key={a.id}
        asset={a}
        locked={locked}
        primaryApprove={firstDraft?.id === a.id}
        wasEdited={wasEdited(a.id)}
        approvalLog={latestApproval(a.id)}
        onMutated={onMutated}
        onStatusMessage={setLiveMessage}
        onConflict={onConflict}
        onForbidden={onForbidden}
      />
    ));

  return (
    <div className="max-w-[720px] space-y-6">
      <div className="sticky top-14 z-10 flex items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-4 py-3">
        <span className="font-mono text-xs text-ink-secondary">
          {approved} of {assets.length} approved
        </span>
        {firstDraft && (
          <Button
            onClick={() =>
              document.getElementById(`asset-${firstDraft.id}`)?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Next draft
          </Button>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {liveMessage}
      </p>

      {ads.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-secondary">Channel ads</h2>
          {renderList(ads)}
        </section>
      )}

      {pagesAndForms.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-secondary">Campaign pages and forms</h2>
          {renderList(pagesAndForms)}
        </section>
      )}
    </div>
  );
}
