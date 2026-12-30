import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

import { MoodShape, type MoodLevel } from "../brand/MoodShape";
import { RadioCards } from "../ui/RadioCards";

export type MoodValue = MoodLevel;

export const MOOD_LEVELS: MoodLevel[] = [1, 2, 3, 4, 5];

export function MoodScale({
  value,
  onChange,
  disabled = false,
}: {
  value: MoodValue | null;
  onChange(v: MoodValue): void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  const options = MOOD_LEVELS.map((level) => ({
    value: level,
    label: t(`mood.scale.${level}`),
    visual: (
      <>
        <MoodShape level={level} className="size-6 shrink-0" />
        <span aria-hidden={true} className="tabular text-sm text-ink-muted">
          {level}
        </span>
      </>
    ),
  }));

  // Native radios already move with the arrow keys; this keeps the move
  // explicit so the selection and focus stay in step in every browser.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const delta =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (delta === 0) return;
    e.preventDefault();
    // With nothing chosen yet, start from the radio that has focus (Tab lands on the first).
    const focused = Number((e.target as HTMLInputElement).value);
    const current = value ?? (focused >= 1 && focused <= 5 ? focused : delta === 1 ? 0 : 6);
    const next = Math.min(5, Math.max(1, current + delta)) as MoodValue;
    onChange(next);
    ref.current?.querySelector<HTMLInputElement>(`input[value="${next}"]`)?.focus();
  };

  return (
    <div ref={ref} onKeyDown={onKeyDown} aria-disabled={disabled || undefined} className={disabled ? "pointer-events-none opacity-60" : undefined}>
      <RadioCards
        name="mood-scale"
        legend={t("checkin.prompt")}
        description={t("checkin.scaleHint")}
        options={options}
        value={value}
        onChange={onChange}
        layout="row"
      />
    </div>
  );
}
