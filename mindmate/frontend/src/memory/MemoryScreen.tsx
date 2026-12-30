import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAddMemory, useDeleteMemory, useMemory, useUpdateMemory } from "../api/hooks";
import type { MemoryItem } from "../api/types";

const FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const BTN = `rounded-md border border-sand px-3 py-1 text-ink ${FOCUS}`;

function MemoryRow({ item }: { item: MemoryItem }) {
  const { t } = useTranslation();
  const update = useUpdateMemory();
  const del = useDeleteMemory();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [draft, setDraft] = useState(item.content);
  const inputId = `memory-edit-${item.id}`;

  if (mode === "edit") {
    const save = () => {
      const content = draft.trim();
      if (!content) return;
      update.mutate({ id: item.id, content }, { onSuccess: () => setMode("view") });
    };
    return (
      <li className="rounded-lg bg-surface p-3">
        <label htmlFor={inputId} className="mb-1 block text-sm text-ink-muted">
          {t("memory.editLabel")}
        </label>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={`w-full rounded-md border border-sand bg-surface p-2 text-ink ${FOCUS}`}
        />
        {update.isError && (
          <p role="alert" className="mt-2 text-accent">
            {t("memory.error")}
          </p>
        )}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            className={`rounded-md bg-primary px-3 py-1 text-surface ${FOCUS}`}
            disabled={update.isPending || !draft.trim()}
            onClick={save}
          >
            {t("memory.save")}
          </button>
          <button
            type="button"
            className={BTN}
            onClick={() => {
              setDraft(item.content);
              update.reset();
              setMode("view");
            }}
          >
            {t("memory.cancel")}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="rounded-lg bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-ink">{item.content}</span>
        {mode === "view" && (
          <div className="flex gap-2">
            <button type="button" className={BTN} onClick={() => setMode("edit")}>
              {t("memory.edit")}
            </button>
            <button
              type="button"
              className={`rounded-md bg-accent px-3 py-1 text-surface ${FOCUS}`}
              onClick={() => setMode("confirm")}
            >
              {t("memory.delete")}
            </button>
          </div>
        )}
      </div>
      {mode === "confirm" && (
        <div className="mt-2">
          <p className="text-ink">{t("memory.confirmDelete")}</p>
          {del.isError && (
            <p role="alert" className="mt-1 text-accent">
              {t("memory.error")}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={`rounded-md bg-accent px-3 py-1 text-surface ${FOCUS}`}
              disabled={del.isPending}
              onClick={() => del.mutate(item.id)}
            >
              {t("memory.confirmDeleteYes")}
            </button>
            <button
              type="button"
              className={BTN}
              onClick={() => {
                del.reset();
                setMode("view");
              }}
            >
              {t("memory.cancel")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export function MemoryScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useMemory();
  const add = useAddMemory();
  const [content, setContent] = useState("");
  const items = data?.items ?? [];

  const onAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text || add.isPending) return;
    add.mutate(text, { onSuccess: () => setContent("") });
  };

  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-xl font-semibold text-ink">{t("memory.title")}</h1>

      <form onSubmit={onAdd} className="mb-4">
        <label htmlFor="memory-new" className="mb-1 block text-sm text-ink-muted">
          {t("memory.addLabel")}
        </label>
        <div className="flex gap-2">
          <input
            id="memory-new"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className={`min-w-0 flex-1 rounded-md border border-sand bg-surface p-2 text-ink ${FOCUS}`}
          />
          <button
            type="submit"
            disabled={add.isPending || !content.trim()}
            className={`rounded-md bg-primary px-4 py-2 text-surface ${FOCUS}`}
          >
            {t("memory.add")}
          </button>
        </div>
        {add.isError && (
          <p role="alert" className="mt-2 text-accent">
            {t("memory.error")}
          </p>
        )}
      </form>

      {isLoading ? (
        <p role="status" className="text-ink-muted">
          {t("memory.loading")}
        </p>
      ) : isError ? (
        <div>
          <p role="alert" className="mb-3 text-accent">
            {t("memory.loadError")}
          </p>
          <button
            type="button"
            className={`rounded-md bg-primary px-4 py-2 text-surface ${FOCUS}`}
            onClick={() => void refetch()}
          >
            {t("chat.retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-ink-muted">{t("memory.empty")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((m) => (
            <MemoryRow key={m.id} item={m} />
          ))}
        </ul>
      )}
    </section>
  );
}
