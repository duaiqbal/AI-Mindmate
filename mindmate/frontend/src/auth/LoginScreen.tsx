import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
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
  return (
    <section className="mx-auto max-w-md rounded-xl bg-surface p-6 shadow-sm">
      <h2 className="mb-4 text-xl font-semibold text-ink">
        {isSignIn ? t("auth.signInTitle") : t("auth.signUpTitle")}
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-ink">
          {t("auth.email")}
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-sand px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-ink">
          {t("auth.password")}
          <input
            type="password"
            name="password"
            autoComplete={isSignIn ? "current-password" : "new-password"}
            required
            minLength={isSignIn ? undefined : 8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-sand px-3 py-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-accent">
            {isSignIn ? t("auth.errorSignIn") : t("auth.errorSignUp")}
          </p>
        )}
        {confirmEmail && <p role="status">{t("auth.confirmEmail")}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-primary px-4 py-2 text-surface disabled:opacity-60"
        >
          {isSignIn ? t("auth.signIn") : t("auth.createAccount")}
        </button>
      </form>
      <button
        type="button"
        className="mt-4 text-sm text-primary underline"
        onClick={() => {
          setMode(isSignIn ? "sign-up" : "sign-in");
          setError(null);
          setConfirmEmail(false);
        }}
      >
        {isSignIn ? t("auth.switchToSignUp") : t("auth.switchToSignIn")}
      </button>
    </section>
  );
}
