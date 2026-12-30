import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base: IconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const CheckIcon = (p: IconProps) => (
  <svg {...base} {...p}><path d="M3.2 8.5 6.4 11.6 12.8 4.4" /></svg>
);

export const CircleIcon = (p: IconProps) => (
  <svg {...base} {...p}><circle cx="8" cy="8" r="5.25" /></svg>
);

export const LockIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
  </svg>
);

export const CloseIcon = (p: IconProps) => (
  <svg {...base} {...p}><path d="M4 4l8 8M12 4l-8 8" /></svg>
);

export const HistoryIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M3 8a5 5 0 1 0 1.5-3.6L3 5.8" />
    <path d="M3 3.2v2.6h2.6M8 5.2V8l2 1.2" />
  </svg>
);

export const ChatIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M3 4.2A1.2 1.2 0 0 1 4.2 3h7.6A1.2 1.2 0 0 1 13 4.2v5.6a1.2 1.2 0 0 1-1.2 1.2H6.5L3.5 13v-2H4.2A1.2 1.2 0 0 1 3 9.8V4.2Z" />
  </svg>
);
