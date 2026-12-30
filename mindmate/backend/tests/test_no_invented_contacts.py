"""Fake-contact scan (frontend-experience Requirement 13.9).

Fails, naming the file, if code, tests, config or lexicons contain a phone-like
digit run (7+ digits in a row) or an http(s) URL whose host is not on the
allow-list below. Helplines come from the crisis_resources table, never from files.
"""

from __future__ import annotations

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
SCAN_DIRS = ("app", "tests", "config", "lexicons")
SUFFIXES = {".py", ".yaml", ".yml", ".json", ".txt", ".csv", ".md", ".sql"}

DIGIT_RUN = re.compile(r"(?<![\w.])\d{7,}(?![\w])")
URL = re.compile(r"https?://([^\s/:\"'<>)\]]+)", re.IGNORECASE)

# Reserved, never-resolvable names: .invalid/.example/.test (RFC 2606/6761), loopback.
ALLOWED_HOST_SUFFIXES = (".invalid", ".example", ".test")
LOOPBACK_HOSTS = {"localhost", "127.0.0.1"}
# Documented service hosts already present in the repo (API endpoints, not helplines).
ALLOWED_HOSTS = {
    "supabase.co",  # Supabase project URLs in auth/settings tests
    "openrouter.ai",  # LLM provider base URL (app/config.py)
    "api.cloudflare.com",  # LLM provider base URL (app/llm/cloudflare.py)
}
# Files exempt from the scan (this file holds deliberate bad samples for the self-test).
EXEMPT_FILES = {"tests/test_no_invented_contacts.py"}
# Exact (file, digit run) pairs that are not phone numbers.
ALLOWED_DIGIT_RUNS = {
    ("tests/test_stats_hand.py", "7893600"),  # arithmetic denominator in a hand calculation
    ("tests/test_llm_gateway.py", "1234567"),  # PII-masker input; the test asserts it is masked
}
# Exact (file, host) pairs for test inputs that are not contacts.
ALLOWED_FILE_HOSTS = {
    ("tests/test_llm_gateway.py", "x.io"),  # PII-masker input; the test asserts it is masked
    ("tests/test_auth_jwt.py", "x"),  # single-label wrong issuer in a rejection test
}
# Digit runs that are never phones: compact dates (YYYYMMDD..., migration stamps).
ALLOWED_DIGIT_PATTERNS = (
    re.compile(r"^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d*$"),
)
# UUIDs (e.g. the fixed dev user id) are removed before the digit scan.
UUID = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I)


def _files():
    for d in SCAN_DIRS:
        root = BACKEND / d
        if not root.exists():
            continue
        for p in root.rglob("*"):
            if "__pycache__" in p.parts or not p.is_file() or p.suffix not in SUFFIXES:
                continue
            rel = p.relative_to(BACKEND).as_posix()
            if rel not in EXEMPT_FILES:
                yield rel, p


def _host_ok(rel: str, host: str) -> bool:
    host = host.lower().rstrip(".")
    if host in LOOPBACK_HOSTS or host.endswith(ALLOWED_HOST_SUFFIXES):
        return True
    if (rel, host) in ALLOWED_FILE_HOSTS:
        return True
    return any(host == h or host.endswith("." + h) for h in ALLOWED_HOSTS)


def scan_text(rel: str, text: str) -> list[str]:
    problems = []
    for m in DIGIT_RUN.finditer(UUID.sub(" ", text)):
        run = m.group(0)
        if (rel, run) in ALLOWED_DIGIT_RUNS or any(p.match(run) for p in ALLOWED_DIGIT_PATTERNS):
            continue
        problems.append(f"{rel}: phone-like digit run {run!r}")
    for m in URL.finditer(text):
        if not _host_ok(rel, m.group(1)):
            problems.append(f"{rel}: URL host not allowed {m.group(1)!r}")
    return problems


def test_no_invented_contacts_in_repo():
    problems: list[str] = []
    for rel, p in _files():
        problems += scan_text(rel, p.read_text(encoding="utf-8", errors="ignore"))
    assert not problems, "\n".join(problems)


def test_scan_detects_phone_and_foreign_url():
    assert scan_text("x.py", "call 03001234567 now")
    assert scan_text("x.py", "see https://helpline.example.org/x")
    assert not scan_text("x.py", "https://example.invalid/x and http://localhost:8000")
    assert not scan_text("x.py", "phone None, id 123456")
