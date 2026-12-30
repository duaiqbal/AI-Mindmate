import { useId, useState, type ReactNode } from "react";
import { m } from "framer-motion";
import { useMotionPresets } from "../motion/presets";
import { ChevronDown } from "./icons";
import { cx } from "./cx";

export interface DisclosureProps {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  onOpenChange?(open: boolean): void;
}

export function Disclosure({ summary, children, defaultOpen = false, onOpenChange }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const { disclosureHeight } = useMotionPresets();

  function toggle() {
    const next = !open;
    setOpen(next);
    onOpenChange?.(next);
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg py-2 text-left text-base font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span>{summary}</span>
        <ChevronDown className={cx("size-5 shrink-0 transition-transform", open && "rotate-180")} aria-hidden={true} />
      </button>
      {open ? (
        <m.div
          id={panelId}
          role="region"
          className="overflow-hidden"
          variants={disclosureHeight}
          initial="hidden"
          animate="visible"
        >
          <div className="pb-2">{children}</div>
        </m.div>
      ) : null}
    </div>
  );
}
