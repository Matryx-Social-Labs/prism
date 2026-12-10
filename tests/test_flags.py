"""Every PRISM_ setting is a Settings field (T-003)."""

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_READ = re.compile(r"""os\.(environ\.get|getenv)\(\s*["']PRISM_|os\.environ\[\s*["']PRISM_""")


def test_no_raw_prism_environment_read_outside_settings():
    tracked = subprocess.run(
        ["git", "ls-files", "*.py"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout.split()
    hits = [
        f"{path}:{n}"
        for path in tracked
        if path != "common/config.py" and not path.startswith(("tools/", "tests/"))
        for n, line in enumerate((ROOT / path).read_text().splitlines(), 1)
        if RAW_READ.search(line)
    ]
    assert not hits, f"PRISM_ read outside Settings (add a field to common/config.py): {hits}"
