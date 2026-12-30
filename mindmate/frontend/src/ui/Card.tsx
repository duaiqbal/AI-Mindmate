import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type CardProps = {
  as?: "section" | "article" | "div";
  tone?: "raised" | "crisis";
  children: ReactNode;
} & HTMLAttributes<HTMLElement>;

export function Card({ as: Tag = "div", tone = "raised", className, children, ...rest }: CardProps) {
  return (
    <Tag
      {...rest}
      className={cx(
        "rounded-2xl border p-4 md:p-5",
        tone === "crisis" ? "border-crisis-edge bg-crisis text-on-crisis" : "border-line bg-raised text-ink shadow-[var(--shadow-card)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
