// @vitest-environment node
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { devHandlers } from "./devHandlers";
import {
  PLACEHOLDER_RESOURCE,
  SAMPLE_CRISIS,
  SAMPLE_INSIGHTS,
  sampleCrisisReply,
  sampleInsightReply,
  sampleNeutralReply,
} from "./fixtures";
import { createSampleHandlers, readScene } from "./sampleHandlers";
import { server } from "./server";

const BASE = "http://localhost/v1";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("v1 mock API handlers", () => {
  it("POST /chat passes through to a real server; other endpoints stay mocked", async () => {
    // A tiny real HTTP server stands in for the FastAPI backend.
    let hits = 0;
    const real = createServer((_req, res) => {
      hits += 1;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ reply: "from-real-server" }));
    });
    await new Promise<void>((ok) => real.listen(0, "127.0.0.1", ok));
    const { port } = real.address() as AddressInfo;
    const origin = `http://127.0.0.1:${port}`;
    try {
      const chat = await fetch(`${origin}/v1/chat`, { method: "POST" });
      expect(await chat.json()).toEqual({ reply: "from-real-server" });
      expect(hits).toBe(1);

      const opener = await fetch(`${origin}/v1/chat/opener`, { method: "POST" });
      expect(await opener.json()).toEqual({ reply: "from-real-server" });
      expect(hits).toBe(2);

      const mood = await fetch(`${origin}/v1/mood`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood: 3 }),
      });
      expect(mood.status).toBe(201);
      expect(hits).toBe(2); // mood was answered by the mock, not the server
    } finally {
      await new Promise((ok) => real.close(ok));
    }
  });

  const JSON_HEADERS = { "Content-Type": "application/json" };

  it("POST /mood returns 201 with id, mood, note and created_at", async () => {
    const res = await fetch(`${BASE}/mood`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ mood: 4 }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["created_at", "id", "mood", "note"]);
    expect(body.mood).toBe(4);
    expect(body.note).toBeNull();
  });

  it("GET /mood/trends returns window_days + points array", async () => {
    const res = await fetch(`${BASE}/mood/trends?window_days=7`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.window_days).toBe(7);
    expect(Array.isArray(body.points)).toBe(true);
  });

  it("GET /memory returns items array", async () => {
    const res = await fetch(`${BASE}/memory`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.items)).toBe(true);
  });

  it("POST /memory returns 201 with the item", async () => {
    const res = await fetch(`${BASE}/memory`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ content: "likes tea" }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["content", "created_at", "id", "updated_at"]);
    expect(body.content).toBe("likes tea");
  });

  it("PATCH /memory/:id returns the updated item", async () => {
    const res = await fetch(`${BASE}/memory/abc`, {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ content: "new text" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe("abc");
    expect(body.content).toBe("new text");
  });

  it("DELETE /memory/:id returns 204", async () => {
    const res = await fetch(`${BASE}/memory/abc`, { method: "DELETE" });
    expect(res.status).toBe(204);
  });

  it("GET /export returns the export bundle shape", async () => {
    const res = await fetch(`${BASE}/export`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(
      [
        "analyses",
        "consents",
        "conversations",
        "evidence_items",
        "exported_at",
        "insight_corrections",
        "memory",
        "messages",
        "moods",
        "profile",
        "user_id",
      ].sort(),
    );
  });

  it("DELETE /account returns 204", async () => {
    const res = await fetch(`${BASE}/account`, { method: "DELETE" });
    expect(res.status).toBe(204);
  });
  it("GET /crisis-resources returns one PLACEHOLDER with no phone, url or digits", async () => {
    const res = await fetch(`${BASE}/crisis-resources`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.resources).toHaveLength(1);
    const r = body.resources[0];
    expect(r.name.startsWith("PLACEHOLDER")).toBe(true);
    expect(r.phone).toBeNull();
    expect(r.url).toBeNull();
    expect(r.notes).toContain("crisis_resources");
    expect(JSON.stringify(r)).not.toMatch(/\d{3,}/);
    expect(JSON.stringify(r)).not.toMatch(/https?:/);
  });

  it("GET /insights returns two SAMPLE insights with evidence", async () => {
    const res = await fetch(`${BASE}/insights`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.policy_version).toBe("SAMPLE-policy");
    expect(body.insights).toHaveLength(2);
    for (const i of body.insights) {
      expect(Object.keys(i).sort()).toEqual(
        ["emotion", "evidence", "key", "n_topic_days", "pi", "question", "topic"].sort(),
      );
      expect(i.question.startsWith("SAMPLE")).toBe(true);
      expect(i.evidence.length).toBeGreaterThan(0);
      for (const e of i.evidence) {
        expect(Object.keys(e).sort()).toEqual(["day", "snippet"]);
        expect(e.snippet.startsWith("SAMPLE")).toBe(true);
        expect(e.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("POST /insights/:key/correction: 200 for a keyed insight, 422 without a colon", async () => {
    const ok = await fetch(`${BASE}/insights/${encodeURIComponent("work:sadness")}/correction`, {
      method: "POST",
    });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ key: "work:sadness", status: "rejected" });

    const bad = await fetch(`${BASE}/insights/nocolon/correction`, { method: "POST" });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ detail: "unknown_insight_key" });
  });

  it("GET /mood/entries returns an items list", async () => {
    const res = await fetch(`${BASE}/mood/entries`);
    expect(res.status).toBe(200);
    expect(Array.isArray((await res.json()).items)).toBe(true);
  });

  it("GET /mood/trends carries a not_enough_evidence trend object", async () => {
    const body = await (await fetch(`${BASE}/mood/trends`)).json();
    expect(body.trend.label).toBe("not_enough_evidence");
    expect(Object.keys(body.trend)).toEqual(
      expect.arrayContaining(["n", "s", "z", "p", "sen_slope", "policy_version"]),
    );
  });
});

describe("sample and dev handler sets", () => {
  const chat = (message: string) =>
    fetch(`${BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history: [] }),
    });

  it("sample scenes: insight, crisis and empty", async () => {
    server.use(...createSampleHandlers("?scene=insight"));
    const insight = await (await chat("hi")).json();
    expect(insight.is_crisis).toBe(false);
    expect(insight.insights).toHaveLength(1);
    expect(insight.reply.startsWith("SAMPLE")).toBe(true);

    server.use(...createSampleHandlers("?scene=crisis"));
    const crisis = await (await chat("hi")).json();
    expect(crisis.is_crisis).toBe(true);
    expect(crisis.crisis.message).toBe("SAMPLE fixed message (the real text comes from the backend)");
    expect(crisis.crisis.resources).toHaveLength(1);
    expect(crisis.crisis.resources[0].name.startsWith("PLACEHOLDER")).toBe(true);
    expect(crisis.crisis.resources[0].phone).toBeNull();

    server.use(...createSampleHandlers("?scene=empty"));
    expect((await (await fetch(`${BASE}/insights`)).json()).insights).toEqual([]);
    expect((await (await fetch(`${BASE}/mood/trends`)).json()).trend.label).toBe(
      "not_enough_evidence",
    );
  });

  it("sample scene trend: nine SAMPLE days with a rising trend", async () => {
    server.use(...createSampleHandlers("?scene=trend"));
    const body = await (await fetch(`${BASE}/mood/trends?window_days=30`)).json();
    expect(body.points).toHaveLength(9);
    expect(body.trend.label).toBe("rising");
    expect(readScene("?scene=trend")).toBe("trend");
  });

  it("readScene ignores unknown scenes", () => {
    expect(readScene("?scene=nope")).toBeNull();
    expect(readScene("")).toBeNull();
    expect(readScene("?scene=empty")).toBe("empty");
  });

  it("dev handlers answer the two triggers and pass other messages through", async () => {
    server.use(...devHandlers);
    const insight = await (await chat("  /Sample-Insight ")).json();
    expect(insight.insights).toHaveLength(1);
    const crisis = await (await chat("/sample-crisis")).json();
    expect(crisis.is_crisis).toBe(true);
    expect(crisis.conversation_id).toBeUndefined();

    const real = createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ reply: "from-real-server" }));
    });
    await new Promise<void>((ok) => real.listen(0, "127.0.0.1", ok));
    const { port } = real.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello", history: [] }),
      });
      expect(await res.json()).toEqual({ reply: "from-real-server" });
    } finally {
      await new Promise((ok) => real.close(ok));
    }
  });

  it("every sample free-text string starts with SAMPLE or PLACEHOLDER", () => {
    const texts: string[] = [];
    for (const i of SAMPLE_INSIGHTS) {
      texts.push(i.question, ...i.evidence.map((e) => e.snippet));
    }
    texts.push(
      sampleInsightReply().reply,
      sampleInsightReply().insights[0].question,
      ...sampleInsightReply().insights[0].evidence,
      sampleNeutralReply().reply,
      sampleCrisisReply().reply,
      SAMPLE_CRISIS.message,
    );
    for (const t of texts) expect(t).toMatch(/^SAMPLE/);
    expect(PLACEHOLDER_RESOURCE.name).toMatch(/^PLACEHOLDER/);
    expect(PLACEHOLDER_RESOURCE.notes).toMatch(/^PLACEHOLDER/);
  });
});