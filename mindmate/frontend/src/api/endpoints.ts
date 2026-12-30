/**
 * All backend API paths used by the frontend.
 * Design reference: .kiro/specs/frontend-experience/design.md "API layer"
 *
 * String literals only — no template strings — so each path is greppable.
 * Parameterised paths (e.g. /v1/insights/:key/correction) are listed as-is;
 * callers substitute the segment themselves.
 */
export const ENDPOINTS = {
  /** POST – send a user message, get a reply. */
  CHAT: "/v1/chat",

  /** POST – get an opening message from the server. */
  OPENERS: "/v1/chat/opener",

  /** GET/POST/DELETE – consent records. */
  CONSENT: "/v1/consent",

  /** POST – create a mood entry. */
  MOOD: "/v1/mood",

  /** GET – today's mood entries. */
  MOOD_ENTRIES: "/v1/mood/entries",

  /** GET – daily average trend data. */
  MOOD_TRENDS: "/v1/mood/trends",

  /** GET/POST/PUT/DELETE – memory items. */
  MEMORY: "/v1/memory",

  /** GET – list of insights (Patterns screen). */
  INSIGHTS: "/v1/insights",

  /**
   * POST – submit a correction for one insight.
   * Replace `:key` with the insight key before use.
   * Example: ENDPOINTS.INSIGHTS_CORRECTION.replace(":key", encodeURIComponent(key))
   */
  INSIGHTS_CORRECTION: "/v1/insights/:key/correction",

  /** GET – active crisis helpline resources; public, no auth required. */
  CRISIS_RESOURCES: "/v1/crisis-resources",

  /** GET – export all user data as a JSON bundle. */
  EXPORT: "/v1/export",

  /** DELETE – delete the authenticated user's account. */
  ACCOUNT: "/v1/account",
} as const;

export type EndpointKey = keyof typeof ENDPOINTS;
