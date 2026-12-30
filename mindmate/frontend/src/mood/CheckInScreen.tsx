import { useState } from "react";
import { useTranslation } from "react-i18next";

import { MoodShape, type MoodLevel } from "../brand/MoodShape";
import type { MoodEntry } from "../api/types";
import { useLogMood, useMoodEntriesToday } from "../api/hooks";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Field } from "../ui/Field";
import { Notice } from "../ui/Notice";
import { MoodScale, type MoodValue } from "./MoodScale";

export const NOTE_MAX = 1000;
const NOTE_COUNTER_FROM = 900;

function formatTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function isLevel(n: number): n is MoodLevel {
  return n >= 1 && n <= 5 && Number.isInteger(n);
}

function TodayList({ entries }: { entries: MoodEntry[] }) {
  const { t } = useTranslation();
  const sorted = [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <ul className="mt-3 flex flex-col gap-3">
      {sorted.map((e) => (
        <li key={e.id} className="flex items-start gap-3">
          {isLevel(e.mood) ? <MoodShape level={e.mood} className="mt-0.5 size-6 shrink-0 text-primary" /> : null}
          <div className="min-w-0 flex-1">
            <p className="text-base text-ink">
              <time dateTime={e.created_at} className="tabular text-ink-muted">
                {formatTime(e.created_at)}
              </time>
              {isLevel(e.mood) ? <span className="ml-2">{t(`mood.scale.${e.mood}`)}</span> : null}
            </p>
            {e.note ? (
              <blockquote className="mt-1 border-l-2 border-line-strong pl-3 text-base text-ink [overflow-wrap:anywhere]">
                {e.note}
              </blockquote>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CheckInScreen() {
  const { t } = useTranslation();
  const log = useLogMood();
  const today = useMoodEntriesToday();
  const [mood, setMood] = useState<MoodValue | null>(null);
  const [note, setNote] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const save = () => {
    if (mood === null) return;
    const trimmed = note.trim();
    log.mutate(trimmed ? { mood, note: trimmed } : { mood }, {
      onSuccess: () => {
        setSavedAt(formatTime(new Date()));
        setMood(null);
        setNote("");
      },
    });
  };

  const choose = (v: MoodValue) => {
    setSavedAt(null);
    setMood(v);
  };

  const entries = today.data?.items ?? [];

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-ink">{t("checkin.title")}</h1>
        <p className="mt-1 text-base text-ink-muted">{t("checkin.intro")}</p>
      </div>

      <Card as="div">
        <div className="flex flex-col gap-4">
          <MoodScale value={mood} onChange={choose} disabled={log.isPending} />
          <Field
            id="checkin-note"
            label={t("checkin.noteLabel")}
            multiline
            maxLength={NOTE_MAX}
            counterFrom={NOTE_COUNTER_FROM}
            value={note}
            onChange={(v) => {
              setSavedAt(null);
              setNote(v);
            }}
            inputProps={{ disabled: log.isPending }}
          />
          {mood === null ? <p className="text-sm text-ink-muted">{t("checkin.chooseFirst")}</p> : null}
          {log.isError ? <Notice tone="error">{t("checkin.error")}</Notice> : null}
          <div>
            <Button onClick={save} disabled={mood === null || log.isPending}>
              {log.isPending ? t("checkin.saving") : t("checkin.save")}
            </Button>
          </div>
          <div role="status">
            {savedAt ? <Notice tone="success" role="note">{t("checkin.saved", { time: savedAt })}</Notice> : null}
          </div>
        </div>
      </Card>

      <section aria-labelledby="checkin-today">
        <h2 id="checkin-today" className="text-lg font-medium text-ink">
          {t("checkin.todayTitle")}
        </h2>
        {today.isPending ? (
          <p role="status" className="mt-2 text-base text-ink-muted">
            {t("checkin.todayLoading")}
          </p>
        ) : today.isError ? (
          <div className="mt-2">
            <Notice tone="error">{t("checkin.todayError")}</Notice>
          </div>
        ) : entries.length === 0 ? (
          <p className="mt-2 text-base text-ink-muted">{t("checkin.todayEmpty")}</p>
        ) : (
          <TodayList entries={entries} />
        )}
      </section>
    </section>
  );
}
