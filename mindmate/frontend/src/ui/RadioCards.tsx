import type { ReactNode } from "react";
import { Check } from "./icons";
import { cx } from "./cx";

export interface RadioCardsProps<V extends string | number> {
  name: string;
  legend: string;
  description?: string;
  options: Array<{ value: V; label: string; visual?: ReactNode }>;
  value: V | null;
  onChange(value: V): void;
  layout?: "row" | "stack";
}

export function RadioCards<V extends string | number>({ name, legend, description, options, value, onChange, layout = "stack" }: RadioCardsProps<V>) {
  return (
    <fieldset>
      <legend className="text-base font-medium text-ink">{legend}</legend>
      {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
      <div className={cx("mt-2 flex gap-2", layout === "stack" ? "flex-col" : "flex-row flex-wrap")}>
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <label
              key={String(opt.value)}
              className={cx(
                "relative flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-raised px-3 py-2 text-base text-ink",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                selected ? "border-2 border-primary" : "border border-line-strong",
              )}
            >
              <input
                type="radio"
                name={name}
                value={String(opt.value)}
                checked={selected}
                onChange={() => onChange(opt.value)}
                className="sr-only"
              />
              {opt.visual}
              <span>{opt.label}</span>
              {selected ? <Check className="ml-auto size-5" aria-hidden={true} /> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
