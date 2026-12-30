import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue, type AuthStatus } from "../auth/context";
import { ChatSessionProvider, useChatSession } from "../chat/session";
import i18n from "../i18n";
import { LANGUAGE_STORAGE_KEY } from "../i18n/language";
import { server } from "../mocks/server";
import { THEME_STORAGE_KEY } from "../theme/theme";
import { SettingsScreen } from "./SettingsScreen";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
beforeEach(async () => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  await i18n.changeLanguage("en");
  server.use(
    http.get("*/v1/consent", () =>
      HttpResponse.json([
        { id: "c1", consent_type: "data_processing", granted_at: "2025-01-01T00:00:00Z", revoked_at: null },
      ]),
    ),
  );
});

function Probe() {
  const chat = useChatSession();
  return (
    <div>
      <div data-testid="draft">{chat.draft}</div>
      <button type="button" onClick={() => chat.setDraft("some words")}>
        set-draft
      </button>
    </div>
  );
}

function renderScreen(status: AuthStatus = "dev") {
  const signOut = vi.fn(async () => {});
  const auth: AuthContextValue = {
    status,
    accessToken: null,
    signIn: async () => false,
    signUp: async () => "error",
    signOut,
  };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={auth}>
        <ChatSessionProvider>
          <Probe />
          <SettingsScreen />
        </ChatSessionProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { signOut };
}

async function openDialog() {
  fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Delete your account?" }));
  return dialog;
}

describe("SettingsScreen layout", () => {
  it("has one h1 and an h2 per section; Sign out only when signed in", async () => {
    renderScreen("dev");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(h2).toEqual(["Language", "Theme", "Your data", "Your agreement", "Delete account"]);
    expect(await screen.findByText("You agreed on 1 Jan 2025.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("offers Sign out when signed in and calls it", async () => {
    const { signOut } = renderScreen("signed-in");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});

describe("language and theme", () => {
  it("changing the language radio changes the app and is stored", async () => {
    renderScreen();
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Roman Urdu" }));
    await waitFor(() => expect(i18n.language).toBe("roman_ur"));
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("roman_ur");
    expect(await screen.findByRole("heading", { level: 2, name: "Zaban" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Roman Urdu" })).toBeChecked();
  });

  it("changing the theme radio applies and stores it", () => {
    renderScreen();
    expect(screen.getByRole("radio", { name: "Match my device" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Dusk (dark, for night)" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");
    fireEvent.click(screen.getByRole("radio", { name: "Dawn (light)" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dawn");
    expect(document.documentElement.dataset.theme).toBe("dawn");
  });
});

describe("export", () => {
  it("downloads the export as a dated JSON file", async () => {
    const bundle = { user_id: "u1", exported_at: "2025-01-01T00:00:00Z" };
    server.use(http.get("*/v1/export", () => HttpResponse.json(bundle)));
    const create = vi.fn(() => "blob:mindmate-test");
    const revoke = vi.fn();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:mindmate-test"));
    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/^mindmate-export-\d{4}-\d{2}-\d{2}\.json$/);
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    expect(JSON.parse(await blob.text())).toEqual(bundle);
    expect(await screen.findByRole("status")).toHaveTextContent("Your data file was downloaded.");
  });

  it("shows an error notice when the export fails", async () => {
    server.use(http.get("*/v1/export", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't export your data. Please try again.");
  });
});

describe("delete account dialog", () => {
  it("keeps the delete button disabled until DELETE is typed (trimmed, any case)", async () => {
    renderScreen();
    const dialog = await openDialog();
    const confirm = dialog.getByRole("button", { name: "Yes, delete my account" });
    const field = dialog.getByLabelText("Type DELETE to confirm");
    expect(confirm).toBeDisabled();
    fireEvent.change(field, { target: { value: "DELET" } });
    expect(confirm).toBeDisabled();
    fireEvent.change(field, { target: { value: "  delete " } });
    expect(confirm).toBeEnabled();
    fireEvent.change(field, { target: { value: "DELETE" } });
    expect(confirm).toBeEnabled();
  });

  it("Escape closes the dialog without deleting and clears the typed word", async () => {
    let deletes = 0;
    server.use(
      http.delete("*/v1/account", () => {
        deletes += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderScreen();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deletes).toBe(0);
    const again = await openDialog();
    expect(again.getByLabelText("Type DELETE to confirm")).toHaveValue("");
  });

  it("is busy while deleting: controls disabled, Escape ignored, one request", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    let deletes = 0;
    server.use(
      http.delete("*/v1/account", async () => {
        deletes += 1;
        await gate;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderScreen();
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    const confirm = dialog.getByRole("button", { name: "Yes, delete my account" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    const busy = await dialog.findByRole("button", { name: "Deleting…" });
    expect(busy).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    release();
    await waitFor(() => expect(deletes).toBe(1));
  });

  it("on success clears the chat session and signs out", async () => {
    server.use(http.delete("*/v1/account", () => new HttpResponse(null, { status: 204 })));
    const { signOut } = renderScreen("signed-in");
    fireEvent.click(screen.getByRole("button", { name: "set-draft" }));
    expect(screen.getByTestId("draft")).toHaveTextContent("some words");
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    fireEvent.click(dialog.getByRole("button", { name: "Yes, delete my account" }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("draft")).toHaveTextContent("");
  });

  it("shows the specific message for 503 and keeps the dialog open", async () => {
    server.use(
      http.delete("*/v1/account", () => HttpResponse.json({ detail: "x" }, { status: 503 })),
    );
    const { signOut } = renderScreen("signed-in");
    const dialog = await openDialog();
    fireEvent.change(dialog.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    fireEvent.click(dialog.getByRole("button", { name: "Yes, delete my account" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Account deletion isn't available right now");
    expect(signOut).not.toHaveBeenCalled();
  });
});
