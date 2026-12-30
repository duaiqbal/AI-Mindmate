import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setupServer } from "msw/node";

import { ENDPOINTS, type EndpointKey } from "../endpoints";
import type { ExportBundle } from "../types";
import { handlers } from "../../mocks/handlers";
import { createSampleHandlers } from "../../mocks/sampleHandlers";
import {
  NOT_ENOUGH_TREND,
  PLACEHOLDER_RESOURCE,
  SAMPLE_INSIGHTS,
  SAMPLE_POLICY_VERSION,
  sampleCrisisReply,
  sampleInsightReply,
  sampleNeutralReply,
} from "../../mocks/fixtures";
import contractJson from "./openapi.json";
import {
  findOperation,
  requestSchema,
  responseSchema,
  validate,
  type Contract,
  type Schema,
} from "./validate";

const contract = contractJson as unknown as Contract;
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const UUID = "00000000-0000-4000-8000-000000000001";

// Methods the frontend uses for each ENDPOINTS entry. A new key must be added here.
const METHODS: Record<EndpointKey, string[]> = {
  CHAT: ["post"],
  OPENERS: ["post"],
  CONSENT: ["get", "post"],
  MOOD: ["post"],
  MOOD_ENTRIES: ["get"],
  MOOD_TRENDS: ["get"],
  MEMORY: ["get", "post"],
  INSIGHTS: ["get"],
  INSIGHTS_CORRECTION: ["post"],
  CRISIS_RESOURCES: ["get"],
  EXPORT: ["get"],
  ACCOUNT: ["delete"],
};

describe("endpoint table", () => {
  it("lists a method for every ENDPOINTS key", () => {
    expect(Object.keys(METHODS).sort()).toEqual(Object.keys(ENDPOINTS).sort());
  });

  for (const key of Object.keys(ENDPOINTS) as EndpointKey[]) {
    for (const method of METHODS[key]) {
      it(`${method.toUpperCase()} ${ENDPOINTS[key]} (${key}) exists in the contract`, () => {
        expect(findOperation(contract, method, ENDPOINTS[key]), `${key} ${ENDPOINTS[key]}`).toBeDefined();
      });
    }
  }
});

// ---- Mock responses ----

interface Call {
  method: string;
  path: string;
  body?: unknown;
  status: number;
}

const calls: Call[] = [
  { method: "GET", path: ENDPOINTS.CONSENT, status: 200 },
  { method: "POST", path: ENDPOINTS.CONSENT, body: { consent_type: "data_processing" }, status: 201 },
  { method: "POST", path: ENDPOINTS.MOOD, body: { mood: 3, note: "SAMPLE" }, status: 201 },
  { method: "GET", path: `${ENDPOINTS.MOOD_TRENDS}?window_days=7`, status: 200 },
  { method: "GET", path: ENDPOINTS.MOOD_ENTRIES, status: 200 },
  { method: "GET", path: ENDPOINTS.INSIGHTS, status: 200 },
  { method: "POST", path: "/v1/insights/sample_work%3Asadness/correction", body: {}, status: 200 },
  { method: "POST", path: "/v1/insights/nokey/correction", body: {}, status: 422 },
  { method: "GET", path: ENDPOINTS.MEMORY, status: 200 },
  { method: "POST", path: ENDPOINTS.MEMORY, body: { content: "SAMPLE" }, status: 201 },
  { method: "PATCH", path: `/v1/memory/${UUID}`, body: { content: "SAMPLE" }, status: 200 },
  { method: "DELETE", path: `/v1/memory/${UUID}`, status: 204 },
  { method: "GET", path: ENDPOINTS.EXPORT, status: 200 },
  { method: "DELETE", path: ENDPOINTS.ACCOUNT, status: 204 },
  { method: "GET", path: ENDPOINTS.CRISIS_RESOURCES, status: 200 },
];

// Chat and opener are served by the real backend in the base set (passthrough).
const sampleOnly: Call[] = [
  {
    method: "POST",
    path: ENDPOINTS.CHAT,
    body: { message: "hi", history: [], dismissed_insights: [] },
    status: 200,
  },
  { method: "POST", path: ENDPOINTS.OPENERS, body: { language: "en" }, status: 200 },
];

async function exercise(call: Call): Promise<string[]> {
  const res = await fetch(`http://localhost${call.path}`, {
    method: call.method,
    headers: { "Content-Type": "application/json" },
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
  });
  const label = `${call.method} ${call.path}`;
  const problems: string[] = [];
  if (res.status !== call.status) problems.push(`${label}: status ${res.status}, expected ${call.status}`);
  const op = findOperation(contract, call.method, call.path);
  if (!op) return [`${label}: no such operation`];

  if (call.body !== undefined) {
    const rs = requestSchema(op);
    if (!rs) problems.push(`${label}: contract has no request body`);
    else for (const e of validate(contract, rs, call.body)) problems.push(`${label} request ${e.path} ${e.kind}: ${e.message}`);
  }

  if (res.status === 204) {
    if (!op.responses?.["204"]) problems.push(`${label}: contract has no 204`);
    return problems;
  }
  const json = await res.json();
  if (res.status === 422) {
    // HTTPException style: {"detail": "<code>"}
    if (typeof (json as { detail?: unknown }).detail !== "string") problems.push(`${label}: detail is not a string`);
    return problems;
  }
  const schema = responseSchema(op, res.status);
  if (!schema) problems.push(`${label}: contract has no ${res.status} JSON response`);
  else for (const e of validate(contract, schema, json)) problems.push(`${label} response ${e.path} ${e.kind}: ${e.message}`);
  return problems;
}

