r"""Write the API contract snapshot used by the frontend contract test.

Regenerate with (from mindmate/backend):
    .\.venv\Scripts\python.exe tools\export_api_contract.py

The snapshot is the FastAPI OpenAPI document with annotation keywords removed,
keys sorted and no timestamp, plus `x-mindmate-export-keys` (the keys of the
repository export bundle, because GET /v1/export returns a bare dict).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
TARGET = BACKEND.parent / "frontend" / "src" / "api" / "contract" / "openapi.json"
ANNOTATIONS = {"title", "description", "summary", "examples", "example"}

# Same blanks as tests/conftest.py: the snapshot never depends on backend/.env.
_SAFE_ENV = {
    "OPENROUTER_API_KEY": "",
    "CLOUDFLARE_ACCOUNT_ID": "",
    "CLOUDFLARE_API_TOKEN": "",
    "SUPABASE_URL": "",
    "SUPABASE_DB_URL": "",
    "SUPABASE_SERVICE_ROLE_KEY": "",
    "APP_ENV": "development",
    "AUTH_MODE": "jwt",
}


def normalise(node: object, *, in_properties: bool = False) -> object:
    """Drop annotation keywords from schema objects (never keys of a `properties` map)."""
    if isinstance(node, dict):
        return {
            key: normalise(value, in_properties=(key == "properties" and not in_properties))
            for key, value in sorted(node.items())
            if in_properties or key not in ANNOTATIONS
        }
    if isinstance(node, list):
        return [normalise(item) for item in node]
    return node


def build_contract() -> dict:
    """Build the contract document with a test-safe environment."""
    saved = {k: os.environ.get(k) for k in _SAFE_ENV}
    os.environ.update(_SAFE_ENV)
    try:
        if str(BACKEND) not in sys.path:
            sys.path.insert(0, str(BACKEND))
        from app.auth import DEV_USER_ID
        from app.db.repository import InMemoryRepository
        from app.main import create_app

        doc = normalise(create_app().openapi())
        doc.pop("servers", None)
        doc["x-mindmate-export-keys"] = sorted(InMemoryRepository().export_all(DEV_USER_ID))
        return doc
    finally:
        for key, value in saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def render(doc: dict) -> str:
    return json.dumps(doc, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main() -> None:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(render(build_contract()), encoding="utf-8", newline="\n")
    print(f"wrote {TARGET}")


if __name__ == "__main__":
    main()
