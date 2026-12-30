import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLogMood } from "../api/hooks";

const SCORES = [1, 2, 3, 4, 5];
const NOTE_MAX = 500;
const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

export function MoodScreen() {
  const { t } = useTranslation();
  const log = useLogMood();
  const [note, setNote] = useState("");

  const submit = (mood: number) => {
    const trimmed = note.trim();
    log.mutate(trimmed ? { mood, note: trimmed } : { mood }, {
      onSuccess: () => setNote(""),
    });
  };

  return (
    <section className="mx-auto max-w-md text-center">
      <h1 className="mb-4 text-xl font-semibold text-ink">{t("mood.title")}</h1>
      <p className="mb-4 text-ink-muted">{t("mood.prompt")}</p>
      <div role="group" aria-label={t("mood.prompt")} className="flex justify-center gap-2">
        {SCORES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={log.isPending}
            className={`h-12 w-12 rounded-full bg-primary-soft text-ink ${FOCUS}`}
            onClick={() => submit(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-4 text-left">
        <label htmlFor="mood-note" className="mb-1 block text-sm text-ink-muted">
          {t("mood.noteLabel")}
        </label>
        <textarea
          id="mood-note"
          value={note}
          maxLength={NOTE_MAX}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
          className={`w-full rounded-md border border-sand bg-surface p-2 text-ink ${FOCUS}`}
        />
      </div>
      {log.isSuccess && (
        <p role="status" className="mt-4 text-primary">
          {t("mood.logged")}
        </p>
      )}
      {log.isError && (
        <p role="alert" className="mt-4 text-accent">
          {t("mood.error")}
        </p>
      )}
    </section>
  );
}
