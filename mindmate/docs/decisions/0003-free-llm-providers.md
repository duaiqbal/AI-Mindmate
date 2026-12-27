# 0003 — Free LLM providers: Cloudflare Workers AI first, OpenRouter free as fallback

Status: accepted. Date: 2026-12-27. Extends 0001 (see "Superseded in part" there).

## Context

The owners require free tools only. The OpenRouter free chain from 0001 stopped working.
Probe on 2026-12 (one fixed test sentence per model, through the project's own provider code,
`provider.data_collection = "deny"`):

| Model | Result |
|---|---|
| `google/gemma-4-31b-it:free` | HTTP 429 |
| `google/gemma-4-26b-a4b-it:free` | HTTP 429 |
| `z-ai/glm-5.3:free` | HTTP 429 |
| `prime-intellect/intellect-4:free` | HTTP 404 |
| `nvidia/nemotron-3.5-lightning:free` | HTTP 404 |

- The 429 for Gemma 4 31B names the provider "Google AI Studio" and says the free model is
  temporarily rate-limited upstream (paraphrased). It also occurred with the privacy filter removed
  (diagnostic call only; the app keeps the filter on).
- The two 404s most likely mean no free endpoint meets the privacy filter. This is an inference, not confirmed.
- `baidu/ernie-5.5-flash-preview:free` is no longer in OpenRouter's public model list, which explains its earlier 404.
- `GET /api/v1/key` for the project key: `is_free_tier: true`, free-model daily requests used 0 of 50
  (50 remaining). The failures were shared upstream capacity, not our quota.
- [OpenRouter limits](https://openrouter.ai/docs/api/reference/limits) (rephrased): free variants allow 20 requests
  per minute and 50 per day with under 10 credits purchased, 1000 per day with at least 10. A 429 can come
  from OpenRouter or from the upstream provider. Suggested fixes: buy credits, use the paid variant, add fallback models.

## Decision

1. **Primary:** Cloudflare Workers AI, `@cf/google/gemma-4-26b-a4b-it` (OpenAI-compatible endpoint).
2. **Fallback:** OpenRouter free chain: `google/gemma-4-31b-it:free`, then `google/gemma-4-26b-a4b-it:free`,
   then `z-ai/glm-5.3:free`. ERNIE removed. `data_collection: "deny"` stays on.
3. **Last resort:** the existing safe reply templates (no LLM).

Implementation: `backend/app/llm/cloudflare.py` (`make_cloudflare_provider`), `backend/app/llm/chain.py`
(`make_chain_provider`), `get_gateway()` in `backend/app/api/chat.py`. The chain is Cloudflare (only if both
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set), then OpenRouter (if `OPENROUTER_API_KEY` is set),
else no gateway. Provenance records the answering provider as `"<provider>:<model>"`.
Worst case per chat turn with defaults: 2 gateway attempts x (1 Cloudflare + 3 OpenRouter models) = 8 upstream
calls; a turn answered by Cloudflare makes 1. Backend tests: 299 passed, ruff clean.

## Privacy and data handling

- Cloudflare ([data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/), rephrased): zero data
  retention for standard inference that does not use a stateful feature; no training on Customer Content;
  operational metadata (model ids, timestamps, sizes, token or Neuron counts, latency, status codes) may be kept
  and does not include Customer Content; third-party models stay under their own licences.
- OpenRouter: every request sets `provider.data_collection = "deny"`.
- The gateway is the only path to any provider, receives only PII-masked text, and has no tool access.
- The crisis path never calls an LLM (unchanged).

## Limits and cost

- Cloudflare ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), rephrased): 10,000 Neurons per
  day free on Workers Free and Paid, reset 00:00 UTC. Beyond that needs Workers Paid at $0.011 per 1,000 Neurons.
  Some models need a paid billing method (GLM-5.2, GLM-5.3, GLM-5.3-flash, Kimi K2.6 and K2.7-code, several DeepSeek v4
  variants, Inkling 2 small). Gemma 4 26B is listed at 9,091 Neurons per million input tokens and 27,273 per
  million output tokens ($0.100 and $0.300 per million).
- OpenAI compatibility ([docs](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/)):
  `POST https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions` with a Bearer API token.
- **Estimate, not a measurement:** a turn is about 1,500 input tokens (rules, act guidance, last 10 turns) plus up
  to 350 output tokens. 1,500 x 9,091 / 1e6 + 350 x 27,273 / 1e6 is about 23 Neurons per turn, so roughly 400+
  turns per day inside the free allocation. Real usage must be read from Cloudflare's dashboard.
- OpenRouter free limits: see Context.

## Model licences

- `google/gemma-4-31b-it`: Apache 2.0 (Hugging Face model card; recorded in 0001, re-read 2026-12-27 via the
  Hugging Face API `license` field).
- `google/gemma-4-26b-a4b-it`: Apache 2.0, from the Hugging Face API `cardData.license` and `license:apache-2.0`
  tag for https://huggingface.co/google/gemma-4-26b-a4b-it, read 2026-12-27.
- `z-ai/glm-5.3`: **UNVERIFIED.** The Hugging Face repo `zai-org/GLM-5.3` shows `license: other`, but I did not
  confirm it is the weights OpenRouter serves, and the "other" terms were not read.

## Rejected options

| Option | Reason | Source |
|---|---|---|
| Groq | Ruled out by the project owners | 0001 |
| Gemini free tier | Free-tier content may be used to improve Google products; not open-weight | 0001 |
| Hugging Face Inference Providers | No free monthly credits for free accounts | 0001 |
| Local Ollama | Conflicts with the no-local-LLM-weights rule; too slow on the CPU-only laptop | 0001, `tech.md` |
| Cerebras | Third-party sources report the no-card free tier ended in 2026. Reported, not verified on Cerebras's own pages | third-party reports |
| `openrouter/free` router as primary | OpenRouter's docs say it picks a random free model you cannot control, which breaks reproducibility. May be considered later as a last fallback | OpenRouter docs |
| Paid OpenRouter `google/gemma-4-31b-it` | Owner chose free tools only. Public list price was about $0.069 per million input and $0.116 per million output tokens (about $0.00014 per turn, estimate) | OpenRouter models list |

## Configuration (names only; values live in `backend/.env`, never committed)

`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_LLM_MODEL`, `OPENROUTER_API_KEY`,
`LLM_MODEL_NAME`, `LLM_FALLBACK_MODELS`.

## Consequences and risks

- Free tiers can change without notice; re-check limits before the defence.
- A Cloudflare account and API token are required before the primary path works.
- Roman Urdu reply quality on Gemma 4 26B is unmeasured; report it separately from English.
- Shared upstream capacity on OpenRouter free models can fail at any time. The templates are the safety net.

## UNVERIFIED

- Roman Urdu reply quality of `@cf/google/gemma-4-26b-a4b-it`.
- Per-minute rate limits for Workers AI text generation (not checked).
- The ~23 Neurons per turn figure and the 400+ turns per day (estimate only).
- GLM-5.3 licence terms.
- Cerebras free-tier status (third-party reports only).
- Why `intellect-4` and `nemotron-3.5-lightning` returned 404 (inferred).
- Whether failed (429) OpenRouter attempts count toward its daily free limit.

## Next step

Task 3: live check after the owner adds Cloudflare credentials. Make one test call, then run the 16-scenario
real run and record the results.
