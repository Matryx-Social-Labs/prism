"""One table: each live decision's precision on the label sets in the repo, with n
and the Wilson 95% lower bound beside it. Thresholds come from get_settings(), so
an environment override is what gets scored.

    uv run python -m evals.quality [--baseline evals/baseline.json] [--write-baseline PATH]

--baseline exits 1 when a gated row's (k, n) or threshold differs from the file: the
label sets are fixed, so a difference is a threshold or label change (live code: later T-019). Comparing (k, n) and
not "the lower bound did not fall" also catches a stricter threshold that shrinks n; the
threshold catches a looser one when no label sits between the old and new value.
Rows marked "not gated" are printed only: a constant, silver (model) labels, or what
production stores (datasets/prod_snapshot.jsonl, written by `python -m evals.snapshot`).
"""

from __future__ import annotations

import argparse
import json
import math
import pathlib
import sys
from collections import Counter

from common.config import get_settings
from correlation.cluster_metrics import score
from tools import gold_claims, gold_clips

HERE = pathlib.Path(__file__).parent
BAND_PAIRS = HERE / "datasets" / "band_pairs.jsonl"
PROD_SNAPSHOT = HERE / "datasets" / "prod_snapshot.jsonl"
SNAPSHOT_CMD = "uv run python -m evals.snapshot (read-only prod role, see evals/README.md)"
Z = 1.96
SMALL_N = (
    30  # below this the figure cell prints "k of n": a rate over a handful reads as more than it is
)
# set in the snapshot -> (name, labeller kind, decision suffix)
PAIR_SETS = {
    "gold_pairs": ("gold_pairs", "human", ""),
    "batch3": ("same_happening BATCH_3", "human", " xlang"),
    "silver": ("same_happening SILVER", "silver", " silver"),
}

QUOTES = "quote attribution"
CLIPS = "clip candidate floor"
BAND = "band escalation"