describe("base handlers match the contract", () => {
  const server = setupServer(...handlers);
  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterAll(() => server.close());

  it("every response and request body validates", async () => {
    const problems: string[] = [];
    for (const call of calls) problems.push(...(await exercise(call)));
    expect(problems).toEqual([]);
  });
});

describe.each([["", "default"], ["?scene=insight", "insight"], ["?scene=crisis", "crisis"], ["?scene=empty", "empty"]])(
  "sample handlers (%s) match the contract",
  (search) => {
    const server = setupServer(...createSampleHandlers(search));
    beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
    afterAll(() => server.close());

    it("every response and request body validates", async () => {
      const problems: string[] = [];
      for (const call of [...calls, ...sampleOnly]) problems.push(...(await exercise(call)));
      expect(problems).toEqual([]);
    });
  },
);

describe("fixtures match the contract", () => {
  const check = (schemaName: string, value: unknown) => validate(contract, ref(schemaName), value);

  it("chat replies", () => {
    expect(check("ChatResponse", sampleNeutralReply())).toEqual([]);
    expect(check("ChatResponse", sampleInsightReply())).toEqual([]);
    expect(check("ChatResponse", sampleCrisisReply())).toEqual([]);
  });

  it("insights, crisis resource and trend", () => {
    expect(check("InsightListResponse", { insights: SAMPLE_INSIGHTS, policy_version: SAMPLE_POLICY_VERSION })).toEqual([]);
    expect(check("CrisisResourceOut", PLACEHOLDER_RESOURCE)).toEqual([]);
    expect(check("TrendResultOut", NOT_ENOUGH_TREND)).toEqual([]);
  });
});

describe("export bundle", () => {
  it("ExportBundle keys equal x-mindmate-export-keys", () => {
    // Record<keyof ExportBundle, true>: tsc fails if the type gains or loses a key.
    const keys: Record<keyof ExportBundle, true> = {
      user_id: true,
      exported_at: true,
      profile: true,
      consents: true,
      conversations: true,
      messages: true,
      analyses: true,
      moods: true,
      memory: true,
      evidence_items: true,
      insight_corrections: true,
    };
    expect(Object.keys(keys).sort()).toEqual(contract["x-mindmate-export-keys"]);
  });

  it("the export mock returns exactly those keys", async () => {
    const server = setupServer(...handlers);
    server.listen({ onUnhandledRequest: "error" });
    try {
      const body = (await (await fetch(`http://localhost${ENDPOINTS.EXPORT}`)).json()) as object;
      expect(Object.keys(body).sort()).toEqual(contract["x-mindmate-export-keys"]);
    } finally {
      server.close();
    }
  });
});

describe("validator", () => {
  const valid = { id: UUID, mood: 3, note: null, created_at: "1970-01-01T00:00:00Z" };
  const kinds = (value: unknown, schema: Schema = ref("MoodEntry")) =>
    validate(contract, schema, value).map((e) => `${e.path}:${e.kind}`);

  it("accepts a conforming object", () => {
    expect(kinds(valid)).toEqual([]);
  });

  it("reports missing, unexpected, type, format, enum and ref errors with paths", () => {
    const noMood: Record<string, unknown> = { ...valid };
    delete noMood.mood;
    expect(kinds(noMood)).toEqual(["$.mood:missing"]);
    expect(kinds({ ...valid, extra: 1 })).toEqual(["$.extra:unexpected"]);
    expect(kinds({ ...valid, mood: "3" })).toEqual(["$.mood:type"]);
    expect(kinds({ ...valid, mood: 3.5 })).toEqual(["$.mood:type"]);
    expect(kinds({ ...valid, created_at: "yesterday" })).toEqual(["$.created_at:format"]);
    expect(kinds({ ...NOT_ENOUGH_TREND, label: "sideways" }, ref("TrendResultOut"))).toEqual(["$.label:enum"]);
    expect(kinds({}, ref("NoSuchSchema"))).toEqual(["$:ref"]);
  });

  it("checks array items and nullable anyOf", () => {
    expect(kinds({ items: [valid, { ...valid, mood: null }] }, ref("MoodEntryList"))).toEqual(["$.items[1].mood:type"]);
    expect(kinds({ ...NOT_ENOUGH_TREND, min_n: null }, ref("TrendResultOut"))).toEqual([]);
  });

  it("supports const and allOf", () => {
    expect(validate(contract, { const: "a" }, "b")[0].kind).toBe("enum");
    const all: Schema = { allOf: [{ properties: { a: { type: "string" } }, required: ["a"] }, { properties: { b: { type: "integer" } } }] };
    expect(validate(contract, all, { a: "x", b: 1 })).toEqual([]);
    const errs = validate(contract, all, { a: "x", c: 1 });
    expect(errs.length).toBeGreaterThan(0);
    expect(errs.every((e) => e.kind === "unexpected" && e.path === "$.c")).toBe(true);
  });
});
