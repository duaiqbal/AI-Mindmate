import { useEffect, useRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "./cx";

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  multiline?: boolean;
  maxLength?: number;
  /** Show "n of max characters" once value length reaches this. */
  counterFrom?: number;
  value: string;
  onChange(value: string): void;
  inputProps?: InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>;
}

export function Field({ id, label, hint, error, multiline, maxLength, counterFrom, value, onChange, inputProps }: FieldProps) {
  const { t } = useTranslation();
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const hintId = `${id}-hint`;
  const counterId = `${id}-counter`;
  const errorId = `${id}-error`;
  const showCounter = maxLength !== undefined && value.length >= (counterFrom ?? 0);
  const describedBy = [hint && hintId, showCounter && counterId, error && errorId].filter(Boolean).join(" ") || undefined;

  useEffect(() => {
    const el = areaRef.current;
    if (multiline && el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value, multiline]);

  const common = {
    id,
    value,
    maxLength,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    className: cx(
      "mt-1 block w-full rounded-xl border bg-raised px-3 py-2 text-base text-ink min-h-[44px]",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      error ? "border-clay" : "border-line-strong",
    ),
  };

  return (
    <div>
      <label htmlFor={id} className="block text-base font-medium text-ink">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {multiline ? (
        <textarea {...inputProps} {...common} ref={areaRef} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...inputProps} {...common} onChange={(e) => onChange(e.target.value)} />
      )}
      {showCounter ? (
        <p id={counterId} className="mt-1 text-sm text-ink-muted">
          {t("field.counter", { count: value.length, max: maxLength })}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm text-clay">
          {error}
        </p>
      ) : null}
    </div>
  );
}