def wilson_lower(k: int, n: int) -> float | None:
    if n == 0:
        return None
    p, z2 = k / n, Z * Z
    return (p + z2 / (2 * n) - Z * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / (1 + z2 / n)


def _labels(path: pathlib.Path, fix: str = "") -> list[dict]:
    rows = [
        json.loads(line)
        for line in (path.read_text() if path.exists() else "").splitlines()
        if line.strip()
    ]
    if not rows:
        raise SystemExit(
            f"evals.quality: no labels at {path} (missing or empty), so nothing to score{fix}"
        )
    return rows


def _quotes() -> dict:
    # The extractor's attribution on the label set (not faithful_role), adjudicated: a constant of the set.
    k = sum(1 for *_, attributed, _ in gold_claims.CLAIMS.values() if attributed)
    return {
        "decision": QUOTES,
        "labels": f"gold_claims {gold_claims.BATCH}, extractor",
        "threshold": "rule",
        "k": k,
        "n": len(gold_claims.CLAIMS),
        "gated": False,
    }


def _clips() -> dict:
    # The candidate stage (podcasts/match.py): the clip judge decides after it, so this is not shipped precision.
    floor = get_settings().prism_clip_min_cos
    kept = [g for g in _labels(gold_clips.GOLD) if g["score"] >= floor]
    return {
        "decision": CLIPS,
        "labels": "gold_clips.jsonl, y only, near-floor",
        "threshold": f"{floor:g}",
        "k": sum(g["label"] == "y" for g in kept),
        "n": len(kept),
        "gated": True,
    }


def _band() -> dict:
    """Config replay of correlation/clustering.py _escalated (async, judges live, so
    mirrored): first reading >= floor and the lower p(same) of the two orders >= min.
    Unsure (U) is excluded; follow-ups and roundups count as wrong."""
    s = get_settings()
    pairs = _labels(BAND_PAIRS)
    lo, hi = min(p["noul"] for p in pairs), max(p["noul"] for p in pairs)
    kept = [
        p
        for p in pairs
        if p["label"] != "U"
        and p["noul"] >= s.prism_event_escalate_floor
        and min(p["ab_same"], p["ba_same"]) >= s.prism_event_escalate_min
    ]
    return {
        "decision": BAND,
        "labels": f"band_pairs silver replay, noul {lo:.2f}-{hi:.2f}",
        "threshold": f"{s.prism_event_escalate_floor:g}/{s.prism_event_escalate_min:g}",
        "k": sum(p["label"] == "S" for p in kept),
        "n": len(kept),
        "gated": False,
    }


def rows() -> list[dict]:
    return [_quotes(), _clips(), _band()]


# Stored rows: what production holds today (evals/datasets/prod_snapshot.jsonl), against the same
# labels. No threshold replays the membership and no PR's code produces it, so none is gated: the
# movement shows in the snapshot's diff and in this table.


def _stored(decision: str, labels: str, k: int, n: int, threshold: str = "stored") -> dict:
    return {
        "decision": decision,
        "labels": labels,
        "threshold": threshold,
        "k": k,
        "n": n,
        "gated": False,
    }


def _pair_rows(pairs: list[dict], set_: str, prod: str) -> list[dict]:
    """P and R of stored membership on one pair set. A pair with an article no longer in
    production (together null) is excluded, never counted apart. A row with n = 0 (no pair
    together, so no precision) is not printed."""
    name, kind, suffix = PAIR_SETS[set_]
    mine = [p for p in pairs if p["set"] == set_]
    alive = [p for p in mine if p["together"] is not None]
    labels = f"{name} {kind}, {prod}, {len(mine) - len(alive)} lost"
    both = sum(p["together"] and p["label"] for p in alive)
    out = [
        _stored(f"stored records P{suffix}", labels, both, sum(p["together"] for p in alive)),
        _stored(f"stored records R{suffix}", labels, both, sum(p["label"] for p in alive)),
    ]
    return [r for r in out if r["n"]]


def _merge_judge(pairs: list[dict], prod: str) -> dict:
    # correlation.merge._floor() is this unless MERGE_MIN is set (only tools/merge_duplicates --min
    # does); read the setting the same way rather than import merge.py's numpy/sqlalchemy stack.
    floor = get_settings().prism_event_verify_min
    kept = [
        p
        for p in pairs
        if p["set"] == "silver"
        and p["together"] is not None
        and p["merge_noul"] is not None
        and p["merge_noul"] >= floor
    ]
    return _stored(
        "merge judge silver",
        f"same_happening SILVER silver replay, {prod}",
        sum(p["label"] for p in kept),
        len(kept),
        f"{floor:g}",
    )


def _cluster_rows(clusters: list[dict], prod: str) -> list[dict]:
    """Pairwise P and R over article pairs (same stored root record vs same label), with
    cluster_metrics' B3 in the labels cell. Pairs inside a cluster are not independent, so
    no Wilson bound: it would claim precision the set does not have."""
    alive = [c for c in clusters if c["event"] is not None]
    pred = {c["article"]: c["event"] for c in alive}
    gold = {c["article"]: c["label"] for c in alive}

    def pairs(groups: Counter) -> int:
        return sum(math.comb(m, 2) for m in groups.values())

    both = pairs(Counter((c["event"], c["label"]) for c in alive))
    s = score(pred, gold)
    labels = (
        f"gold_labels human, {prod}, {len(clusters) - len(alive)} lost, B3 P {s.b3_precision:.3f}"
        f" R {s.b3_recall:.3f}, {s.predicted_clusters} vs {s.gold_clusters} clusters,"
        " pairs, not independent"
    )
    return [
        {
            **_stored("stored clusters P", labels, both, pairs(Counter(pred.values()))),
            "wilson": False,
        },
        {
            **_stored("stored clusters R", labels, both, pairs(Counter(gold.values()))),
            "wilson": False,
        },
    ]


def _clip_judge(clips: list[dict], prod: str) -> dict:
    judged = [c for c in clips if c["verdict"] is not None]
    attached = [c for c in judged if c["verdict"] == "event"]
    return _stored(
        "clip judge",
        f"gold_clips human, {prod}, {len(clips) - len(judged)} unjudged",
        sum(c["label"] == "y" for c in attached),
        len(attached),
        "event",
    )


def stored_rows() -> list[dict]:
    snap = _labels(PROD_SNAPSHOT, f"; run {SNAPSHOT_CMD}")
    taken = next((r["taken"] for r in snap if r["kind"] == "meta"), None)
    if taken is None:
        raise SystemExit(f"evals.quality: {PROD_SNAPSHOT} has no meta row, so its date is unknown")
    prod = f"prod {taken}"
    kinds = {kind: [r for r in snap if r["kind"] == kind] for kind in ("pair", "cluster", "clip")}
    pair_rows = [r for set_ in PAIR_SETS for r in _pair_rows(kinds["pair"], set_, prod)]
    return [
        *pair_rows,
        *_cluster_rows(kinds["cluster"], prod),
        _merge_judge(kinds["pair"], prod),
        _clip_judge(kinds["clip"], prod),
    ]


def _line(r: dict) -> str:
    small = r["n"] < SMALL_N
    lb = None if small or not r.get("wilson", True) else wilson_lower(r["k"], r["n"])
    p = f"{r['k']} of {r['n']}" if small else f"{r['k'] / r['n']:.3f}"
    return (
        f"{r['decision']:<24} {r['labels']:<42} {r['threshold']:>9} {r['k']:>4} {r['n']:>4} {p:>9}"
        f" {'-' if lb is None else f'{lb:.3f}':>8}  {'gated' if r['gated'] else 'not gated'}"
    )


def _gated(current: list[dict]) -> dict:
    return {
        r["decision"]: {"k": r["k"], "n": r["n"], "threshold": r["threshold"]}
        for r in current
        if r["gated"]
    }


def _kn(x: dict | None) -> str:
    return f"{x['k']}/{x['n']} at {x.get('threshold')}" if x else "absent"


def compare(current: list[dict], baseline: dict) -> int:
    now = _gated(current)
    moved = [d for d in sorted(now.keys() | baseline.keys()) if now.get(d) != baseline.get(d)]
    for d in moved:
        print(f"MOVED {d} (k/n at threshold): {_kn(baseline.get(d))} -> {_kn(now.get(d))}")
    return 1 if moved else 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    io = ap.add_mutually_exclusive_group()  # writing then comparing the same file would always pass
    io.add_argument("--baseline", type=pathlib.Path)
    io.add_argument("--write-baseline", type=pathlib.Path)
    args = ap.parse_args(argv)
    current = rows() + stored_rows()
    print(
        f"{'decision':<24} {'labels':<42} {'threshold':>9} {'k':>4} {'n':>4} {'k/n':>9} {'wilson95':>8}  gate"
    )
    for r in current:
        print(_line(r))
    if args.write_baseline:
        args.write_baseline.write_text(json.dumps(_gated(current), indent=2) + "\n")
    return compare(current, json.loads(args.baseline.read_text())) if args.baseline else 0


if __name__ == "__main__":
    sys.exit(main())
