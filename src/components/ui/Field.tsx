import type { ReactNode } from "react";

export function Field({
  id,
  label,
  hint,
  hintDanger = false,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  hintDanger?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {hint && (
          <span
            className={`font-mono text-xs ${hintDanger ? "font-medium text-danger" : "text-ink-muted"}`}
          >
            {hint}
          </span>
        )}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "w-full rounded-[8px] border border-control bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:bg-hover disabled:text-ink-muted";
