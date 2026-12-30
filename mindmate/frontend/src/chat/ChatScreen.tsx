import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { useOpener } from "../api/hooks";
import type { UiLanguage } from "../api/types";
import { AssistantMessage } from "./AssistantMessage";
import { Composer } from "./Composer";
import { MessageBubble } from "./MessageBubble";
import { useChatSession } from "./session";
import { Thinking } from "./Thinking";
import { WhyThisReply } from "./WhyThisReply";

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function ChatScreen() {
  const { t, i18n } = useTranslation();
  const language: UiLanguage = i18n.language === "roman_ur" ? "roman_ur" : "en";

  // Turns, draft, conversation id and sending live in the session, so they survive route changes.
  const session = useChatSession();
  const { turns, draft, setDraft, sending, failed, frozenOpener } = session;
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const started = turns.length > 0;
  const opener = useOpener(language, !started);
  const openerText = started ? frozenOpener : (opener.data?.opener ?? null);
  const showEmptyState = !started && (opener.isError || (opener.isSuccess && !openerText));

  const onSend = () => session.sendMessage(draft, openerText);
  const onRetry = () => session.retry(openerText);

  // Follow the newest message.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!prefersReducedMotion() && typeof el.scrollTo === "function") {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, openerText, sending, failed]);

  // Return focus to the composer once a reply (or error) arrives.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !sending) inputRef.current?.focus();
    wasPending.current = sending;
  }, [sending]);

  return (
    <section className="mx-auto flex h-[calc(100dvh-9rem)] min-h-96 max-w-[68ch] flex-col">
      <h1 className="text-xl font-semibold text-ink">{t("chat.title")}</h1>
      <p className="mb-3 text-sm text-ink-muted">{t("chat.disclaimer")}</p>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pb-3">
        <ul role="log" aria-live="polite" aria-label={t("chat.log")} className="space-y-5">
          {showEmptyState && (
            <li className="px-2 py-6 text-center text-ink-muted">{t("chat.empty")}</li>
          )}
          {openerText && <AssistantMessage>{openerText}</AssistantMessage>}
          {turns.map((turn) =>
            turn.role === "user" ? (
              <MessageBubble key={turn.id} at={turn.at}>
                {turn.text}
              </MessageBubble>
            ) : (
              <AssistantMessage
                key={turn.id}
                at={turn.at}
                footer={turn.reply ? <WhyThisReply reply={turn.reply} /> : null}
              >
                {turn.text}
              </AssistantMessage>
            ),
          )}
        </ul>
        {sending && <Thinking />}
        {failed && !sending && (
          <div
            role="alert"
            className="mt-3 max-w-[85%] rounded-2xl rounded-bl-sm border border-clay bg-clay-tint px-4 py-2 text-clay"
          >
            <p>
              <span aria-hidden="true" className="font-bold">
                ! 
              </span>
              {failed.rateLimited
                ? failed.retryAfter
                  ? t("chat.rateLimitedWait", { seconds: failed.retryAfter })
                  : t("chat.rateLimited")
                : t("chat.error")}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded-lg border border-clay px-3 py-1 text-sm font-medium text-clay focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("chat.retry")}
            </button>
          </div>
        )}
      </div>

      <Composer
        value={draft}
        onChange={setDraft}
        onSend={onSend}
        sending={sending}
        inputRef={inputRef}
      />
    </section>
  );
}
