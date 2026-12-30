"use client";

import type { RefObject } from "react";
import type { AssetDTO } from "@/lib/api/client";
import { claimErrorFor, type ParsedComplianceErrors } from "@/lib/ui/format";
import { Field, inputClass } from "@/components/ui/Field";

type LandingAsset = Extract<AssetDTO, { type: "LANDING_PAGE" }>;

export function LandingPageAsset({
  asset,
  editing,
  onChange,
  parsedErrors,
  firstFieldRef,
}: {
  asset: LandingAsset;
  editing: boolean;
  onChange: (next: LandingAsset) => void;
  parsedErrors: ParsedComplianceErrors;
  firstFieldRef: RefObject<HTMLInputElement | null>;
}) {
  const { heroHeadline, subheadline, bullets, ctaText, contactEmail } = asset.content;

  if (!editing) {
    return (
      <div className="rounded-[8px] border border-line bg-page p-4 space-y-2">
        <p className="text-base font-semibold text-ink">{heroHeadline}</p>
        <p className="text-sm text-ink-secondary">{subheadline}</p>
        <ul className="list-disc pl-5 text-sm text-ink-secondary space-y-1">
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-accent">{ctaText}</span>
          <span className="font-mono text-ink-muted">{contactEmail}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Field
        id={`hero-${asset.id}`}
        label="Hero headline"
        error={parsedErrors.headline ?? claimErrorFor(heroHeadline, parsedErrors.prohibitedClaim)}
      >
        <input
          ref={firstFieldRef}
          id={`hero-${asset.id}`}
          className={inputClass}
          value={heroHeadline}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, heroHeadline: e.target.value } })
          }
        />
      </Field>
      <Field
        id={`sub-${asset.id}`}
        label="Subheadline"
        error={claimErrorFor(subheadline, parsedErrors.prohibitedClaim)}
      >
        <input
          id={`sub-${asset.id}`}
          className={inputClass}
          value={subheadline}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, subheadline: e.target.value } })
          }
        />
      </Field>
      <Field
        id={`bullets-${asset.id}`}
        label="Key points (one per line)"
        error={claimErrorFor(bullets.join(" "), parsedErrors.prohibitedClaim)}
      >
        <textarea
          id={`bullets-${asset.id}`}
          rows={3}
          className={inputClass}
          value={bullets.join("\n")}
          onChange={(e) =>
            onChange({
              ...asset,
              content: { ...asset.content, bullets: e.target.value.split("\n").filter(Boolean) },
            })
          }
        />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field id={`lpcta-${asset.id}`} label="CTA text">
          <input
            id={`lpcta-${asset.id}`}
            className={inputClass}
            value={ctaText}
            onChange={(e) =>
              onChange({ ...asset, content: { ...asset.content, ctaText: e.target.value } })
            }
          />
        </Field>
        <Field id={`email-${asset.id}`} label="Contact email">
          <input
            id={`email-${asset.id}`}
            className={inputClass}
            value={contactEmail}
            onChange={(e) =>
              onChange({ ...asset, content: { ...asset.content, contactEmail: e.target.value } })
            }
          />
        </Field>
      </div>
    </div>
  );
}
