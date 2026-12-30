import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "neutral" | "ghost";

const styles: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent border border-accent hover:bg-accent-hover disabled:opacity-45",
  neutral:
    "bg-surface text-ink border border-control hover:bg-hover disabled:opacity-45",
  ghost:
    "bg-transparent text-ink-secondary border border-transparent hover:bg-hover hover:text-ink disabled:opacity-45",
};

export function Button({
  variant = "neutral",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
