import { useEffect, useMemo, useRef, useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";

import { useOpener } from "../api/hooks";
import type { UiLanguage } from "../api/types";
import { MindMateMark } from "../brand/MindMateMark";
import { InsightCard } from "../insights/InsightCard";
import { toCardData, type CardData } from "../insights/toCardData";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { AssistantMessage } from "./AssistantMessage";
import { Composer } from "./Composer";
import { MessageBubble } from "./MessageBubble";
import { CrisisReply } from "./CrisisReply";
import { useChatSession, type Turn } from "./session";
import { Thinking } from "./Thinking";
import { useOnline } from "./useOnline";
import { WhyThisReply } from "./WhyThisReply";

/** Wait after a 429 when the server sends no Retry-After. */
const DEFAULT_WAIT_SECONDS = 10;

/** Cards of one reply. Never for a crisis reply, even if the response carries insights. */
function cardsOf(turn: Turn): CardData[] {
  const reply = turn.reply;
  if (!reply || reply.is_crisis) return [];
  const cards: CardData[] = [];
  for (const insight of reply.insights ?? []) {
    const card = toCardData(insight);
    if (card) cards.push(card);
  }
  return cards;
}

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
  const { turns, draft, setDraft, sending, failed, frozenOpener, corrections, setCorrection } = session;
  const online = useOnline();
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const started = turns.length > 0;
  const opener = useOpener(language, !started);
  const openerText = started ? frozenOpener : (opener.data?.opener ?? null);
  const showEmptyState = !started && (opener.isError || (opener.isSuccess && !openerText));

  // After a 429, Send stays off until Retry-After passes (a short fixed time without it).
  const [waiting, setWaiting] = useState(false);
  const [released, setReleased] = useState(false);
  useEffect(() => {
    setReleased(false);
    if (!failed?.rateLimited) {
      setWaiting(false);
      return;
    }
    const seconds = failed.retryAfter && failed.retryAfter > 0 ? failed.retryAfter : DEFAULT_WAIT_SECONDS;
    setWaiting(true);
    const id = setTimeout(() => {
      setWaiting(false);
      setReleased(true);
    }, seconds * 1000);
    return () => clearTimeout(id);
  }, [failed]);
  const sendBlocked = !online || waiting;

  const onSend = () => {
    if (!sendBlocked) session.sendMessage(draft, openerText);
  };
  const onRetry = () => {
    if (!sendBlocked) session.retry(openerText);
  };

  // The first card of each key in the log takes focus when that key is corrected.
  const firstOfKey = useMemo(() => {
    const seen = new Set<string>();
    const firsts = new Set<string>();
    for (const turn of turns) {
      for (const card of cardsOf(turn)) {
        if (!seen.has(card.key)) {
          seen.add(card.key);
          firsts.add(`${turn.id}:${card.key}`);
        }
      }
    }
    return firsts;
  }, [turns]);
  const anyPending = Object.values(corrections).includes("pending");

  const insightCards = (turn: Turn) => {
    const cards = cardsOf(turn);
    if (cards.length === 0) return null;
    return (
      <div className="mt-3 space-y-3">
        {cards.map((card) => (
          <m.div
            key={card.key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0 : 0.3, duration: 0.01 }}
          >
            <InsightCard
              data={card}
              blocked={anyPending}
              removed={corrections[card.key] === "pending" || corrections[card.key] === "corrected"}
              focusOnRemoved={firstOfKey.has(`${turn.id}:${card.key}`)}
              onCorrection={(key, status) => setCorrection(key, status)}
            />
          </m.div>
        ))}
      </div>
    );
  };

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
      <h1 className="sr-only">{t("chat.title")}</h1>
      <p className="mb-3 text-sm text-ink-muted">{t("chat.disclaimer")}</p>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pb-3">
        <ul role="log" aria-live="polite" aria-label={t("chat.log")} className="space-y-5">
          {showEmptyState && (
            <li className="flex flex-col items-center gap-2 px-2 py-6 text-center text-ink-muted">
              <MindMateMark width={32} height={32} className="text-primary" aria-hidden="true" />
              <span className="font-serif text-lg text-ink">{t("chat.emptyTitle")}</span>
              <span>{t("chat.empty")}</span>
            </li>
          )}
          {openerText && <AssistantMessage>{openerText}</AssistantMessage>}
          {turns.map((turn) =>
            turn.role === "user" ? (
              <MessageBubble key={turn.id} at={turn.at}>
                {turn.text}
              </MessageBubble>
            ) : turn.reply?.is_crisis ? (
              <CrisisReply key={turn.id} reply={turn.reply} />
            ) : (
              <AssistantMessage
                key={turn.id}
                at={turn.at}
                footer={
                  turn.reply ? (
                    <>
                      <WhyThisReply reply={turn.reply} />
                      {insightCards(turn)}
                    </>
                  ) : null
                }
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
            <Button variant="secondary" className="mt-2" onClick={onRetry} disabled={sendBlocked}>
              {t("chat.retry")}
            </Button>
          </div>
        )}
        <div aria-live="polite" className="sr-only">
          {released ? t("chat.canSendAgain") : ""}
        </div>
      </div>

      {!online && (
        <div className="mb-2">
          <Notice tone="quiet">{t("chat.offline")}</Notice>
        </div>
      )}

      <Composer
        value={draft}
        onChange={setDraft}
        onSend={onSend}
        sending={sending}
        sendBlocked={sendBlocked}
        inputRef={inputRef}
      />
    </section>
  );
}
