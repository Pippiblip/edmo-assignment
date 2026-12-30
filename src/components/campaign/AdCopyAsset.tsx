"use client";

import type { RefObject } from "react";
import { CHANNEL_LIMITS } from "@/lib/validators/compliance";
import type { AssetDTO } from "@/lib/api/client";
import { claimErrorFor, type ParsedComplianceErrors } from "@/lib/ui/format";
import { Field, inputClass } from "@/components/ui/Field";

type AdAsset = Extract<AssetDTO, { type: "AD_COPY" }>;

export function AdCopyAsset({
  asset,
  editing,
  onChange,
  parsedErrors,
  firstFieldRef,
}: {
  asset: AdAsset;
  editing: boolean;
  onChange: (next: AdAsset) => void;
  parsedErrors: ParsedComplianceErrors;
  firstFieldRef: RefObject<HTMLInputElement | null>;
}) {
  const { headline, description, cta } = asset.content;
  const lim = asset.channelOption ? CHANNEL_LIMITS[asset.channelOption.channel] : null;

  if (!editing) {
    return (
      <div className="rounded-[8px] border border-line bg-page p-4 space-y-1.5">
        <p className="text-base font-medium text-ink">{headline}</p>
        <p className="text-sm text-ink-secondary">{description}</p>
        <p className="text-xs font-medium text-accent pt-1">{cta}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Field
        id={`h-${asset.id}`}
        label="Headline"
        hint={lim ? `${headline.length}/${lim.headline}` : undefined}
        hintDanger={Boolean(lim && headline.length > lim.headline)}
        error={parsedErrors.headline ?? claimErrorFor(headline, parsedErrors.prohibitedClaim)}
      >
        <input
          ref={firstFieldRef}
          id={`h-${asset.id}`}
          className={inputClass}
          value={headline}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, headline: e.target.value } })
          }
        />
      </Field>
      <Field
        id={`d-${asset.id}`}
        label="Description"
        hint={lim ? `${description.length}/${lim.description}` : undefined}
        hintDanger={Boolean(lim && description.length > lim.description)}
        error={parsedErrors.description ?? claimErrorFor(description, parsedErrors.prohibitedClaim)}
      >
        <textarea
          id={`d-${asset.id}`}
          rows={3}
          className={inputClass}
          value={description}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, description: e.target.value } })
          }
        />
      </Field>
      <Field id={`cta-${asset.id}`} label="Call to action">
        <input
          id={`cta-${asset.id}`}
          className={inputClass}
          value={cta}
          onChange={(e) =>
            onChange({ ...asset, content: { ...asset.content, cta: e.target.value } })
          }
        />
      </Field>
    </div>
  );
}
