import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useRejectInsight } from "../api/hooks";
import { QuestionMark } from "../brand/QuestionMark";
import { useMotionPresets } from "../motion/presets";
import { Button } from "../ui/Button";
import { Disclosure } from "../ui/Disclosure";
import { Notice } from "../ui/Notice";
import type { CardData } from "./toCardData";

/**
 * Insight card, shared by Patterns and chat.
 *
 * API: `<InsightCard data={toCardData(insight)} policyVersion? asHeading? blocked? />`
 * - The card owns its correction: "That's not right" calls `useRejectInsight().mutate(key)`.
 *   The card is replaced by a confirmation at once (optimistic, matching the hook's cache
 *   update) and comes back with an error notice if the request fails.
 * - `policyVersion` (Patterns only) enables the "How was this worked out?" panel; it is
 *   hidden when the card has no scores or the version is "unavailable".
 * - `asHeading` renders the question as an h2 (Patterns) instead of a paragraph (chat).
 * - `blocked` lets a parent disable the button while another card's correction is pending.
 * - Chat only (all optional): `onCorrection(key, status)` reports "pending", then "corrected" or
 *   "failed"; `removed` shows the confirmation because the same key was corrected elsewhere;
 *   `focusOnRemoved={false}` keeps this card from taking focus when it becomes the confirmation.
 * - A parent that lists cards from the query cache must keep a corrected card mounted
 *   (for example by key in local state) so its confirmation stays visible.
 */
export interface InsightCardProps {
  data: CardData;
  policyVersion?: string;
  asHeading?: boolean;
  blocked?: boolean;
  onCorrection?: (key: string, status: "pending" | "corrected" | "failed") => void;
  removed?: boolean;
  focusOnRemoved?: boolean;
}

function dateFormatter(language: string): Intl.DateTimeFormat {
  // Both supported languages use the day-first Latin format of the design ("28 Dec").
  // "roman_ur" is not a valid BCP 47 tag, so it cannot be passed to Intl directly.
  const tag = language === "en" || language === "roman_ur" ? "en-GB" : language;
  try {
    return new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "UTC" });
  } catch {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  }
}

export function InsightCard({
  data,
  policyVersion,
  asHeading = false,
  blocked = false,
  onCorrection,
  removed: removedByParent = false,
  focusOnRemoved = true,
}: InsightCardProps) {
  const { t, i18n } = useTranslation();
  const { cardUnfold, cardFold } = useMotionPresets();
  const reject = useRejectInsight();
  const questionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const [removedLocal, setRemoved] = useState(false);
  const [failed, setFailed] = useState(false);
  const removed = removedLocal || removedByParent;
  const wasRemoved = useRef(removed);

  // Focus only on the change to "removed", never on mount.
  useEffect(() => {
    if (removed && !wasRemoved.current && focusOnRemoved) confirmRef.current?.focus();
    wasRemoved.current = removed;
  }, [removed, focusOnRemoved]);

  useEffect(() => {
    if (failed) rootRef.current?.querySelector<HTMLButtonElement>("button[data-insight-reject]")?.focus();
  }, [failed]);

  const disabled = blocked || reject.isPending;

  function onReject() {
    if (disabled) return;
    setFailed(false);
    setRemoved(true);
    onCorrection?.(data.key, "pending");
    // mutateAsync settles even if this card unmounts meanwhile, so the session never stays "pending".
    reject.mutateAsync(data.key).then(
      () => onCorrection?.(data.key, "corrected"),
      () => {
        setRemoved(false);
        setFailed(true);
        onCorrection?.(data.key, "failed");
      },
    );
  }

  const fmt = dateFormatter(i18n.language);
  const showHow = Boolean(data.scores) && Boolean(policyVersion) && policyVersion !== "unavailable";
  const Question = asHeading ? "h2" : "p";

  return (
    <div ref={rootRef}>
      <div aria-live="polite">
        {removed ? (
          <p
            ref={confirmRef}
            tabIndex={-1}
            className="rounded-xl bg-sunken p-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("insight.removed")}
          </p>
        ) : null}
      </div>
      <AnimatePresence initial={true}>
        {removed ? null : (
          <m.article
            key="card"
            aria-labelledby={questionId}
            className="overflow-hidden rounded-2xl border border-line bg-raised text-ink shadow-[var(--shadow-card)]"
            variants={cardUnfold}
            initial="hidden"
            animate="visible"
            exit={cardFold.hidden}
          >
            <div className="flex items-center gap-2 bg-saffron-tint px-4 py-2 text-sm font-medium text-saffron-ink">
              <QuestionMark className="size-5 shrink-0" />
              <span>{t("insight.label")}</span>
            </div>
            <div className="space-y-4 p-4 md:p-5">
              <div className="space-y-1">
                <Question id={questionId} className="font-serif text-[19px] leading-snug text-ink">
                  {data.question}
                </Question>
                <p className="text-sm text-ink-muted">
                  {data.days !== undefined
                    ? t("insight.basisDays", { count: data.days })
                    : t("insight.basisEarlier")}
                </p>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-ink-muted">{t("insight.yourWords")}</p>
                <ul className="space-y-2">
                  {data.evidence.map((e, i) => (
                    <li key={`${e.day ?? "x"}-${i}`}>
                      <blockquote className="border-l-2 border-clay-soft pl-3 text-base text-ink">
                        {e.day ? (
                          <time dateTime={e.day} className="mr-2 text-sm text-ink-muted">
                            {fmt.format(new Date(`${e.day}T00:00:00Z`))}
                          </time>
                        ) : null}
                        <span>{e.snippet}</span>
                      </blockquote>
                    </li>
                  ))}
                </ul>
              </div>

              {showHow && data.scores ? (
                <Disclosure summary={t("insight.how.toggle")}>
                  <div className="space-y-2 text-base text-ink-muted">
                    <p>{t("insight.how.compare")}</p>
                    <p>{t("insight.how.spread")}</p>
                    <p>
                      {t("insight.how.scores", {
                        primary: data.scores.primary.toFixed(2),
                        jeffreys: data.scores.jeffreys.toFixed(2),
                      })}
                    </p>
                    <p>{t("insight.how.bar")}</p>
                    <p>{t("insight.rules.noCause")}</p>
                    <p>{t("insight.how.policy", { version: policyVersion })}</p>
                  </div>
                </Disclosure>
              ) : null}

              {failed ? <Notice tone="error">{t("insight.failed")}</Notice> : null}

              <Button
                variant="secondary"
                data-insight-reject=""
                aria-describedby={questionId}
                aria-disabled={disabled || undefined}
                onClick={onReject}
              >
                {t("insight.notRight")}
              </Button>
            </div>
          </m.article>
        )}
      </AnimatePresence>
    </div>
  );
}
