# Implementation Plan: Free LLM Provider (Roadmap Step 1)

## Overview

Make chat replies work on free tools by adding Cloudflare Workers AI as the primary provider and keeping OpenRouter free models as fallback. Read `requirements.md` in this folder first. Work from `D:\MindMate FYP Project`. Drive C: is full: in every shell command set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'`, and run pytest with `--basetemp=D:\mm-dev\pytest-tmp`. Multi-line `python -c` is rejected by the shell checker; write helper scripts to `D:\mm-dev\tmp\` and delete them afterwards. Tests must not call the network or any LLM.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 1, "tasks": ["1"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3"] }
  ]
}
```

## Tasks

- [x] 1. Cloudflare provider, provider chain, settings (offline, mocked)
  - Add `mindmate/backend/app/llm/cloudflare.py` with `make_cloudflare_provider(*, account_id, api_token, timeout_seconds, transport=None)` mirroring `app/llm/openrouter.py`: POST `https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions`, body `{"model", "messages": [{"role": "user", "content": prompt}], "max_tokens": 350, "temperature": 0.7}`, Bearer token; return stripped `choices[0].message.content`; raise a `ProviderError` subclass marked retryable for 429, 5xx and timeouts, non-retryable for 401/403/400; never include headers or the token in messages; set `provider.last_model`.
  - Add a small chain helper (for example `app/llm/chain.py: make_chain_provider([(name, provider, model), ...])`) that tries each provider in order, moves on only for retryable errors, records `last_model` as `"<name>:<model>"`, and raises one `ProviderError` listing status codes (no content) when all fail.
  - Extend `app/config.py: LlmSettings` with optional `cloudflare_account_id`, `cloudflare_api_token` (SecretStr), `cloudflare_llm_model` (default `@cf/google/gemma-4-26b-a4b-it`); remove `baidu/ernie-5.5-flash-preview:free` from the OpenRouter fallback default and add `z-ai/glm-5.3:free`.
  - Update `app/api/chat.py: get_gateway()` to build the chain: Cloudflare first if both Cloudflare values are set, then OpenRouter if its key is set; return None if neither. Keep the gateway's PII masking, timeout and retry unchanged; keep retries low so one chat turn makes at most a handful of upstream calls.
  - Add names (no values) to the root `.env.example`.
  - Tests (new `tests/test_cloudflare_provider.py`, `tests/test_llm_chain.py`, plus updates where defaults are asserted): success path, 429 moves to the next provider, 401 stops, timeout moves on, token never in error text, `get_gateway()` with each credential combination (use monkeypatched env and `_env_file=None` style isolation so the developer's real `.env` cannot leak into tests), provenance shows the answering provider. All with `httpx.MockTransport`.
  - Verification: full backend `pytest -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp` (baseline 270 passed) and `ruff check --no-cache .`.
  - Requirements: LP1, LP2, LP3

- [x] 2. Decision record
  - Write `mindmate/docs/decisions/0003-free-llm-providers.md`: decision, evidence (the probe results and counters in requirements.md), Cloudflare free limits and privacy terms with links to the official pages, model licence (confirm Gemma 4 licence from the official model card; mark UNVERIFIED if not confirmed), rejected options with reasons, per-turn Neuron estimate clearly marked as an estimate, and what remains UNVERIFIED (Roman Urdu reply quality, per-minute limits).
  - Update `mindmate/docs/decisions/0001-llm-provider.md` with a one-line pointer to 0003 (do not rewrite history).
  - Requirements: LP4

- [ ] 3. Live verification (after the owner adds Cloudflare credentials)
  - With the owner's go-ahead: one test call per configured provider with a fixed sentence; then `python tools/dialogue_scenarios.py --real`; record per-scenario results, which provider answered, latency, and failures in `mindmate/docs/eval_reports/llm_live_check.md` (metrics and fixed test inputs only, no user data).
  - Requirements: LP5

## Notes

- Do not change the safety package, the validator, the persona, or the orchestrator's decision logic.
- If any Cloudflare API detail differs from the official docs at run time, stop and report it rather than guessing.