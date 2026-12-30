"""The committed frontend contract snapshot must match the live FastAPI app."""

import importlib.util
from pathlib import Path

TOOL = Path(__file__).resolve().parent.parent / "tools" / "export_api_contract.py"


def _load_tool():
    spec = importlib.util.spec_from_file_location("export_api_contract", TOOL)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_committed_contract_matches_app():
    tool = _load_tool()
    assert tool.TARGET.exists(), (
        "snapshot missing; run: .\\.venv\\Scripts\\python.exe tools\\export_api_contract.py"
    )
    expected = tool.render(tool.build_contract())
    committed = tool.TARGET.read_text(encoding="utf-8")
    assert committed == expected, (
        "API contract snapshot is stale. Regenerate it from mindmate/backend with:\n"
        "    .\\.venv\\Scripts\\python.exe tools\\export_api_contract.py"
    )


def test_contract_has_no_servers_or_annotations():
    tool = _load_tool()
    doc = tool.build_contract()
    assert "servers" not in doc
    assert doc["x-mindmate-export-keys"] == sorted(doc["x-mindmate-export-keys"])
    assert "evidence_items" in doc["x-mindmate-export-keys"]
    assert "title" not in doc["components"]["schemas"]["ChatResponse"]
