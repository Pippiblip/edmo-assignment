"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError, type AssetDTO, type AuditLogDTO } from "@/lib/api/client";
import { assetLabel, parseComplianceErrors } from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { StatusTag } from "@/components/ui/StatusTag";
import { ProofLine } from "./ProofLine";
import { AdCopyAsset } from "./AdCopyAsset";
import { LandingPageAsset } from "./LandingPageAsset";
import { RegFormAsset } from "./RegFormAsset";

export function AssetCard({
  asset,
  locked,
  primaryApprove,
  wasEdited,
  approvalLog,
  onMutated,
  onStatusMessage,
  onConflict,
  onForbidden,
}: {
  asset: AssetDTO;
  locked: boolean;
  primaryApprove: boolean;
  wasEdited: boolean;
  approvalLog?: AuditLogDTO;
  onMutated: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
  onConflict: (unsavedText?: string) => void;
  onForbidden: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AssetDTO>(asset);
  const [busy, setBusy] = useState<null | "approve" | "save" | "regen">(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const label = assetLabel(asset);
  const parsed = parseComplianceErrors(errors);
  const isApproved = asset.status === "APPROVED";
  const isDirty = editing && JSON.stringify(draft.content) !== JSON.stringify(asset.content);

  useEffect(() => {
    if (editing && errors.length > 0) firstFieldRef.current?.focus();
  }, [editing, errors]);

  function openEdit() {
    setDraft(structuredClone(asset));
    setEditing(true);
  }

  function requestCancel() {
    if (isDirty) setConfirmDiscard(true);
    else setEditing(false);
  }

  async function handleApprove() {
    setBusy("approve");
    setErrors([]);
    try {
      await api.approveAsset(asset.campaignId, asset.id);
      await onMutated();
      onStatusMessage(`${label} approved.`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else if (e instanceof ApiError && e.status === 400 && e.errors) {
        setErrors(e.errors);
        setDraft(structuredClone(asset));
        setEditing(true);
        onStatusMessage(`${label} failed compliance check.`);
      } else {
        setErrors([e instanceof Error ? e.message : "Could not approve asset."]);
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    setBusy("save");
    setErrors([]);
    try {
      await api.editAsset(asset.campaignId, asset.id, draft.content);
      setEditing(false);
      await onMutated();
      onStatusMessage(`${label} saved as Draft.`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) {
        onConflict(JSON.stringify(draft.content, null, 2));
        setEditing(false);
      } else {
        setErrors([e instanceof Error ? e.message : "Could not save edits."]);
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleRegen() {
    setConfirmRegen(false);
    setBusy("regen");
    setErrors([]);
    try {
      await api.regenerateAsset(asset.campaignId, asset.id);
      setEditing(false);
      await onMutated();
      onStatusMessage(`${label} regenerated.`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else setErrors([e instanceof Error ? e.message : "Could not regenerate asset."]);
    } finally {
      setBusy(null);
    }
  }

  const current = editing ? draft : asset;

  return (
    <article
      id={`asset-${asset.id}`}
      className={`rounded-[12px] bg-surface p-5 space-y-4 ${
        isApproved ? "border border-control" : "border border-dashed border-control"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{label}</h3>
        <StatusTag tone={isApproved ? "approved" : "draft"} label={isApproved ? "Approved" : "Draft"} />
      </div>

      {current.type === "AD_COPY" ? (
        <AdCopyAsset
          asset={current}
          editing={editing}
          onChange={setDraft}
          parsedErrors={parsed}
          firstFieldRef={firstFieldRef}
        />
      ) : current.type === "LANDING_PAGE" ? (
        <LandingPageAsset
          asset={current}
          editing={editing}
          onChange={setDraft}
          parsedErrors={parsed}
          firstFieldRef={firstFieldRef}
        />
      ) : (
        <RegFormAsset
          asset={current}
          editing={editing}
          onChange={setDraft}
          parsedErrors={parsed}
          firstFieldRef={firstFieldRef}
        />
      )}

      {parsed.general.length > 0 && (
        <ul
          role="alert"
          className="rounded-[8px] border border-danger bg-danger-bg px-3 py-2 text-xs text-danger space-y-1"
        >
          {parsed.general.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <ProofLine
        asset={current}
        hasClaimFailure={Boolean(parsed.prohibitedClaim)}
        hasConsentFailure={Boolean(parsed.consent)}
        approvalLog={approvalLog}
      />

      {!locked && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {editing ? (
            <>
              {isApproved && (
                <span className="text-xs text-danger mr-auto">
                  Saving returns this to Draft and locks launch
                </span>
              )}
              <Button onClick={requestCancel} disabled={busy !== null}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} disabled={busy !== null}>
                {busy === "save" ? "Saving…" : "Save"}
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={() => (isApproved || wasEdited ? setConfirmRegen(true) : handleRegen())}
                disabled={busy !== null}
              >
                {busy === "regen" ? "Regenerating…" : "Regenerate"}
              </Button>
              <Button onClick={openEdit} disabled={busy !== null}>
                Edit
              </Button>
              {!isApproved && (
                <Button
                  variant={primaryApprove ? "primary" : "neutral"}
                  onClick={handleApprove}
                  disabled={busy !== null}
                >
                  {busy === "approve" ? "Approving…" : "Approve"}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      <Dialog open={confirmRegen} title="Regenerate asset" onClose={() => setConfirmRegen(false)}>
        <p className="text-sm text-ink-secondary mb-4">
          Regenerating overwrites this copy, returns the asset to Draft, and locks launch.
        </p>
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirmRegen(false)}>Cancel</Button>
          <Button variant="primary" onClick={handleRegen}>
            Regenerate
          </Button>
        </div>
      </Dialog>

      <Dialog open={confirmDiscard} title="Discard unsaved edits" onClose={() => setConfirmDiscard(false)}>
        <p className="text-sm text-ink-secondary mb-4">Your unsaved changes will be lost.</p>
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirmDiscard(false)}>Keep editing</Button>
          <Button
            variant="primary"
            onClick={() => {
              setConfirmDiscard(false);
              setEditing(false);
            }}
          >
            Discard
          </Button>
        </div>
      </Dialog>
    </article>
  );
}
