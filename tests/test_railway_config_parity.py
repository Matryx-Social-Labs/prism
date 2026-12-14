"""While both exist, .railway/railway.ts must watch what railway.json watches (T-027-b).

A package added to one file only would merge and promote but never redeploy after the cutover.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_railway_ts_watch_patterns_match_railway_json():
    expected = json.loads((ROOT / "railway.json").read_text())["build"]["watchPatterns"]
    blocks = re.findall(r"watchPatterns: (\[[^\]]*\])", (ROOT / ".railway/railway.ts").read_text())

    assert len(blocks) == 2, "expected one watchPatterns list each for worker and api"
    for block in blocks:
        assert json.loads(block) == expected
