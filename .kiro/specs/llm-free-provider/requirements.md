# Free LLM Provider (Roadmap Step 1) - Requirements

Owner decision: free tools only. Evidence gathered on 2026-12-2x (see `mindmate/docs/defense/MindMate_AI_Implementation_Roadmap.md` step 1):
- OpenRouter free routes failed: `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `z-ai/glm-5.3:free` returned HTTP 429 ("temporarily rate-limited upstream", Google AI Studio) with or without the privacy filter; `baidu/ernie-5.5-flash-preview:free` is no longer listed; two other free models returned 404 under `data_collection: deny`. The account's free daily counter showed 0 of 50 used, so the cause is shared upstream capacity, not our quota.
- Cloudflare Workers AI (official docs): 10,000 free Neurons per day on the Workers Free plan, reset 00:00 UTC; zero data retention for standard inference and no training on customer content; OpenAI-compatible `POST https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions`; hosts `@cf/google/gemma-4-26b-a4b-it` at 9,091 Neurons per million input tokens and 27,273 per million output tokens. Estimate: about 1,500 input + 350 output tokens per MindMate turn, about 23 Neurons per turn, roughly 400 turns per day free (estimate, UNVERIFIED in practice). Some models require a paid plan (GLM-5.x, Kimi, DeepSeek v4); Gemma 4 26B is not on that list.

## Decision
- Primary: Cloudflare Workers AI, model `@cf/google/gemma-4-26b-a4b-it` (same Gemma 4 family already chosen; licence to confirm in the decision record).
- Fallback: the existing OpenRouter free chain (Gemma 4 31B, Gemma 4 26B, GLM-5.3 free), unchanged privacy filter `data_collection: deny`. Remove the delisted ERNIE model.
- Last resort: the existing safe templates.
- Rejected: Groq (ruled out by the owners), Gemini free tier (content may be used to improve products), Cerebras (no-card free tier ended), Hugging Face Inference (no free credits), local Ollama (violates the no-local-weights rule), `openrouter/free` as primary (random model, not reproducible).

## Hard rules
- Secrets only in `mindmate/backend/.env` (never committed). New names: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_LLM_MODEL`. Add names (no values) to `.env.example`.
- The gateway stays the single path to any LLM, receives only PII-masked text, has no tools, and keeps timeout and retry ownership.
- No new dependency (httpx is already used). Never log message text or keys.
- Tests never call the network: use `httpx.MockTransport`.

## Requirements
- **LP1** A Cloudflare Workers AI provider callable with the same interface as the OpenRouter provider (`(model, prompt) -> str`, `last_model` attribute), mapping 429, 5xx and Cloudflare "capacity" errors to "try next provider" and 401/403 to a hard stop; never echoes headers or the token.
- **LP2** A provider chain: try Cloudflare first (when configured), then the OpenRouter chain (when configured), else no gateway (template). The model that answered is recorded in provenance (`llm_model_used`, plus provider name).
- **LP3** Settings: optional Cloudflare fields; `get_gateway()` builds the chain from whichever providers have credentials; defaults updated (ERNIE removed). Existing tests keep passing.
- **LP4** Decision record `docs/decisions/0003-free-llm-providers.md` with the evidence above, licences, limits, privacy terms, and what is UNVERIFIED.
- **LP5** Live verification once the owner adds Cloudflare credentials: one test call, then the 16-scenario real run, results recorded.