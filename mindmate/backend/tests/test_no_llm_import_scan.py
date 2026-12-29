"""Static guard: app/safety, app/validator and app/reasoning must not import app.llm.

Requirement 15.1. The scan parses every ``.py`` file under the three packages with
``ast`` and walks the whole tree, so imports inside functions and ``if TYPE_CHECKING:``
blocks count. Each ``import`` and ``from ... import`` statement becomes a list of
absolute dotted names. A name is a violation when it equals ``app.llm`` or starts with
``app.llm.``, so ``app.llm_utils`` is not one.

A relative import is resolved against the package of the file that holds it. That package
comes from the file's path below the root: level 1 is the package itself and each further
level is one parent up. For ``from X import n`` the scan checks both ``X`` and ``X.n``, so
``from app import llm`` and ``from .. import llm`` both resolve to ``app.llm``. A relative
import that climbs above the top-level package raises ImportError at run time, so it cannot
reach ``app.llm`` and is not reported.

Docstrings, comments and string literals that mention app.llm are not imports and are not
reported. Out of scope: dynamic imports (``importlib.import_module``, ``__import__``) and
transitive imports through other modules.

The scan is a function of (directory, root), so the self-tests below run it on a copy of
the layout under ``tmp_path`` and show that it catches each import form. The older checks
stay as they are: ``tests/test_safety_no_llm_import.py`` (safety only, ignores imported
names) and the line-start regex in ``tests/test_validator_phase_c.py``.
"""

from __future__ import annotations

import ast
from dataclasses import dataclass
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
APP_DIR = BACKEND / "app"
SCANNED_PACKAGES = ("safety", "validator", "reasoning")
FORBIDDEN = "app.llm"


@dataclass(frozen=True)
class Finding:
    """One import statement that touches the app.llm package."""

    path: str  # posix path below the root, for example app/reasoning/bad.py
    line: int
    statement: str  # the import statement as source text
    resolved: str  # the absolute dotted name that equals or lies under app.llm

    def __str__(self) -> str:
        return f"{self.path}:{self.line}: `{self.statement}` resolves to {self.resolved}"


def _touches_llm(name: str) -> bool:
    return name == FORBIDDEN or name.startswith(FORBIDDEN + ".")


def _dotted(*parts: str | None) -> str:
    return ".".join(p for p in parts if p)


def _absolute_names(node: ast.Import | ast.ImportFrom, package: tuple[str, ...]) -> list[str]:
    """Absolute dotted names one import statement loads, with relative levels resolved."""
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]
    if node.level > len(package):
        return []  # climbs above the top-level package: ImportError at run time
    base = package[: len(package) - (node.level - 1)] if node.level else ()
    module = _dotted(*base, node.module)
    return [module, *(_dotted(module, alias.name) for alias in node.names if alias.name != "*")]


def find_llm_imports(scan_dir: Path, root: Path) -> list[Finding]:
    """Return every import under ``scan_dir`` that touches the app.llm package.

    ``root`` is the directory that holds the top-level ``app`` package. A file's package is
    its directory below ``root``, so the scan runs the same way on the real tree and on a
    copy of the layout under ``tmp_path``.
    """
    findings: list[Finding] = []
    for path in sorted(scan_dir.rglob("*.py")):
        rel = path.relative_to(root)
        package = rel.parts[:-1]
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        for node in ast.walk(tree):
            if not isinstance(node, ast.Import | ast.ImportFrom):
                continue
            names = _absolute_names(node, package)
            hit = next((n for n in names if _touches_llm(n)), None)
            if hit is not None:
                findings.append(Finding(rel.as_posix(), node.lineno, ast.unparse(node), hit))
    return sorted(findings, key=lambda f: (f.path, f.line))


# ---------------------------------------------------------------------------
# Self-test: the scan catches every import form and leaves clean code alone.
# A violating case is (path of the fixture below the fake root, source, name the scan
# reports); a clean case is (path, source). The scan reads paths only, so the fake tree
# needs no __init__.py files.
# ---------------------------------------------------------------------------

