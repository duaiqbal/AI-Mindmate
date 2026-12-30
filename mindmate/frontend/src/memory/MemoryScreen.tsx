import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAddMemory, useDeleteMemory, useMemory, useUpdateMemory } from "../api/hooks";
import type { MemoryItem } from "../api/types";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Field } from "../ui/Field";
import { Notice } from "../ui/Notice";

const MAX = 2000;
const COUNTER_FROM = 1800;

function formatDate(iso: string, language: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Both supported languages use the day-first Latin format ("28 Dec"). "roman_ur" is not a BCP 47 tag.
  const tag = language === "en" || language === "roman_ur" ? "en-GB" : language;
  try {
    return new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  } catch {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  }
}

interface RowProps {
  item: MemoryItem;
  onDelete(id: string): void;
  deleting: boolean;
  deleteFailed: boolean;
  resetDelete(): void;
}

function MemoryRow({ item, onDelete, deleting, deleteFailed, resetDelete }: RowProps) {
  const { t, i18n } = useTranslation();
  const update = useUpdateMemory();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [draft, setDraft] = useState(item.content);
  const rowRef = useRef<HTMLLIElement>(null);
  const returnFocus = useRef(false);
  const fieldId = `memory-edit-${item.id}`;

  // Return focus to Edit only after leaving the edit form, never on mount.
  useEffect(() => {
    if (mode === "view" && returnFocus.current) {
      returnFocus.current = false;
      rowRef.current?.querySelector<HTMLButtonElement>("button[data-memory-edit]")?.focus();
    }
  }, [mode]);

  const leaveEdit = () => {
    returnFocus.current = true;
    setMode("view");
  };
  const cancelEdit = () => {
    setDraft(item.content);
    update.reset();
    leaveEdit();
  };
  const save = () => {
    const content = draft.trim();
    if (!content || update.isPending) return;
    update.mutate({ id: item.id, content }, { onSuccess: leaveEdit });
  };

  const added = formatDate(item.created_at, i18n.language);

  if (mode === "edit") {
    return (
      <li ref={rowRef}>
        <Card as="div" className="space-y-3">
          <Field
            id={fieldId}
            label={t("memory.editLabel")}
            multiline
            maxLength={MAX}
            counterFrom={COUNTER_FROM}
            value={draft}
            onChange={setDraft}
            inputProps={{
              autoFocus: true,
              onKeyDown: (e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  cancelEdit();
                }
              },
            }}
          />
          {update.isError ? <Notice tone="error">{t("memory.error")}</Notice> : null}
          <div className="flex flex-wrap gap-2">
            <Button disabled={update.isPending || !draft.trim()} onClick={save}>
              {update.isPending ? t("memory.saving") : t("memory.save")}
            </Button>
            <Button variant="secondary" onClick={cancelEdit}>
              {t("memory.cancel")}
            </Button>
          </div>
        </Card>
      </li>
    );
  }

  return (
    <li ref={rowRef}>
      <Card as="div" className="space-y-3">
        <div>
          <p className="whitespace-pre-wrap break-words text-base text-ink">{item.content}</p>
          {added ? <p className="mt-1 text-sm text-ink-muted">{t("memory.addedOn", { date: added })}</p> : null}
        </div>
        {mode === "view" ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              data-memory-edit={item.id}
              onClick={() => {
                setDraft(item.content);
                setMode("edit");
              }}
            >
              {t("memory.edit")}
            </Button>
            <Button
              variant="danger-quiet"
              onClick={() => {
                resetDelete();
                setMode("confirm");
              }}
            >
              {t("memory.delete")}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-base text-ink">{t("memory.confirmDelete")}</p>
            {deleteFailed ? <Notice tone="error">{t("memory.error")}</Notice> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="danger-quiet" disabled={deleting} onClick={() => onDelete(item.id)}>
                {deleting ? t("memory.deleting") : t("memory.confirmDeleteYes")}
              </Button>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => {
                  resetDelete();
                  returnFocus.current = true;
                  setMode("view");
                }}
              >
                {t("memory.cancel")}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </li>
  );
}

export function MemoryScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useMemory();
  const add = useAddMemory();
  const del = useDeleteMemory();
  const [content, setContent] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const items = data?.items ?? [];

  const onAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text || add.isPending) return;
    add.mutate(text, {
      onSuccess: () => {
        setContent("");
        setAnnouncement(t("memory.added"));
      },
    });
  };

  const onDelete = (id: string) => {
    const index = items.findIndex((m) => m.id === id);
    const neighbour = items[index + 1] ?? items[index - 1];
    del.mutate(id, {
      onSuccess: () => {
        setAnnouncement(t("memory.deleted"));
        const target = neighbour
          ? Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button[data-memory-edit]") ?? []).find(
              (b) => b.dataset.memoryEdit === neighbour.id,
            )
          : undefined;
        if (target) target.focus();
        else {
          const h = headingRef.current;
          if (h) {
            h.tabIndex = -1;
            h.focus();
          }
        }
      },
    });
  };

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 ref={headingRef} className="text-2xl font-semibold text-ink">
        {t("memory.title")}
      </h1>
      <p className="text-base text-ink-muted">{t("memory.intro")}</p>
      <p className="text-base text-ink-muted">{t("memory.introControl")}</p>

      <form onSubmit={onAdd} className="space-y-3">
        <Field
          id="memory-new"
          label={t("memory.addLabel")}
          multiline
          maxLength={MAX}
          counterFrom={COUNTER_FROM}
          value={content}
          onChange={setContent}
        />
        {add.isError ? <Notice tone="error">{t("memory.error")}</Notice> : null}
        <Button type="submit" disabled={add.isPending || !content.trim()}>
          {add.isPending ? t("memory.adding") : t("memory.add")}
        </Button>
      </form>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {isLoading ? (
        <p role="status" className="text-base text-ink-muted">
          {t("memory.loading")}
        </p>
      ) : isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              {t("chat.retry")}
            </Button>
          }
        >
          {t("memory.loadError")}
        </Notice>
      ) : items.length === 0 ? (
        <Card as="div">
          <p className="text-base font-medium text-ink">{t("memory.empty")}</p>
          <p className="mt-1 text-base text-ink-muted">{t("memory.emptyBody")}</p>
        </Card>
      ) : (
        <ul ref={listRef} className="space-y-3">
          {items.map((m) => (
            <MemoryRow
              key={m.id}
              item={m}
              onDelete={onDelete}
              deleting={del.isPending && del.variables === m.id}
              deleteFailed={del.isError && del.variables === m.id}
              resetDelete={() => del.reset()}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
