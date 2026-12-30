import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import i18n from "../i18n";
import { server } from "../mocks/server";
import { CheckInScreen } from "./CheckInScreen";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
});

interface Entry {
  id: string;
  mood: number;
  note: string | null;
  created_at: string;
}

function setup(initial: Entry[] = []) {
  const entries = [...initial];
  const bodies: unknown[] = [];
  server.use(
    http.get("*/v1/mood/entries", () => HttpResponse.json({ items: [...entries].reverse() })),
    http.post("*/v1/mood", async ({ request }) => {
      const body = (await request.json()) as { mood: number; note?: string };
      bodies.push(body);
      const entry = { id: `n${entries.length}`, mood: body.mood, note: body.note ?? null, created_at: new Date().toISOString() };
      entries.push(entry);
      return HttpResponse.json(entry, { status: 201 });
    }),
  );
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={qc}>
      <CheckInScreen />
    </QueryClientProvider>,
  );
  return { bodies, ...view };
}

const LABELS = ["Very low", "Low", "Okay", "Good", "Very good"];

describe("CheckInScreen", () => {
  it("has one h1 and five labelled radios in a fieldset with a legend", async () => {
    setup();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const group = screen.getByRole("group", { name: "How's your mood right now?" });
    expect(group.tagName).toBe("FIELDSET");
    const radios = within(group).getAllByRole("radio");
    expect(radios).toHaveLength(5);
    for (const label of LABELS) expect(within(group).getByRole("radio", { name: label })).toBeInTheDocument();
    expect(within(group).getByText("Very low")).toBeVisible();
    await screen.findByText("Nothing saved today.");
  });

  it("moves the selection with the arrow keys", async () => {
    setup();
    const okay = screen.getByRole("radio", { name: "Okay" });
    fireEvent.click(okay);
    fireEvent.keyDown(okay, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Good" })).toBeChecked();
    fireEvent.keyDown(screen.getByRole("radio", { name: "Good" }), { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "Okay" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Okay" })).toHaveFocus();
    await screen.findByText("Nothing saved today.");
  });

  it("shows five different shapes", async () => {
    setup();
    const group = screen.getByRole("group", { name: "How's your mood right now?" });
    const paths = within(group)
      .getAllByRole("radio")
      .map((r) => r.closest("label")!.querySelector("svg path")!.getAttribute("d"));
    expect(new Set(paths).size).toBe(5);
    await screen.findByText("Nothing saved today.");
  });

  it("keeps Save disabled with a hint until a point is chosen", async () => {
    setup();
    expect(screen.getByRole("button", { name: "Save check-in" })).toBeDisabled();
    expect(screen.getByText("Choose a point on the scale first.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Low" }));
    expect(screen.getByRole("button", { name: "Save check-in" })).toBeEnabled();
    await screen.findByText("Nothing saved today.");
  });

  it("limits the note to 1000 characters and counts from 900", async () => {
    setup();
    const note = screen.getByLabelText("Add a note (optional)");
    expect(note).toHaveAttribute("maxlength", "1000");
    expect(screen.queryByText(/of 1000 characters/)).toBeNull();
    fireEvent.change(note, { target: { value: "a".repeat(950) } });
    expect(screen.getByText("950 of 1000 characters")).toBeInTheDocument();
    await screen.findByText("Nothing saved today.");
  });

  it("posts {mood, note}, confirms, and resets the form", async () => {
    const { bodies } = setup();
    fireEvent.click(screen.getByRole("radio", { name: "Good" }));
    fireEvent.change(screen.getByLabelText("Add a note (optional)"), { target: { value: "  walked outside  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(await screen.findByText(/^Saved at /)).toBeInTheDocument();
    expect(bodies).toEqual([{ mood: 4, note: "walked outside" }]);
    expect(screen.getByRole("radio", { name: "Good" })).not.toBeChecked();
    expect(screen.getByLabelText("Add a note (optional)")).toHaveValue("");
  });

  it("posts only {mood} when the note is empty", async () => {
    const { bodies } = setup();
    fireEvent.click(screen.getByRole("radio", { name: "Okay" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    await screen.findByText(/^Saved at /);
    expect(bodies).toEqual([{ mood: 3 }]);
  });

  it("keeps the choice and note when saving fails", async () => {
    setup();
    server.use(http.post("*/v1/mood", () => new HttpResponse(null, { status: 500 })));
    fireEvent.click(screen.getByRole("radio", { name: "Low" }));
    fireEvent.change(screen.getByLabelText("Add a note (optional)"), { target: { value: "tired" } });
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Your choice and note are still here.");
    expect(screen.getByRole("radio", { name: "Low" })).toBeChecked();
    expect(screen.getByLabelText("Add a note (optional)")).toHaveValue("tired");
    expect(screen.queryByText(/^Saved at /)).toBeNull();
  });

  it("lists today's entries with time, label and note, and refreshes after a save", async () => {
    setup([{ id: "e1", mood: 2, note: "slow morning", created_at: "2025-01-01T09:05:00Z" }]);
    const list = await screen.findByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByText("Low")).toBeInTheDocument();
    expect(within(list).getByText("slow morning")).toBeInTheDocument();
    const time = list.querySelector("time")!;
    expect(time).toHaveAttribute("datetime", "2025-01-01T09:05:00Z");
    expect(time.textContent).toMatch(/\d/);
    expect(time).toHaveClass("tabular");

    fireEvent.click(screen.getByRole("radio", { name: "Very good" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    await waitFor(() => expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(2));
    expect(within(screen.getByRole("list")).getByText("Very good")).toBeInTheDocument();
  });

  it("shows no streak, day count, praise or emoji", async () => {
    const { container } = setup([{ id: "e1", mood: 4, note: "fine", created_at: "2025-01-01T09:05:00Z" }]);
    await screen.findByRole("list");
    fireEvent.click(screen.getByRole("radio", { name: "Good" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    await screen.findByText(/^Saved at /);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/streak|in a row|days? (in a row|so far)|great job|well done|proud|keep it up|awesome|amazing/i);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
