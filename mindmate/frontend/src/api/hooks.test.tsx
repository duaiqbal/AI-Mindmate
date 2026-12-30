import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";


import { CRISIS_CACHE_KEY } from "./crisisCache";
import {
  useCrisisResources,
  useInsights,
  useRejectInsight,
  useSendChat,
} from "./hooks";
import type { InsightDetail, InsightList } from "./types";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => localStorage.clear());

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}
function wrapperFor(qc: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
}

function insight(key: string): InsightDetail {
  return {
    key,
    topic: key.split(":")[0],
    emotion: "sadness",
    question: `Q ${key}?`,
    pi: { primary: 0.5, jeffreys: 0.4 },
    n_topic_days: 4,
    evidence: [],
  };
}
const KEYS = ["a:sadness", "b:anger", "c:sadness"];
let list: InsightList;

function serveInsights(correction: () => Response) {
  server.use(
    http.get("*/v1/insights", () => HttpResponse.json(list)),
    http.post("*/v1/insights/:key/correction", () => correction()),
  );
}

describe("useRejectInsight", () => {
  beforeEach(() => {
    list = { insights: KEYS.map(insight), policy_version: "p1" };
  });

  it("removes the card at once and restores it at its original index on 422", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    server.use(
      http.get("*/v1/insights", () => HttpResponse.json(list)),
      http.post("*/v1/insights/:key/correction", async () => {
        await gate;
        return HttpResponse.json({ detail: "unknown_insight_key" }, { status: 422 });
      }),
    );
    const qc = makeClient();
    const { result } = renderHook(() => ({ q: useInsights(), m: useRejectInsight() }), {
      wrapper: wrapperFor(qc),
    });
    await waitFor(() => expect(result.current.q.data?.insights).toHaveLength(3));

    const history: string[][] = [];
    qc.getQueryCache().subscribe(() => {
      const keys = qc.getQueryData<InsightList>(["insights"])?.insights.map((i) => i.key);
      if (keys) history.push(keys);
    });
    act(() => result.current.m.mutate("b:anger"));
    await waitFor(() => expect(history.at(-1)).toEqual(["a:sadness", "c:sadness"]));
    release();
    await waitFor(() => expect(result.current.m.isError).toBe(true));
    // Rolled back to the original index (and the refetch agrees).
    const removedAt = history.findIndex((k) => k.length === 2);
    expect(history.slice(removedAt).some((k) => k.join() === KEYS.join())).toBe(true);
    expect(qc.getQueryData<InsightList>(["insights"])?.insights.map((i) => i.key)).toEqual(KEYS);
  });

  it("keeps the card removed after the refetch when the request succeeds", async () => {
    serveInsights(() => {
      list = { ...list, insights: list.insights.filter((i) => i.key !== "a:sadness") };
      return HttpResponse.json({ key: "a:sadness", status: "rejected" });
    });
    const qc = makeClient();
    const { result } = renderHook(() => ({ q: useInsights(), m: useRejectInsight() }), {
      wrapper: wrapperFor(qc),
    });
    await waitFor(() => expect(result.current.q.data?.insights).toHaveLength(3));
    act(() => result.current.m.mutate("a:sadness"));
    await waitFor(() => expect(result.current.m.isSuccess).toBe(true));
    await waitFor(() =>
      expect(result.current.q.data?.insights.map((i) => i.key)).toEqual([
        "b:anger",
        "c:sadness",
      ]),
    );
  });
});

describe("useCrisisResources", () => {
  const res = (name: string) => ({
    id: name,
    name,
    phone: null,
    url: null,
    notes: null,
    country_code: null,
    language: null,
  });

  it("returns cached data first, then refreshes it and the cache", async () => {
    localStorage.setItem(
      CRISIS_CACHE_KEY,
      JSON.stringify({ savedAt: "2025-01-01T00:00:00Z", resources: [res("old")] }),
    );
    server.use(
      http.get("*/v1/crisis-resources", () => HttpResponse.json({ resources: [res("new")] })),
    );
    const { result } = renderHook(() => useCrisisResources(), {
      wrapper: wrapperFor(makeClient()),
    });
    expect(result.current.data?.resources[0].name).toBe("old");
    await waitFor(() => expect(result.current.data?.resources[0].name).toBe("new"));
    const stored = JSON.parse(localStorage.getItem(CRISIS_CACHE_KEY) ?? "{}");
    expect(stored.resources[0].name).toBe("new");
    expect(typeof stored.savedAt).toBe("string");
  });

  it("keeps cached help when the request fails", async () => {
    localStorage.setItem(
      CRISIS_CACHE_KEY,
      JSON.stringify({ savedAt: "2025-01-01T00:00:00Z", resources: [res("old")] }),
    );
    server.use(http.get("*/v1/crisis-resources", () => HttpResponse.error()));
    const { result } = renderHook(() => useCrisisResources(), {
      wrapper: wrapperFor(makeClient()),
    });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 6000 });
    expect(result.current.data?.resources[0].name).toBe("old");
  });

  it("ignores invalid cache JSON", async () => {
    localStorage.setItem(CRISIS_CACHE_KEY, "{not json");
    server.use(
      http.get("*/v1/crisis-resources", () => HttpResponse.json({ resources: [res("new")] })),
    );
    const { result } = renderHook(() => useCrisisResources(), {
      wrapper: wrapperFor(makeClient()),
    });
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.resources[0].name).toBe("new"));
  });
});

describe("storage and chat", () => {
  it("writes no localStorage key other than the crisis cache", async () => {
    list = { insights: [insight("a:sadness")], policy_version: "p1" };
    serveInsights(() => HttpResponse.json({ key: "a:sadness", status: "rejected" }));
    server.use(
      http.get("*/v1/crisis-resources", () => HttpResponse.json({ resources: [] })),
    );
    const { result } = renderHook(
      () => ({ q: useInsights(), m: useRejectInsight(), c: useCrisisResources() }),
      { wrapper: wrapperFor(makeClient()) },
    );
    await waitFor(() => expect(result.current.c.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.q.isSuccess).toBe(true));
    act(() => result.current.m.mutate("a:sadness"));
    await waitFor(() => expect(result.current.m.isSuccess).toBe(true));
    const keys = Object.keys(localStorage);
    expect(keys.filter((k) => k !== CRISIS_CACHE_KEY)).toEqual([]);
  });

  it("sends dismissed_insights from the argument", async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post("*/v1/chat", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({});
      }),
    );
    const { result } = renderHook(() => useSendChat(), { wrapper: wrapperFor(makeClient()) });
    await act(() =>
      result.current.mutateAsync({ message: "hi", history: [], dismissedInsights: ["a:sadness"] }),
    );
    await act(() => result.current.mutateAsync({ message: "hi", history: [] }));
    expect(bodies[0].dismissed_insights).toEqual(["a:sadness"]);
    expect(bodies[1].dismissed_insights).toEqual([]);
  });
});
