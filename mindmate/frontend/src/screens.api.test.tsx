import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import AppShell from "./AppShell";
import { AuthProvider } from "./auth/AuthProvider";
import type { AuthClientLike } from "./auth/context";
import { createFakeAuthClient } from "./auth/testing";
import i18n from "./i18n";
import { server } from "./mocks/server";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  // Recharts' ResponsiveContainer needs ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
  server.use(
    http.get("*/v1/consent", () =>
      HttpResponse.json([
        {
          id: "c1",
          consent_type: "data_processing",
          granted_at: "2025-01-01T00:00:00Z",
          revoked_at: null,
        },
      ]),
    ),
  );
});

function renderAt(path: string, client: AuthClientLike | null = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const ITEM = {
  id: "m1",
  content: "likes tea",
  created_at: "2025-01-01T00:00:00Z",
  updated_at: "2025-01-01T00:00:00Z",
};

describe("mood screen", () => {
  it("posts { mood: 5 } and shows the confirmation", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post("*/v1/mood", async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          { id: "x", mood: 5, note: null, created_at: "2025-01-01T00:00:00Z" },
          { status: 201 },
        );
      }),
    );
    renderAt("/mood");
    fireEvent.click(await screen.findByRole("radio", { name: "Very good" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(await screen.findByText(/^Saved at /)).toBeInTheDocument();
    expect(bodies).toEqual([{ mood: 5 }]);
  });

  it("shows an alert when saving fails", async () => {
    server.use(http.post("*/v1/mood", () => new HttpResponse(null, { status: 500 })));
    renderAt("/mood");
    fireEvent.click(await screen.findByRole("radio", { name: "Low" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save");
  });
});

describe("dashboard screen", () => {
  it("renders points and the window from the real response shape", async () => {
    let query = "";
    server.use(
      http.get("*/v1/mood/trends", ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({
          window_days: 7,
          points: [
            { day: "2025-01-01", average_mood: 3.5, count: 2 },
            { day: "2025-01-02", average_mood: 4, count: 1 },
          ],
        });
      }),
    );
    renderAt("/dashboard");
    expect(await screen.findByText("Your check-ins over the last 7 days. Higher means a better mood.")).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /2 days with a check-in/ }, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2025-01-01" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "3.5" })).toBeInTheDocument();
    expect(query).toBe("?window_days=30");
  }, 20000);

  it("shows the empty state when points is empty", async () => {
    server.use(
      http.get("*/v1/mood/trends", () => HttpResponse.json({ window_days: 7, points: [] })),
    );
    renderAt("/dashboard");
    expect(await screen.findByText("No check-ins in the last 7 days")).toBeInTheDocument();
  });

  it("shows an alert when loading fails", async () => {
    server.use(http.get("*/v1/mood/trends", () => new HttpResponse(null, { status: 500 })));
    renderAt("/dashboard");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your trends didn't load.");
  });
});

describe("memory screen", () => {
  it("shows the empty state", async () => {
    server.use(http.get("*/v1/memory", () => HttpResponse.json({ items: [] })));
    renderAt("/memory");
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
  });

  it("adds an item with POST /v1/memory", async () => {
    const posts: unknown[] = [];
    server.use(
      http.get("*/v1/memory", () => HttpResponse.json({ items: [] })),
      http.post("*/v1/memory", async ({ request }) => {
        posts.push(await request.json());
        return HttpResponse.json(ITEM, { status: 201 });
      }),
    );
    renderAt("/memory");
    fireEvent.change(await screen.findByLabelText("Something you'd like MindMate to keep"), {
      target: { value: "likes tea" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(posts).toEqual([{ content: "likes tea" }]));
  });

  it("edits an item with PATCH /v1/memory/<id>", async () => {
    const patches: Array<{ url: string; body: unknown }> = [];
    server.use(
      http.get("*/v1/memory", () => HttpResponse.json({ items: [ITEM] })),
      http.patch("*/v1/memory/:id", async ({ request }) => {
        patches.push({ url: new URL(request.url).pathname, body: await request.json() });
        return HttpResponse.json({ ...ITEM, content: "likes coffee" });
      }),
    );
    renderAt("/memory");
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Edit this note"), {
      target: { value: "likes coffee" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(patches).toEqual([{ url: "/v1/memory/m1", body: { content: "likes coffee" } }]),
    );
  });

  it("delete asks for confirmation: cancel sends nothing, confirm sends one DELETE", async () => {
    let deletes = 0;
    server.use(
      http.get("*/v1/memory", () => HttpResponse.json({ items: [ITEM] })),
      http.delete("*/v1/memory/:id", () => {
        deletes += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderAt("/memory");
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete this note? This can't be undone.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Delete this note? This can't be undone.")).not.toBeInTheDocument();
    expect(deletes).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(deletes).toBe(1));
  });

  it("shows an alert when the list cannot be loaded", async () => {
    server.use(http.get("*/v1/memory", () => new HttpResponse(null, { status: 500 })));
    renderAt("/memory");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your notes didn't load.");
  });
});

describe("settings: export", () => {
  it("downloads the export response as a JSON file", async () => {
    const bundle = {
      user_id: "u1",
      exported_at: "2025-01-01T00:00:00Z",
      profile: null,
      consents: [],
      conversations: [],
      messages: [],
      analyses: [],
      moods: [],
      memory: [],
    };
    server.use(http.get("*/v1/export", () => HttpResponse.json(bundle)));
    const create = vi.fn(() => "blob:mindmate-test");
    const revoke = vi.fn();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    renderAt("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Download my data" }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:mindmate-test"));
    expect(create).toHaveBeenCalledTimes(1);
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe("application/json");
    expect(JSON.parse(await blob.text())).toEqual(bundle);
    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/^mindmate-export-\d{4}-\d{2}-\d{2}\.json$/);
    expect(await screen.findByRole("status")).toHaveTextContent("downloaded");
  });
});

/** Types the confirmation word in the open dialog and returns the enabled confirm button. */
async function typedConfirm() {
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
  return dialog.getByRole("button", { name: "Yes, delete my account" });
}

describe("settings: delete account", () => {
  function countDeletes() {
    const state = { n: 0 };
    server.use(
      http.delete("*/v1/account", () => {
        state.n += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    return state;
  }

  it("dialog: focus moves in, Escape closes, Cancel sends nothing", async () => {
    const deletes = countDeletes();
    renderAt("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete your account?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deletes.n).toBe(0);
  });

  it("signed in: confirm sends one DELETE and returns to the login screen", async () => {
    const deletes = countDeletes();
    const { client, calls } = createFakeAuthClient({ access_token: "fake-token" });
    renderAt("/settings", client);
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    const confirm = await typedConfirm();
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(deletes.n).toBe(1);
    expect(calls.signOut).toBe(1);
  });

  it("dev mode: confirm sends one DELETE and returns to the consent screen", async () => {
    const deletes = countDeletes();
    renderAt("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    fireEvent.click(
      await typedConfirm(),
    );
    expect(await screen.findByText("Before we begin")).toBeInTheDocument();
    expect(deletes.n).toBe(1);
  });

  it("502 shows a generic error and stays signed in", async () => {
    server.use(
      http.delete("*/v1/account", () =>
        HttpResponse.json({ detail: "account_deletion_failed" }, { status: 502 }),
      ),
    );
    const { client, calls } = createFakeAuthClient({ access_token: "fake-token" });
    renderAt("/settings", client);
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    fireEvent.click(
      await typedConfirm(),
    );
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("couldn't delete your account right now");
    expect(alert).not.toHaveTextContent("account_deletion_failed");
    expect(calls.signOut).toBe(0);
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("503 shows the not-available message", async () => {
    server.use(
      http.delete("*/v1/account", () =>
        HttpResponse.json({ detail: "account_deletion_not_configured" }, { status: 503 }),
      ),
    );
    renderAt("/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    fireEvent.click(
      await typedConfirm(),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("isn't available right now");
  });
});
