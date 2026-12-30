import type { ReactNode } from "react";

export function VisuallyHidden({ children, as: Tag = "span" }: { children: ReactNode; as?: "span" | "h1" }) {
  return <Tag className="sr-only">{children}</Tag>;
}
