import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MemoryItem } from "../api/types";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { MemoryScreen } from "./MemoryScreen";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
});

function item(id: string, content: string): MemoryItem {
  return { id, content, created_at: "2025-12-28T10:00:00Z", updated_at: "2025-12-28T10:00:00Z" };
}

/** Stateful list so refetches after a change see the new data. */
function serveList(initial: MemoryItem[]) {
  const state = { items: [...initial] };
  server.use(
    http.get("*/v1/memory", () => HttpResponse.json({ items: state.items })),
    http.patch("*/v1/memory/:id", async ({ request, params }) => {
      const body = (await request.json()) as { content: string };
      state.items = state.items.map((m) => (m.id === params.id ? { ...m, content: body.content } : m));
      return HttpResponse.json(state.items.find((m) => m.id === params.id));
    }),
    http.delete("*/v1/memory/:id", ({ params }) => {
      state.items = state.items.filter((m) => m.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return state;
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryScreen />
    </QueryClientProvider>,
  );
}

const A = item("a", "I like to study at night");
const B = item("b", "Exams start in March");

describe("MemoryScreen", () => {
  it("has one h1, the explanation, and the list with dates", async () => {
    serveList([A, B]);
    renderScreen();
    expect(await screen.findByText(A.content)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What I remember");
    expect(screen.getByText(/This list holds only what you add/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing here is a diagnosis or a judgement/)).toBeInTheDocument();
    expect(screen.getByText(B.content)).toBeInTheDocument();
    expect(screen.getAllByText("Added 28 Dec")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);
  });

  it("saves an edit and returns focus to Edit", async () => {
    serveList([A, B]);
    renderScreen();
    await screen.findByText(A.content);
    const row = screen.getAllByRole("listitem")[0];
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));
    const box = screen.getByLabelText("Edit this note");
    fireEvent.change(box, { target: { value: "I like to study in the morning" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("I like to study in the morning")).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getAllByRole("listitem")[0]).getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  it("cancels with Escape, keeps the saved text and returns focus to Edit", async () => {
    serveList([A]);
    renderScreen();
    await screen.findByText(A.content);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const box = screen.getByLabelText("Edit this note");
    fireEvent.change(box, { target: { value: "changed" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByLabelText("Edit this note")).toBeNull();
    expect(screen.getByText(A.content)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus();
  });

  it("shows the character counter near the limit", async () => {
    serveList([A]);
    renderScreen();
    await screen.findByText(A.content);
    expect(screen.queryByText(/of 2000 characters/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Something you'd like MindMate to keep"), { target: { value: "x".repeat(1850) } });
    expect(screen.getByText("1850 of 2000 characters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Edit this note"), { target: { value: "y".repeat(1900) } });
    expect(screen.getByText("1900 of 2000 characters")).toBeInTheDocument();
    expect(screen.getByLabelText("Edit this note")).toHaveAttribute("maxlength", "2000");
  });

  it("confirms a delete, removes the item, announces it and moves focus to the next item", async () => {
    serveList([A, B]);
    renderScreen();
    await screen.findByText(A.content);
    fireEvent.click(within(screen.getAllByRole("listitem")[0]).getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete this note? This can't be undone.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(screen.queryByText(A.content)).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
    expect(screen.getByText("Deleted.").closest("[aria-live='polite']")).not.toBeNull();
    expect(screen.getByText(B.content)).toBeInTheDocument();
  });

  it("moves focus to the h1 after deleting the last item", async () => {
    serveList([A]);
    renderScreen();
    await screen.findByText(A.content);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
  });

  it("shows a calm empty state", async () => {
    serveList([]);
    renderScreen();
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
    expect(screen.getByText(/Add things you'd like kept/)).toBeInTheDocument();
  });

  it("shows a load error with retry", async () => {
    server.use(http.get("*/v1/memory", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    expect(await screen.findByRole("alert")).toHaveTextContent("Your notes didn't load.");
    serveList([A]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(A.content)).toBeInTheDocument();
  });

  it("keeps the text and shows an error when saving fails", async () => {
    serveList([A]);
    server.use(http.patch("*/v1/memory/:id", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    await screen.findByText(A.content);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Edit this note"), { target: { value: "my edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work. Please try again.");
    expect(screen.getByLabelText("Edit this note")).toHaveValue("my edit");
  });

  it("keeps the item and shows an error when deleting fails", async () => {
    serveList([A]);
    server.use(http.delete("*/v1/memory/:id", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    await screen.findByText(A.content);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work. Please try again.");
    expect(screen.getByText(A.content)).toBeInTheDocument();
  });

  it("keeps the typed text and shows an error when adding fails", async () => {
    serveList([]);
    server.use(http.post("*/v1/memory", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    await screen.findByText("Nothing here yet.");
    const box = screen.getByLabelText("Something you'd like MindMate to keep");
    fireEvent.change(box, { target: { value: "remember this" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work. Please try again.");
    expect(box).toHaveValue("remember this");
  });
});
