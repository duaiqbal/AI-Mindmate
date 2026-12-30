import { useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api/client";
import { CONSENT_KEY, useConsents, useDeleteAccount, useExportData } from "../api/hooks";
import type { ConsentRecord, ExportBundle } from "../api/types";
import { useAuth } from "../auth/context";
import { useChatSession } from "../chat/session";
import { setLanguage } from "../i18n/language";
import { SUPPORTED_LANGUAGES, type AppLanguage } from "../i18n/languages";
import type { ThemePreference } from "../theme/theme";
import { useTheme } from "../theme/useTheme";
import { Button } from "../ui/Button";
import { Download, LogOut, Trash2 } from "../ui/icons";
import { Notice } from "../ui/Notice";
import { RadioCards } from "../ui/RadioCards";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

const THEMES: readonly ThemePreference[] = ["system", "dawn", "dusk"];

function localDate(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function exportFileName(now = new Date()): string {
  return `mindmate-export-${localDate(now)}.json`;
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

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Both supported languages use the day-first Latin format.
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

function deleteErrorKey(err: unknown): string {
  if (err instanceof ApiError && err.status === 503) return "settings.deleteUnavailable";
  return "settings.deleteFailed";
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { status, signOut } = useAuth();
  const qc = useQueryClient();
  const exportData = useExportData();
  const del = useDeleteAccount();
  const chat = useChatSession();
  const consents = useConsents(status === "signed-in" || status === "dev");
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const consent = consents.data?.find((c) => c.consent_type === "data_processing" && !c.revoked_at);
  const agreedOn = consent ? formatDate(consent.granted_at) : "";

  const closeDialog = () => {
    setOpen(false);
    del.reset();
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
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="text-2xl font-semibold text-ink">{t("settings.title")}</h1>

      <Section id="settings-language" title={t("settings.languageTitle")}>
        <RadioCards<AppLanguage>
          name="language"
          legend={t("settings.languageTitle")}
          description={t("settings.languageHint")}
          options={SUPPORTED_LANGUAGES.map((l) => ({ value: l, label: t(`settings.lang.${l}`) }))}
          value={(SUPPORTED_LANGUAGES as readonly string[]).includes(i18n.language) ? (i18n.language as AppLanguage) : null}
          onChange={(l) => void setLanguage(l)}
        />
      </Section>

      <Section id="settings-theme" title={t("settings.themeTitle")}>
        <RadioCards<ThemePreference>
          name="theme"
          legend={t("settings.themeTitle")}
          options={THEMES.map((p) => ({ value: p, label: t(`settings.theme.${p}`) }))}
          value={theme.preference}
          onChange={theme.setPreference}
        />
      </Section>

      <Section id="settings-data" title={t("settings.dataTitle")}>
        <p className="text-ink-muted">{t("settings.exportBody")}</p>
        <Button variant="secondary" icon={Download} disabled={exportData.isPending} onClick={onExport}>
          {exportData.isPending ? t("settings.exporting") : t("settings.export")}
        </Button>
        {exportData.isSuccess ? <Notice tone="success">{t("settings.exportDone")}</Notice> : null}
        {exportData.isError ? <Notice tone="error">{t("settings.exportError")}</Notice> : null}
      </Section>

      <Section id="settings-consent" title={t("settings.consentTitle")}>
        {agreedOn ? <p className="text-ink">{t("settings.consentGiven", { date: agreedOn })}</p> : null}
        <p className="text-ink-muted">{t("settings.consentHow")}</p>
      </Section>

      {status === "signed-in" ? (
        <Section id="settings-account" title={t("settings.accountTitle")}>
          <Button variant="secondary" icon={LogOut} onClick={() => void signOut()}>
            {t("settings.signOut")}
          </Button>
        </Section>
      ) : null}

      <Section id="settings-delete" title={t("settings.deleteTitle")}>
        <p className="text-ink-muted">{t("settings.deleteBody")}</p>
        <Button variant="danger-quiet" icon={Trash2} onClick={() => setOpen(true)}>
          {t("settings.deleteAccount")}
        </Button>
      </Section>

      <DeleteAccountDialog
        open={open}
        busy={del.isPending}
        errorKey={del.isError ? deleteErrorKey(del.error) : null}
        onClose={closeDialog}
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}
