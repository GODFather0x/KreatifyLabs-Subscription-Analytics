import type { SVGProps } from "react";

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

type IconProps = SVGProps<SVGSVGElement>;

export const ChevronLeft = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 4.5 6.5 10l5.5 5.5" />
  </svg>
);

export const ChevronRight = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M8 4.5 13.5 10 8 15.5" />
  </svg>
);

export const Download = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M10 3.5v9m0 0 3.5-3.5M10 12.5 6.5 9M4 16h12" />
  </svg>
);

export const Sun = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="10" cy="10" r="3.25" />
    <path d="M10 2.5v1.75M10 15.75v1.75M2.5 10h1.75M15.75 10h1.75M4.7 4.7l1.24 1.24M14.06 14.06l1.24 1.24M4.7 15.3l1.24-1.24M14.06 5.94l1.24-1.24" />
  </svg>
);

export const Moon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M16.5 11.6A6.75 6.75 0 0 1 8.4 3.5a6.75 6.75 0 1 0 8.1 8.1Z" />
  </svg>
);

/** Brand mark: a ledger line stepping upward. */
export const Mark = (props: IconProps) => (
  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" {...props}>
    <rect width="28" height="28" rx="7" fill="var(--accent)" />
    <path
      d="M7 19.5h4.5v-5H16v-5h5"
      fill="none"
      stroke="var(--accent-contrast)"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
