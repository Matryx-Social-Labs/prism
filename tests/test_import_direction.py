"""common/ sits under every stage: it may not import a stage.

T-015: common/outlets.py read the feed list from ingestion/rss.py, so the API's
public /sources depended on the collector's module. The registry is the table now.
"""

import ast
from pathlib import Path

COMMON = Path(__file__).resolve().parent.parent / "common"


def test_nothing_under_common_imports_ingestion():
    offenders = []
    for f in sorted(COMMON.rglob("*.py")):
        for node in ast.walk(ast.parse(f.read_text())):
            names = (
                [a.name for a in node.names] if isinstance(node, ast.Import)
                else [node.module or ""] if isinstance(node, ast.ImportFrom) and node.level == 0
                else []
            )
            offenders += [f"{f.name}: {n}" for n in names if n == "ingestion" or n.startswith("ingestion.")]
    assert offenders == []
