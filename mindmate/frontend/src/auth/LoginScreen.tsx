import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { MindMateMark } from "../brand/MindMateMark";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Field } from "../ui/Field";
import { Lock } from "../ui/icons";
import { Notice } from "../ui/Notice";
import { useAuth } from "./context";

type Mode = "sign-in" | "sign-up";

export function LoginScreen() {
  const { t } = useTranslation();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"failed" | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setConfirmEmail(false);
    try {
      if (mode === "sign-in") {
        if (!(await signIn(email, password))) setError("failed");
      } else {
        const result = await signUp(email, password);
        if (result === "error") setError("failed");
        else if (result === "confirm-email") setConfirmEmail(true);
      }
    } catch {
      setError("failed"); // generic: never show provider details or the password
    } finally {
      setPassword("");
      setBusy(false);
    }
  }

  const isSignIn = mode === "sign-in";
  const idleLabel = isSignIn ? t("auth.signIn") : t("auth.createAccount");
  const busyLabel = isSignIn ? t("auth.signingIn") : t("auth.creating");
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8">
      <header className="flex flex-col items-center gap-3 text-center">
        <div className="flex items-center gap-2 text-primary">
          <MindMateMark width={48} height={48} />
          <span className="font-serif text-2xl font-semibold text-ink">MindMate</span>
        </div>
        <h1 className="font-serif text-3xl font-semibold text-ink">{t("auth.heading")}</h1>
        <p className="text-base text-ink-muted">{t("auth.whatItIs")}</p>
        <p className="text-base text-ink-muted">{t("auth.rules.notClinical")}</p>
      </header>

      <Card as="section" aria-labelledby="login-title">
        <h2 id="login-title" className="mb-4 font-serif text-xl font-semibold text-ink">
          {isSignIn ? t("auth.signInTitle") : t("auth.signUpTitle")}
        </h2>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" aria-busy={busy}>
          <Field
            id="login-email"
            label={t("auth.email")}
            value={email}
            onChange={setEmail}
            inputProps={{ type: "email", name: "email", autoComplete: "email", required: true }}
          />
          <Field
            id="login-password"
            label={t("auth.password")}
            hint={isSignIn ? undefined : t("auth.passwordHint")}
            value={password}
            onChange={setPassword}
            inputProps={{
              type: "password",
              name: "password",
              autoComplete: isSignIn ? "current-password" : "new-password",
              required: true,
              minLength: isSignIn ? undefined : 8,
            }}
          />
          {error && (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Notice tone="error" role="note">
                {isSignIn ? t("auth.errorSignIn") : t("auth.errorSignUp")}
              </Notice>
            </div>
          )}
          {confirmEmail && <Notice tone="success">{t("auth.confirmEmail")}</Notice>}
          <Button type="submit" disabled={busy} aria-busy={busy} className="w-full">
            {busy ? busyLabel : idleLabel}
          </Button>
        </form>
        <button
          type="button"
          className="mt-4 min-h-[44px] text-base text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={() => {
            setMode(isSignIn ? "sign-up" : "sign-in");
            setError(null);
            setConfirmEmail(false);
          }}
        >
          {isSignIn ? t("auth.switchToSignUp") : t("auth.switchToSignIn")}
        </button>
      </Card>

      <p className="flex items-start justify-center gap-2 text-sm text-ink-muted">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden={true} />
        <span>{t("auth.privacy")}</span>
      </p>
    </div>
  );
}
