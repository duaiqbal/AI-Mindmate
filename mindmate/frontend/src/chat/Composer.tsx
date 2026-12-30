import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "../ui/Button";
import { MAX_CHARS } from "./session";

export { MAX_CHARS };
export const COUNTER_FROM = 3500;

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  /** True while a message is sending: the box is read-only (it keeps focus) and Send is off. */
  sending: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** Send is off (offline, or waiting after a rate limit) while typing stays possible. */
  sendBlocked?: boolean;
}

function coarsePointer(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

export function Composer({ value, onChange, onSend, sending, inputRef, sendBlocked = false }: Props) {
  const { t } = useTranslation();

  // Auto-grow; the CSS max-height (9rem) caps it and then it scrolls.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, inputRef]);

  const canSend = !sending && !sendBlocked && value.trim().length > 0;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    // Never send during an IME composition (keyCode 229 covers browsers that clear isComposing early).
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    // Soft keyboards have no Shift+Enter: on coarse pointers Enter adds a newline.
    if (coarsePointer()) return;
    e.preventDefault();
    if (canSend) onSend();
  };

  const showCounter = value.length >= COUNTER_FROM;

  return (
    <form
      className="border-t border-line pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
    >
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor="chat-input">
          {t("chat.inputLabel")}
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={1}
          readOnly={sending}
          className="max-h-36 min-h-11 flex-1 resize-none rounded-xl border border-line-strong bg-raised px-3 py-2 text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary read-only:opacity-70"
          placeholder={t("chat.placeholder")}
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, MAX_CHARS))}
          onKeyDown={onKeyDown}
          aria-describedby={showCounter ? "chat-counter" : undefined}
        />
        <Button type="submit" disabled={!canSend}>
          {t("chat.send")}
        </Button>
      </div>
      {showCounter && (
        <p id="chat-counter" className="mt-1 text-right text-sm text-ink-muted">
          {t("chat.counter", {
            used: value.length.toLocaleString("en-US"),
            max: MAX_CHARS.toLocaleString("en-US"),
          })}
        </p>
      )}
    </form>
  );
}
