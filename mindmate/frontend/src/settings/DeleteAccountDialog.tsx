import { useEffect, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Field } from "../ui/Field";

export interface DeleteAccountDialogProps {
  open: boolean;
  busy: boolean;
  /** i18n key of the error to show, or null. */
  errorKey: string | null;
  returnFocus?: RefObject<HTMLElement | null>;
  onClose(): void;
  onConfirm(): void;
}

export function DeleteAccountDialog({ open, busy, errorKey, returnFocus, onClose, onConfirm }: DeleteAccountDialogProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const word = t("settings.confirmWord");
  const matches = typed.trim().toLowerCase() === word.toLowerCase();

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  return (
    <Dialog
      open={open}
      titleId="delete-dialog-title"
      descriptionId="delete-dialog-body"
      returnFocus={returnFocus}
      onClose={onClose}
      busy={busy}
    >
      <h2 id="delete-dialog-title" className="mb-2 text-lg font-semibold text-ink">
        {t("settings.deleteDialogTitle")}
      </h2>
      <p id="delete-dialog-body" className="mb-3 text-ink">
        {t("settings.deleteDialogBody")}
      </p>
      <div className="mb-3">
        <Field
          id="delete-confirm"
          label={t("settings.typeToConfirm")}
          value={typed}
          onChange={setTyped}
          inputProps={{ autoComplete: "off", autoCapitalize: "characters", spellCheck: false, disabled: busy }}
        />
      </div>
      {errorKey ? (
        <p role="alert" className="mb-3 text-clay">
          {t(errorKey)}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {t("settings.deleteCancel")}
        </Button>
        <Button variant="danger-quiet" disabled={!matches || busy} aria-busy={busy} onClick={onConfirm}>
          {busy ? t("settings.deleting") : t("settings.deleteConfirm")}
        </Button>
      </div>
    </Dialog>
  );
}
