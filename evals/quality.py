"""One table: each live decision's precision on the label sets in the repo, with n
and the Wilson 95% lower bound beside it. Thresholds come from get_settings(), so
an environment override is what gets scored.

    uv run python -m evals.quality [--baseline evals/baseline.json] [--write-baseline PATH]

--baseline exits 1 when a gated row's (k, n) or threshold differs from the file: the
label sets are fixed, so a difference is a threshold or label change (live code: later T-019). Comparing (k, n) and
not "the lower bound did not fall" also catches a stricter threshold that shrinks n; the
threshold catches a looser one when no label sits between the old and new value.
Rows marked "not gated" are printed only: a constant, or silver (model) labels.
"""

from __future__ import annotations

import argparse
import json
import math
import pathlib
import sys

from common.config import get_settings
from tools import gold_claims, gold_clips

HERE = pathlib.Path(__file__).parent
BAND_PAIRS = HERE / "datasets" / "band_pairs.jsonl"
Z = 1.96

QUOTES = "quote attribution"
CLIPS = "clip candidate floor"
BAND = "band escalation"


def wilson_lower(k: int, n: int) -> float | None:
    if n == 0:
        return None
    p, z2 = k / n, Z * Z
    return (p + z2 / (2 * n) - Z * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / (1 + z2 / n)


def _labels(path: pathlib.Path) -> list[dict]:
    rows = [json.loads(line) for line in (path.read_text() if path.exists() else "").splitlines() if line.strip()]
    if not rows:
        raise SystemExit(f"evals.quality: no labels at {path} (missing or empty), so nothing to score")
    return rows


def _quotes() -> dict:
    # The extractor's attribution on the label set (not faithful_role), adjudicated: a constant of the set.
    k = sum(1 for *_, attributed, _ in gold_claims.CLAIMS.values() if attributed)
    return {"decision": QUOTES, "labels": f"gold_claims {gold_claims.BATCH}, extractor", "threshold": "rule",
            "k": k, "n": len(gold_claims.CLAIMS), "gated": False}


def _clips() -> dict:
    # The candidate stage (podcasts/match.py): the clip judge decides after it, so this is not shipped precision.
    floor = get_settings().prism_clip_min_cos
    kept = [g for g in _labels(gold_clips.GOLD) if g["score"] >= floor]
    return {"decision": CLIPS, "labels": "gold_clips.jsonl, y only, near-floor", "threshold": f"{floor:g}",
            "k": sum(g["label"] == "y" for g in kept), "n": len(kept), "gated": True}


def _band() -> dict:
    """Config replay of correlation/clustering.py _escalated (async, judges live, so
    mirrored): first reading >= floor and the lower p(same) of the two orders >= min.
    Unsure (U) is excluded; follow-ups and roundups count as wrong."""
    s = get_settings()
    pairs = _labels(BAND_PAIRS)
    lo, hi = min(p["noul"] for p in pairs), max(p["noul"] for p in pairs)
    kept = [p for p in pairs if p["label"] != "U" and p["noul"] >= s.prism_event_escalate_floor
            and min(p["ab_same"], p["ba_same"]) >= s.prism_event_escalate_min]
    return {"decision": BAND, "labels": f"band_pairs silver replay, noul {lo:.2f}-{hi:.2f}",
            "threshold": f"{s.prism_event_escalate_floor:g}/{s.prism_event_escalate_min:g}",
            "k": sum(p["label"] == "S" for p in kept), "n": len(kept), "gated": False}


def rows() -> list[dict]:
    return [_quotes(), _clips(), _band()]


def _line(r: dict) -> str:
    lb = wilson_lower(r["k"], r["n"])
    p = f"{r['k'] / r['n']:.3f}" if r["n"] else "-"
    return (f"{r['decision']:<22} {r['labels']:<42} {r['threshold']:>9} {r['k']:>4} {r['n']:>4} {p:>9}"
            f" {'-' if lb is None else f'{lb:.3f}':>8}  {'gated' if r['gated'] else 'not gated'}")


def _gated(current: list[dict]) -> dict:
    return {r["decision"]: {"k": r["k"], "n": r["n"], "threshold": r["threshold"]} for r in current if r["gated"]}


def _kn(x: dict | None) -> str:
    return f"{x['k']}/{x['n']} at {x.get('threshold')}" if x else "absent"


def compare(current: list[dict], baseline: dict) -> int:
    now = _gated(current)
    moved = [d for d in sorted(now.keys() | baseline.keys()) if now.get(d) != baseline.get(d)]
    for d in moved:
        print(f"MOVED {d} (k/n at threshold): {_kn(baseline.get(d))} -> {_kn(now.get(d))}")
    return 1 if moved else 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    io = ap.add_mutually_exclusive_group()  # writing then comparing the same file would always pass
    io.add_argument("--baseline", type=pathlib.Path)
    io.add_argument("--write-baseline", type=pathlib.Path)
    args = ap.parse_args(argv)
    current = rows()
    print(f"{'decision':<22} {'labels':<42} {'threshold':>9} {'k':>4} {'n':>4} {'precision':>9} {'wilson95':>8}  gate")
    for r in current:
        print(_line(r))
    if args.write_baseline:
        args.write_baseline.write_text(json.dumps(_gated(current), indent=2) + "\n")
    return compare(current, json.loads(args.baseline.read_text())) if args.baseline else 0


if __name__ == "__main__":
    sys.exit(main())
