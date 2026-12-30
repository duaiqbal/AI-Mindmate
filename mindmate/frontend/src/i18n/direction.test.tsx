import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthProvider } from "../auth/AuthProvider";
import { server } from "../mocks/server";

import AppShell from "../AppShell";
import i18n from "./index";

async function renderConsented() {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={null}>
        <MemoryRouter>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /agree|raazi/i }));
  await waitFor(() => screen.getByRole("navigation", { name: "Main" }));
}

describe("language + direction (en + roman_ur, both LTR)", () => {
  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  beforeEach(async () => {
    server.use(
      http.post("*/v1/chat/opener", () =>
        HttpResponse.json({ opener: null, language: "en", seeds_version: "t", source: "none" }),
      ),
    );
    await i18n.changeLanguage("en");
  });

  it("is ltr for English", async () => {
    await renderConsented();
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    expect(document.documentElement.getAttribute("lang")).toBe("en");
  });

  it("switches to Roman Urdu and stays ltr", async () => {
    await renderConsented();
    fireEvent.click(screen.getByRole("button", { name: "Roman Urdu" }));
    await Promise.resolve();
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    expect(document.documentElement.getAttribute("lang")).toBe("ur-Latn");
    expect(localStorage.getItem("mindmate.lang")).toBe("roman_ur");
  });

  it("offers exactly two languages", async () => {
    await renderConsented();
    expect(screen.getByRole("button", { name: "English" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Roman Urdu" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "اردو" })).not.toBeInTheDocument();
  });
});