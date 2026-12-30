import { http, HttpResponse, passthrough } from "msw";

import { handlers as baseHandlers } from "./handlers";
import { sampleCrisisReply, sampleInsightReply } from "./fixtures";

/*
  Development handlers: base handlers, plus SAMPLE chat replies for the two
  trigger messages. Any other chat message goes to the real backend.
*/

const chatTriggers = http.post("*/v1/chat", async ({ request }) => {
  let message = "";
  try {
    const body = (await request.clone().json()) as { message?: unknown };
    if (typeof body.message === "string") message = body.message.trim().toLowerCase();
  } catch {
    return passthrough();
  }
  if (message === "/sample-insight") return HttpResponse.json(sampleInsightReply());
  if (message === "/sample-crisis") return HttpResponse.json(sampleCrisisReply());
  return passthrough();
});

export const devHandlers = [chatTriggers, ...baseHandlers];
