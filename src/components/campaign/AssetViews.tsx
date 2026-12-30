"use client";

import { useRef, useState } from "react";
import { CHANNEL_LIMITS } from "@/lib/validators/compliance";
import { api, ApiError, type AssetDTO, type AuditLogDTO } from "@/lib/api/client";
import { humanizeChannel, parseComplianceErrors } from "@/lib/ui/format";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, inputClass } from "@/components/ui/Field";
import { StatusTag } from "@/components/ui/StatusTag";
import { ProofLine } from "./ProofLine";

function assetHeading(asset: AssetDTO) {
  if (asset.type === "AD_COPY") {
    return `${asset.channelOption ? humanizeChannel(asset.channelOption.channel) : "Channel"} · Ad copy`;
  }
  return asset.type === "LANDING_PAGE" ? "Landing page" : "Registration form";
}

export function AssetCard({
  asset,
  locked,
  primaryApprove,
  approvalLog,
  onMutated,
  onConflict,
  onForbidden,
}: {
  asset: AssetDTO;
  locked: boolean;
  primaryApprove: boolean;
  approvalLog?: AuditLogDTO;
  onMutated: () => Promise<void>;
  onConflict: (unsavedText?: string) => void;
  onForbidden: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AssetDTO["content"]>(asset.content);
  const [busy, setBusy] = useState<null | "approve" | "save" | "regen">(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const parsed = parseComplianceErrors(errors);
  const isApproved = asset.status === "APPROVED";

  function openEdit() {
    setDraft(structuredClone(asset.content));
    setEditing(true);
  }

  async function handleApprove() {
    setBusy("approve");
    setErrors([]);
    try {
      await api.approveAsset(asset.campaignId, asset.id);
      await onMutated();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else if (e instanceof ApiError && e.status === 400 && e.errors) {
        setErrors(e.errors);
        setDraft(structuredClone(asset.content));
        setEditing(true);
        setTimeout(() => firstFieldRef.current?.focus(), 0);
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
      await api.editAsset(asset.campaignId, asset.id, draft);
      setEditing(false);
      await onMutated();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) {
        onConflict(JSON.stringify(draft, null, 2));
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
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onForbidden();
      else if (e instanceof ApiError && e.status === 409) onConflict();
      else setErrors([e instanceof Error ? e.message : "Could not regenerate asset."]);
    } finally {
      setBusy(null);
    }
  }

  return (
    <article
      id={`asset-${asset.id}`}
      className={`rounded-[12px] bg-surface p-5 space-y-4 ${
        isApproved ? "border border-control" : "border border-dashed border-control"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{assetHeading(asset)}</h3>
        <StatusTag tone={isApproved ? "approved" : "draft"} label={isApproved ? "Approved" : "Draft"} />
      </div>

      {!editing ? (
        <AssetPreview asset={asset} />
      ) : (
        <AssetEditor
          asset={asset}
          draft={draft}
          onChange={setDraft}
          parsedErrors={parsed}
          firstFieldRef={firstFieldRef}
        />
      )}

      {parsed.general.length > 0 && (
        <ul role="alert" className="rounded-[8px] border border-danger bg-danger-bg px-3 py-2 text-xs text-danger space-y-1">
          {parsed.general.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <ProofLine
        asset={editing ? ({ ...asset, content: draft } as AssetDTO) : asset}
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
              <Button onClick={() => setEditing(false)} disabled={busy !== null}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} disabled={busy !== null}>
                {busy === "save" ? "Saving…" : "Save"}
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={() => (isApproved ? setConfirmRegen(true) : handleRegen())}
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

      <Dialog
        open={confirmRegen}
        title="Regenerate approved asset"
        onClose={() => setConfirmRegen(false)}
      >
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
    </article>
  );
}

function AssetPreview({ asset }: { asset: AssetDTO }) {
  if (asset.type === "AD_COPY") {
    return (
      <div className="rounded-[8px] border border-line bg-page p-4 space-y-1.5">
        <p className="text-base font-medium text-ink">{asset.content.headline}</p>
        <p className="text-sm text-ink-secondary">{asset.content.description}</p>
        <p className="text-xs font-medium text-accent pt-1">{asset.content.cta}</p>
      </div>
    );
  }
  if (asset.type === "LANDING_PAGE") {
    return (
      <div className="rounded-[8px] border border-line bg-page p-4 space-y-2">
        <p className="text-base font-semibold text-ink">{asset.content.heroHeadline}</p>
        <p className="text-sm text-ink-secondary">{asset.content.subheadline}</p>
        <ul className="list-disc pl-5 text-sm text-ink-secondary space-y-1">
          {asset.content.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-accent">{asset.content.ctaText}</span>
          <span className="font-mono text-ink-muted">{asset.content.contactEmail}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-[8px] border border-line bg-page p-4 space-y-2">
      <ul className="space-y-1.5 text-sm">
        {asset.content.fields.map((f) => (
          <li key={f.name} className="flex items-center justify-between border-b border-line pb-1">
            <span className="text-ink">{f.label}</span>
            <span className="font-mono text-xs text-ink-muted">
              {f.type} {f.required ? "· required" : ""}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-secondary pt-1">
        Email consent ({asset.content.emailConsent ? "enabled" : "disabled"}): {asset.content.consentText}
      </p>
    </div>
  );
}

function AssetEditor({
  asset,
  draft,
  onChange,
  parsedErrors,
  firstFieldRef,
}: {
  asset: AssetDTO;
  draft: AssetDTO["content"];
  onChange: (next: AssetDTO["content"]) => void;
  parsedErrors: ReturnType<typeof parseComplianceErrors>;
  firstFieldRef: React.RefObject<HTMLInputElement | null>;
}) {
  if (asset.type === "AD_COPY") {
    const c = draft as Extract<AssetDTO, { type: "AD_COPY" }>["content"];
    const lim = asset.channelOption ? CHANNEL_LIMITS[asset.channelOption.channel] : null;
    return (
      <div className="space-y-3">
        <Field
          id={`h-${asset.id}`}
          label="Headline"
          hint={lim ? `${c.headline.length}/${lim.headline}` : undefined}
          error={parsedErrors.headline}
        >
          <input
            ref={firstFieldRef}
            id={`h-${asset.id}`}
            className={inputClass}
            value={c.headline}
            onChange={(e) => onChange({ ...c, headline: e.target.value })}
          />
        </Field>
        <Field
          id={`d-${asset.id}`}
          label="Description"
          hint={lim ? `${c.description.length}/${lim.description}` : undefined}
          error={parsedErrors.description}
        >
          <textarea
            id={`d-${asset.id}`}
            rows={3}
            className={inputClass}
            value={c.description}
            onChange={(e) => onChange({ ...c, description: e.target.value })}
          />
        </Field>
        <Field id={`cta-${asset.id}`} label="Call to action">
          <input
            id={`cta-${asset.id}`}
            className={inputClass}
            value={c.cta}
            onChange={(e) => onChange({ ...c, cta: e.target.value })}
          />
        </Field>
      </div>
    );
  }

  if (asset.type === "LANDING_PAGE") {
    const c = draft as Extract<AssetDTO, { type: "LANDING_PAGE" }>["content"];
    return (
      <div className="space-y-3">
        <Field id={`hero-${asset.id}`} label="Hero headline" error={parsedErrors.headline}>
          <input
            ref={firstFieldRef}
            id={`hero-${asset.id}`}
            className={inputClass}
            value={c.heroHeadline}
            onChange={(e) => onChange({ ...c, heroHeadline: e.target.value })}
          />
        </Field>
        <Field id={`sub-${asset.id}`} label="Subheadline">
          <input
            id={`sub-${asset.id}`}
            className={inputClass}
            value={c.subheadline}
            onChange={(e) => onChange({ ...c, subheadline: e.target.value })}
          />
        </Field>
        <Field id={`bullets-${asset.id}`} label="Key points (one per line)">
          <textarea
            id={`bullets-${asset.id}`}
            rows={3}
            className={inputClass}
            value={c.bullets.join("\n")}
            onChange={(e) =>
              onChange({ ...c, bullets: e.target.value.split("\n").filter(Boolean) })
            }
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id={`lpcta-${asset.id}`} label="CTA text">
            <input
              id={`lpcta-${asset.id}`}
              className={inputClass}
              value={c.ctaText}
              onChange={(e) => onChange({ ...c, ctaText: e.target.value })}
            />
          </Field>
          <Field id={`email-${asset.id}`} label="Contact email">
            <input
              id={`email-${asset.id}`}
              className={inputClass}
              value={c.contactEmail}
              onChange={(e) => onChange({ ...c, contactEmail: e.target.value })}
            />
          </Field>
        </div>
      </div>
    );
  }

  const c = draft as Extract<AssetDTO, { type: "REG_FORM" }>["content"];
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={c.emailConsent}
          onChange={(e) => onChange({ ...c, emailConsent: e.target.checked })}
          className="h-4 w-4 accent-accent"
        />
        Require explicit email consent
      </label>
      <Field id={`consent-${asset.id}`} label="Consent text" error={parsedErrors.consent}>
        <input
          ref={firstFieldRef}
          id={`consent-${asset.id}`}
          className={inputClass}
          value={c.consentText}
          onChange={(e) => onChange({ ...c, consentText: e.target.value })}
        />
      </Field>
    </div>
  );
}
