import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { AuthContext, type AuthContextValue, type SignUpResult } from "./context";
import { LoginScreen } from "./LoginScreen";

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

function renderLogin(over: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    status: "signed-out",
    accessToken: null,
    signIn: async () => false,
    signUp: async (): Promise<SignUpResult> => "error",
    signOut: async () => {},
    ...over,
  };
  return render(
    <AuthContext.Provider value={value}>
      <LoginScreen />
    </AuthContext.Provider>,
  );
}

const WHAT = /companion for reflecting on your day/;
const NOT = /not a doctor or counsellor, and it never diagnoses/;

describe("LoginScreen", () => {
  it("sign-in mode has one h1, both sentences and no password hint", () => {
    renderLogin();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A quiet place to think things through");
    expect(screen.getByText(WHAT)).toBeInTheDocument();
    expect(screen.getByText(NOT)).toBeInTheDocument();
    expect(screen.queryByText("At least 8 characters.")).not.toBeInTheDocument();
    expect(screen.getByText(/Only your account can read/)).toBeInTheDocument();
  });

  it("sign-up mode has one h1, both sentences and the password hint", () => {
    renderLogin();
    fireEvent.click(screen.getByRole("button", { name: "New here? Create an account" }));
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText(WHAT)).toBeInTheDocument();
    expect(screen.getByText(NOT)).toBeInTheDocument();
    expect(screen.getByText("At least 8 characters.")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");
  });

  it("busy state sets aria-busy, changes the label and disables the button", async () => {
    let release: (ok: boolean) => void = () => {};
    renderLogin({ signIn: () => new Promise<boolean>((r) => (release = r)) });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret-pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const busy = await screen.findByRole("button", { name: "Signing in…" });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");
    release(true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled());
  });

  it("failed sign-in shows a generic error, moves focus to it, and hides password and provider text", async () => {
    renderLogin({
      signIn: async () => {
        throw new Error("provider says: Invalid login credentials");
      },
    });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "hunter2-secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't sign you in.");
    await waitFor(() => expect(alert).toHaveFocus());
    expect(document.body).not.toHaveTextContent("hunter2-secret");
    expect(document.body).not.toHaveTextContent("Invalid login credentials");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("shows the confirm-email note after sign-up", async () => {
    renderLogin({ signUp: async () => "confirm-email" });
    fireEvent.click(screen.getByRole("button", { name: "New here? Create an account" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "long-enough-pw" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Account created.");
  });

  it("switching modes keeps the email", () => {
    renderLogin();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "keep@me.co" } });
    fireEvent.click(screen.getByRole("button", { name: "New here? Create an account" }));
    expect(screen.getByLabelText("Email")).toHaveValue("keep@me.co");
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    expect(screen.getByLabelText("Email")).toHaveValue("keep@me.co");
  });
});
