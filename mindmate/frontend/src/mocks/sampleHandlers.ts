import { http, HttpResponse } from "msw";

import { handlers as baseHandlers } from "./handlers";
import {
  NOT_ENOUGH_TREND,
  SAMPLE_POLICY_VERSION,
  sampleCrisisReply,
  sampleInsightReply,
  sampleNeutralReply,
  sampleRisingTrends,
} from "./fixtures";

/*
  Screenshot-mode handlers. The scene comes from the page URL (?scene=...) and is
  read once when the handlers are created. /v1/chat IS mocked here.
*/

export const SCENES = ["insight", "crisis", "empty", "trend"] as const;
export type Scene = (typeof SCENES)[number];

export function readScene(search: string): Scene | null {
  const value = new URLSearchParams(search).get("scene");
  return (SCENES as readonly string[]).includes(value ?? "") ? (value as Scene) : null;
}

export function createSampleHandlers(search: string = globalThis.location?.search ?? "") {
  const scene = readScene(search);

  const chat = http.post("*/v1/chat", () => {
    if (scene === "insight") return HttpResponse.json(sampleInsightReply());
    if (scene === "crisis") return HttpResponse.json(sampleCrisisReply());
    return HttpResponse.json(sampleNeutralReply());
  });

  const opener = http.post("*/v1/chat/opener", () =>
    HttpResponse.json({ opener: null, language: "en", seeds_version: "SAMPLE", source: "none" }),
  );

  const windowDays = (request: Request) => {
    const raw = Number(new URL(request.url).searchParams.get("window_days"));
    return Number.isInteger(raw) && raw > 0 ? raw : 7;
  };

  const scenic =
    scene === "trend"
      ? [
          http.get("*/v1/mood/trends", ({ request }) =>
            HttpResponse.json(sampleRisingTrends(windowDays(request))),
          ),
        ]
      : scene === "empty"
      ? [
          http.get("*/v1/insights", () =>
            HttpResponse.json({ insights: [], policy_version: SAMPLE_POLICY_VERSION }),
          ),
          http.get("*/v1/mood/trends", ({ request }) => {
            const raw = Number(new URL(request.url).searchParams.get("window_days"));
            return HttpResponse.json({
              window_days: Number.isInteger(raw) && raw > 0 ? raw : 7,
              points: [],
              trend: NOT_ENOUGH_TREND,
            });
          }),
        ]
      : [];

  return [chat, opener, ...scenic, ...baseHandlers];
}
