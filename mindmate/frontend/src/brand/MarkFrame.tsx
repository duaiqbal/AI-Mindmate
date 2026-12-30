import type { SVGProps } from "react";

export interface MarkProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  label?: string;
}

/** Shared 24x24 frame: 2px round stroke, currentColor, aria-hidden unless labelled. */
export function MarkFrame({ label, children, ...rest }: MarkProps & { children: React.ReactNode }) {
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
      {...a11y}
    >
      {children}
    </svg>
  );
}
