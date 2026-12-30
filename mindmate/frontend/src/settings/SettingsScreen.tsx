import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { ApiError } from "../api/client";
import { CONSENT_KEY, useDeleteAccount, useExportData } from "../api/hooks";
import type { ConsentRecord, ExportBundle } from "../api/types";
import { useAuth } from "../auth/context";
import { useChatSession } from "../chat/session";

const FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

function exportFileName(now = new Date()): string {
  return `mindmate-export-${now.toISOString().slice(0, 10)}.json`;
}

function downloadJson(data: ExportBundle): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function DeleteDialog({
  pending,
  errorKey,
  onCancel,
  onConfirm,
}: {
  pending: boolean;
  errorKey: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // Move focus into the dialog on open.
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!pending) onCancel();
      return;
    }
    if (e.key === "Tab") {
      // Keep focus inside the dialog.
      const items = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
      if (!items || items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-body"
        onKeyDown={onKeyDown}
        className="w-full max-w-md rounded-lg bg-surface p-5 shadow-lg"
      >
        <h3 id="delete-dialog-title" className="mb-2 text-lg font-semibold text-ink">
          {t("settings.deleteDialogTitle")}
        </h3>
        <p id="delete-dialog-body" className="mb-3 text-ink">
          {t("settings.deleteDialogBody")}
        </p>
        {errorKey && (
          <p role="alert" className="mb-3 text-accent">
            {t(errorKey)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            className={`rounded-md border border-sand px-4 py-2 text-ink ${FOCUS}`}
            disabled={pending}
            onClick={onCancel}
          >
            {t("settings.deleteCancel")}
          </button>
          <button
            type="button"
            className={`rounded-md bg-accent px-4 py-2 text-surface ${FOCUS}`}
            disabled={pending}
            onClick={onConfirm}
          >
            {t("settings.deleteConfirm")}
          </button>
        </div>
      </div>
    </div>
  );
}

function deleteErrorKey(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 502) return "settings.deleteFailed";
    if (err.status === 503) return "settings.deleteUnavailable";
  }
  return "settings.deleteFailed";
}

export function SettingsScreen() {
  const { t } = useTranslation();
  const { status, signOut } = useAuth();
  const qc = useQueryClient();
  const exportData = useExportData();
  const del = useDeleteAccount();
  const chat = useChatSession();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closeDialog = () => {
    setOpen(false);
    del.reset();
    triggerRef.current?.focus();
  };

  const onExport = () => exportData.mutate(undefined, { onSuccess: downloadJson });

  const deleting = useRef(false);
  const onConfirmDelete = () => {
    if (deleting.current) return; // one request per click burst
    deleting.current = true;
    del.mutate(undefined, {
      onSettled: () => {
        deleting.current = false;
      },
      onSuccess: async () => {
        chat.clear(); // the conversation is deleted with the account
        if (status === "dev") {
          // No login in dev mode: drop cached data and show the consent screen again.
          qc.removeQueries({ predicate: (q) => q.queryKey[0] !== CONSENT_KEY[0] });
          qc.setQueryData<ConsentRecord[]>(CONSENT_KEY, []);
        } else {
          await signOut();
        }
      },
    });
  };

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-semibold text-ink">{t("settings.title")}</h1>
      <div>
        <h3 className="mb-2 text-ink-muted">{t("settings.language")}</h3>
        <LanguageSwitcher />
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          className={`rounded-md bg-primary px-4 py-2 text-surface ${FOCUS}`}
          disabled={exportData.isPending}
          onClick={onExport}
        >
          {t("settings.export")}
        </button>
        <button
          ref={triggerRef}
          type="button"
          className={`rounded-md bg-accent px-4 py-2 text-surface ${FOCUS}`}
          onClick={() => setOpen(true)}
        >
          {t("settings.deleteAccount")}
        </button>
      </div>
      {exportData.isSuccess && (
        <p role="status" className="text-primary">
          {t("settings.exportDone")}
        </p>
      )}
      {exportData.isError && (
        <p role="alert" className="text-accent">
          {t("settings.exportError")}
        </p>
      )}
      {open && (
        <DeleteDialog
          pending={del.isPending}
          errorKey={del.isError ? deleteErrorKey(del.error) : null}
          onCancel={closeDialog}
          onConfirm={onConfirmDelete}
        />
      )}
    </section>
  );
}
