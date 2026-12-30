"use client";

import type { RefObject } from "react";
import type { AssetDTO } from "@/lib/api/client";
import type { ParsedComplianceErrors } from "@/lib/ui/format";
import { Field, inputClass } from "@/components/ui/Field";

type RegAsset = Extract<AssetDTO, { type: "REG_FORM" }>;

export function RegFormAsset({
  asset,
  editing,
  onChange,
  parsedErrors,
  firstFieldRef,
}: {
  asset: RegAsset;
  editing: boolean;
  onChange: (next: RegAsset) => void;
  parsedErrors: ParsedComplianceErrors;
  firstFieldRef: RefObject<HTMLInputElement | null>;
}) {
  const { fields, emailConsent, consentText } = asset.content;
  const hasRequiredConsentField = fields.some(
    (f) => f.name === "email_consent" && f.type === "checkbox" && f.required
  );

  function toggleConsent(checked: boolean) {
    const nextFields = checked
      ? hasRequiredConsentField
        ? fields
        : [
            ...fields.filter((f) => f.name !== "email_consent"),
            {
              name: "email_consent",
              label: "Email updates consent",
              type: "checkbox" as const,
              required: true,
            },
          ]
      : fields.filter((f) => f.name !== "email_consent");

    onChange({
      ...asset,
      content: { ...asset.content, emailConsent: checked, fields: nextFields },
    });
  }

  if (!editing) {
    return (
      <div className="rounded-[8px] border border-line bg-page p-4 space-y-2">
        <ul className="space-y-1.5 text-sm">
          {fields.map((f) => (
            <li key={f.name} className="flex items-center justify-between border-b border-line pb-1">
              <span className="text-ink">{f.label}</span>
              <span className="font-mono text-xs text-ink-muted">
                {f.type} {f.required ? "· required" : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-secondary pt-1">
          Email consent ({emailConsent && hasRequiredConsentField ? "enabled" : "missing"}):{" "}
          {consentText}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={emailConsent && hasRequiredConsentField}
          onChange={(e) => toggleConsent(e.target.checked)}
          className="h-4 w-4 accent-accent"
        />
        Require explicit email consent checkbox (`email_consent`)
      </label>
      <Field id={`consent-${asset.id}`} label="Consent text" error={parsedErrors.consent}>
        <input
          ref={firstFieldRef}
          id={`consent-${asset.id}`}
          className={inputClass}
          value={consentText}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, consentText: e.target.value } })
          }
        />
      </Field>
    </div>
  );
}
