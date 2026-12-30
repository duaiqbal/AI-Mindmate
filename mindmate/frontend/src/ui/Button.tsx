import type { ButtonHTMLAttributes, ComponentType } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger-quiet";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-strong",
  secondary: "border border-line-strong bg-raised text-ink hover:bg-sunken",
  quiet: "bg-transparent text-ink hover:bg-sunken",
  "danger-quiet": "border border-clay bg-transparent text-clay hover:bg-clay-tint",
};

export function Button({ variant = "primary", icon: Icon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cx(
        "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-base font-medium",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT[variant],
        className,
      )}
    >
      {Icon ? <Icon className="size-5" aria-hidden={true} /> : null}
      {children}
    </button>
  );
}
