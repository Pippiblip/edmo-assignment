import { CheckIcon, CircleIcon, LockIcon } from "./Icons";

type Tone = "draft" | "approved" | "launched" | "danger";

const toneStyles: Record<Tone, string> = {
  draft: "border border-dashed border-control bg-surface text-ink-secondary",
  approved: "border border-success bg-success-bg text-success",
  launched: "border border-line bg-hover text-ink",
  danger: "border border-danger bg-danger-bg text-danger",
};

export function StatusTag({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[8px] px-2 py-0.5 text-xs font-medium ${toneStyles[tone]}`}
    >
      {tone === "draft" && <CircleIcon className="h-3.5 w-3.5" />}
      {tone === "approved" && <CheckIcon className="h-3.5 w-3.5" />}
      {tone === "launched" && <LockIcon className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}
