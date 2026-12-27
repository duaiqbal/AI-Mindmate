import { http, HttpResponse, passthrough } from "msw";

/*
  Mock API for the MindMate v1 endpoints (see design.md section 6).
  Placeholder data only. In particular, /v1/crisis-resources returns a clearly
  labelled PLACEHOLDER with NO invented phone numbers — real helplines are
  human-authored into the crisis_resources table later.

  /v1/chat is NOT mocked: it passes through to the real FastAPI backend.
  The other endpoints are mocked with the exact shapes of the real backend.
*/

const BASE = "*/v1";

export const handlers = [
  // Chat: served by the real backend.
  http.post(`${BASE}/chat`, () => passthrough()),
  http.post(`${BASE}/chat/opener`, () => passthrough()),

  // Consent: real response shapes (list and 201 record). Default is "no consent yet".
  http.get(`${BASE}/consent`, () => HttpResponse.json([])),
  http.post(`${BASE}/consent`, async ({ request }) => {
    const body = (await request.json()) as { consent_type?: string };
    return HttpResponse.json(
      {
        id: "00000000-0000-0000-0000-0000000000c1",
        consent_type: body.consent_type ?? "data_processing",
        granted_at: "1970-01-01T00:00:00Z",
        revoked_at: null,
      },
      { status: 201 },
    );
  }),
  // Mood: real shape. Returns 201 with the stored entry.
  http.post(`${BASE}/mood`, async ({ request }) => {
    const body = (await request.json()) as { mood?: number; note?: string | null };
    return HttpResponse.json(
      {
        id: "00000000-0000-0000-0000-0000000000a1",
        mood: body.mood ?? 3,
        note: body.note ?? null,
        created_at: "1970-01-01T00:00:00Z",
      },
      { status: 201 },
    );
  }),

  // Mood trends: real shape (empty by default).
  http.get(`${BASE}/mood/trends`, ({ request }) => {
    const raw = Number(new URL(request.url).searchParams.get("window_days"));
    return HttpResponse.json({ window_days: Number.isInteger(raw) && raw > 0 ? raw : 7, points: [] });
  }),

  // Memory: list, add, edit, delete (real shapes; stateless).
  http.get(`${BASE}/memory`, () => HttpResponse.json({ items: [] })),
  http.post(`${BASE}/memory`, async ({ request }) => {
    const body = (await request.json()) as { content?: string };
    return HttpResponse.json(
      {
        id: "00000000-0000-0000-0000-0000000000b1",
        content: body.content ?? "",
        created_at: "1970-01-01T00:00:00Z",
        updated_at: "1970-01-01T00:00:00Z",
      },
      { status: 201 },
    );
  }),
  http.patch(`${BASE}/memory/:id`, async ({ request, params }) => {
    const body = (await request.json()) as { content?: string };
    return HttpResponse.json({
      id: String(params.id),
      content: body.content ?? "",
      created_at: "1970-01-01T00:00:00Z",
      updated_at: "1970-01-02T00:00:00Z",
    });
  }),
  http.delete(`${BASE}/memory/:id`, () => new HttpResponse(null, { status: 204 })),

  // Export: real shape (empty bundle).
  http.get(`${BASE}/export`, () =>
    HttpResponse.json({
      user_id: "00000000-0000-0000-0000-000000000001",
      exported_at: "1970-01-01T00:00:00Z",
      profile: null,
      consents: [],
      conversations: [],
      messages: [],
      analyses: [],
      moods: [],
      memory: [],
    }),
  ),

  // Account deletion.
  http.delete(`${BASE}/account`, () => new HttpResponse(null, { status: 204 })),
  // Crisis resources: PLACEHOLDER only, no invented numbers.
  http.get(`${BASE}/crisis-resources`, () => {
    return HttpResponse.json({
      resources: [
        {
          id: "PLACEHOLDER",
          country_code: null,
          language: null,
          name: "PLACEHOLDER — human-authored helpline",
          phone: null,
          url: null,
          notes: "Populated from crisis_resources table; no numbers invented.",
          is_active: false,
        },
      ],
    });
  }),
];