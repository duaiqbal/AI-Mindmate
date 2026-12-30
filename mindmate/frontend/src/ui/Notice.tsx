import type { ReactNode } from "react";
import { Check, Info, WifiOff, X, type LucideIcon } from "./icons";
import { cx } from "./cx";

export type NoticeTone = "info" | "success" | "error" | "quiet";

export interface NoticeProps {
  tone: NoticeTone;
  role?: "status" | "alert" | "note";
  children: ReactNode;
  action?: ReactNode;
}

const TONE: Record<NoticeTone, { icon: LucideIcon; box: string; role: "status" | "alert" | "note" }> = {
  info: { icon: Info, box: "bg-sunken text-ink border-line", role: "status" },
  success: { icon: Check, box: "bg-sage-tint text-ink border-sage", role: "status" },
  error: { icon: X, box: "bg-clay-tint text-ink border-clay", role: "alert" },
  quiet: { icon: WifiOff, box: "bg-transparent text-ink-muted border-line", role: "status" },
};

export function Notice({ tone, role, children, action }: NoticeProps) {
  const { icon: Icon, box, role: defaultRole } = TONE[tone];
  return (
    <div role={role ?? defaultRole} className={cx("flex items-start gap-3 rounded-xl border p-3 text-base", box)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden={true} />
      <div className="min-w-0 flex-1">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