VIOLATING = [
    # The forms of Requirement 15.1 and their submodule variants.
    pytest.param("app/reasoning/bad.py", "import app.llm\n", "app.llm", id="import-app.llm"),
    pytest.param(
        "app/reasoning/bad.py",
        "import app.llm.gateway\n",
        "app.llm.gateway",
        id="import-app.llm.gateway",
    ),
    pytest.param(
        "app/validator/bad.py", "from app.llm import X\n", "app.llm", id="from-app.llm-import-X"
    ),
    pytest.param(
        "app/validator/bad.py",
        "from app.llm.gateway import X\n",
        "app.llm.gateway",
        id="from-app.llm.gateway-import-X",
    ),
    pytest.param(
        "app/safety/bad.py", "from app import llm\n", "app.llm", id="from-app-import-llm"
    ),
    pytest.param(
        "app/reasoning/bad.py", "from ..llm import X\n", "app.llm", id="from-..llm-import-X"
    ),
    pytest.param(
        "app/validator/bad.py", "from .. import llm\n", "app.llm", id="from-..-import-llm"
    ),
    # A bare "from . import llm" resolves to app.llm only in a module of package app itself.
    pytest.param(
        "app/bad.py", "from . import llm\n", "app.llm", id="from-.-import-llm-in-package-app"
    ),
    # Level arithmetic one directory deeper: three dots reach app.
    pytest.param(
        "app/safety/sub/bad.py",
        "from ...llm import X\n",
        "app.llm",
        id="from-...llm-import-X-in-subpackage",
    ),
    pytest.param(
        "app/safety/sub/bad.py",
        "from ... import llm\n",
        "app.llm",
        id="from-...-import-llm-in-subpackage",
    ),
    pytest.param(
        "app/reasoning/__init__.py",
        "from .. import llm\n",
        "app.llm",
        id="from-..-import-llm-in-__init__",
    ),
    # Placement does not matter: the whole tree is walked.
    pytest.param(
        "app/reasoning/bad.py",
        "def f():\n    from app import llm\n    return llm\n",
        "app.llm",
        id="inside-a-function",
    ),
    pytest.param(
        "app/validator/bad.py",
        "from typing import TYPE_CHECKING\n\n"
        "if TYPE_CHECKING:\n    from app.llm.gateway import X\n",
        "app.llm.gateway",
        id="inside-a-TYPE_CHECKING-block",
    ),
]

MENTIONS_ONLY = "\n".join(
    [
        '"""This module must not import from app.llm."""',
        "# from app.llm import gateway  (a comment, not an import)",
        'NOTE = "import app.llm"  # a string literal, not an import',
        "import re",
        "",
    ]
)

CLEAN = [
    pytest.param("app/reasoning/ok.py", MENTIONS_ONLY, id="mentions-in-docstring-comment-string"),
    pytest.param(
        "app/reasoning/ok.py",
        "import app.llm_utils\nfrom app import llm_utils\nfrom app.llm_utils import X\n",
        id="near-miss-llm_utils",
    ),
    pytest.param(
        "app/reasoning/ok.py",
        "from ..llm_like_name import X\nfrom .. import llm_like_name\n",
        id="near-miss-relative",
    ),
    pytest.param(
        "app/other/ok.py",
        "from .llm_like_name import X\n",
        id="sibling-module-in-unrelated-package",
    ),
    # Inside app/safety, a single dot reaches app.safety, not app.
    pytest.param(
        "app/safety/ok.py",
        "from . import llm\nfrom .llm import X\n",
        id="sibling-named-llm-resolves-below-its-package",
    ),
    pytest.param(
        "app/safety/sub/ok.py",
        "from ..llm import X\n",
        id="two-dots-in-subpackage-is-app.safety.llm",
    ),
    pytest.param(
        "app/safety/ok.py",
        "from ... import llm\nfrom .... import llm\n",
        id="climbs-above-the-top-level-package",
    ),
    pytest.param(
        "app/reasoning/ok.py",
        "import re\nfrom app.reasoning.policy import PatternPolicy\n"
        "from app.longitudinal.stats import beta_posterior\n",
        id="ordinary-imports",
    ),
]


def _write(root: Path, rel: str, source: str) -> None:
    target = root / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(source, encoding="utf-8")


@pytest.mark.parametrize(("rel", "source", "resolved"), VIOLATING)
def test_scan_reports_violating_fixture(tmp_path, rel, source, resolved):
    _write(tmp_path, rel, source)
    found = find_llm_imports(tmp_path / "app", tmp_path)
    assert [(f.path, f.resolved) for f in found] == [(rel, resolved)]


@pytest.mark.parametrize(("rel", "source"), CLEAN)
def test_scan_passes_clean_fixture(tmp_path, rel, source):
    _write(tmp_path, rel, source)
    assert find_llm_imports(tmp_path / "app", tmp_path) == []


def test_scan_covers_each_package_and_only_the_directory_it_is_given(tmp_path):
    # app/chat legitimately uses the gateway and is not one of the scanned packages.
    for package in (*SCANNED_PACKAGES, "chat"):
        _write(tmp_path, f"app/{package}/deep/bad.py", "from app.llm import X\n")
    for package in SCANNED_PACKAGES:
        found = find_llm_imports(tmp_path / "app" / package, tmp_path)
        assert [f.path for f in found] == [f"app/{package}/deep/bad.py"]


# ---------------------------------------------------------------------------
# The real code.
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("package", SCANNED_PACKAGES)
def test_real_package_does_not_import_llm(package):
    scan_dir = APP_DIR / package
    assert scan_dir.is_dir(), f"missing package directory {scan_dir}"
    assert any(scan_dir.rglob("*.py")), f"no modules under {scan_dir}: the scan would be vacuous"
    findings = find_llm_imports(scan_dir, BACKEND)
    assert not findings, f"app/{package} must not import app.llm:\n  " + "\n  ".join(
        str(f) for f in findings
    )
