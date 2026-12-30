import { CHANNEL_LIMITS } from "@/lib/validators/compliance";
import type { AssetDTO, AuditLogDTO } from "@/lib/api/client";
import { formatTimestamp } from "@/lib/ui/format";

export function ProofLine({
  asset,
  hasClaimFailure,
  hasConsentFailure,
  approvalLog,
}: {
  asset: AssetDTO;
  hasClaimFailure: boolean;
  hasConsentFailure: boolean;
  approvalLog?: AuditLogDTO;
}) {
  const isApproved = asset.status === "APPROVED";

  let ruleA = "A length: n/a";
  let ruleAOver = false;
  if (asset.type === "AD_COPY" && asset.channelOption) {
    const lim = CHANNEL_LIMITS[asset.channelOption.channel];
    const h = asset.content.headline.length;
    const d = asset.content.description.length;
    ruleAOver = h > lim.headline || d > lim.description;
    ruleA = `A length ${h}/${lim.headline}, ${d}/${lim.description}`;
  }

  const ruleB =
    asset.type === "REG_FORM"
      ? "B claims: n/a"
      : hasClaimFailure
        ? "B claims: failed"
        : isApproved
          ? "B claims: passed"
          : "B claims: on approve";

  const hasConsentBox =
    asset.type === "REG_FORM" &&
    asset.content.emailConsent &&
    asset.content.fields.some((f) => f.name === "email_consent" && f.required);

  const ruleC =
    asset.type !== "REG_FORM"
      ? "C consent: n/a"
      : hasConsentFailure
        ? "C consent: failed"
        : isApproved
          ? "C consent: passed"
          : hasConsentBox
            ? "C consent: ready"
            : "C consent: missing";

  return (
    <div className="border-t border-line pt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-ink-muted">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className={ruleAOver ? "text-danger font-medium" : ""}>{ruleA}</span>
        <span className={hasClaimFailure ? "text-danger font-medium" : isApproved && asset.type !== "REG_FORM" ? "text-success" : ""}>
          {ruleB}
        </span>
        <span className={hasConsentFailure ? "text-danger font-medium" : isApproved && asset.type === "REG_FORM" ? "text-success" : ""}>
          {ruleC}
        </span>
      </div>
      {isApproved && approvalLog && (
        <span className="text-success">
          Approved · {approvalLog.role} · {formatTimestamp(approvalLog.timestamp)}
        </span>
      )}
    </div>
  );
}
