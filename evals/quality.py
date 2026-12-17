"""One table: each live decision's precision on the label sets in the repo, with n
and the Wilson 95% lower bound beside it. Thresholds come from get_settings(), so
an environment override is what gets scored.

    uv run python -m evals.quality [--baseline evals/baseline.json] [--write-baseline PATH]

--baseline exits 1 when a gated row's (k, n) or threshold differs from the file: the
label sets are fixed, so a difference is a threshold or label change. Comparing (k, n) and
not "the lower bound did not fall" also catches a stricter threshold that shrinks n; the
threshold catches a looser one when no label sits between the old and new value.
Rows marked "not gated" are printed only: a constant, silver (model) labels, or what
production stores (datasets/prod_snapshot.jsonl, written by `python -m evals.snapshot`).
The band rows (T-019 phase 2c) replay the judges' frozen scores on the band label sets, which a
model labelled: their gate is change detection on (k, n) and the range, never trust in the labels.
A "does not hold" or "not enough labels" verdict prints; it never exits 1.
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
# below this the figure cell prints "k of n": a rate over a handful reads as more than it is
SMALL_N = 30
LABELS_W = 48  # the labels column: every labels cell fits, shared caveats go to the notes
# set in the snapshot -> (name, labeller, decision suffix). No Wilson bound on any: every set's
# pairs share articles (BATCH_3 268 from 356), so they are not independent. Silver is model agreement.
PAIR_SETS = {
    "gold_pairs": ("gold_pairs", "human", ""),
    "batch3": ("same_happening BATCH_3", "human", " xlang"),
    "silver": ("same_happening SILVER", "model agreement", " silver"),
}

QUOTES = "quote attribution"
CLIPS = "clip candidate floor"
BAND = "band escalation"


def wilson_lower(k: float, n: float) -> float | None:
    if n == 0:
        return None
    p, z2 = k / n, Z * Z
    return (p + z2 / (2 * n) - Z * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / (1 + z2 / n)


def _labels(path: pathlib.Path, fix: str = "") -> list[dict]:
    rows = [json.loads(line) for line in (path.read_text() if path.exists() else "").splitlines() if line.strip()]
    if not rows:
        raise SystemExit(f"evals.quality: no labels at {path} (missing or empty), so nothing to score{fix}")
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


# Stored rows: what production holds today (evals/datasets/prod_snapshot.jsonl), against the same
# labels. No threshold replays the membership and no PR's code produces it, so none is gated: the
# movement shows in the snapshot's diff, and tests/test_eval_quality.py pins its (k, n).


def _stored(
    decision: str, labels: str, k: int, n: int, threshold: str = "stored", wilson: bool = False
) -> dict:
    return {
        "decision": decision,
        "labels": labels,
        "threshold": threshold,
        "k": k,
        "n": n,
        "gated": False,
        "wilson": wilson,
    }


def _pair_rows(pairs: list[dict], set_: str) -> list[dict]:
    """P and R of stored membership on one pair set. A pair with an article no longer in
    production (together null) is excluded, never counted apart. A row with n = 0 (no pair
    together, so no precision) is not printed."""
    name, kind, suffix = PAIR_SETS[set_]
    alive = [p for p in pairs if p["set"] == set_ and p["together"] is not None]
    both = sum(p["together"] and p["label"] for p in alive)
    out = [
        _stored(f"stored records P{suffix}", f"{name} {kind}", both, sum(p["together"] for p in alive)),
        _stored(f"stored records R{suffix}", f"{name} {kind}", both, sum(p["label"] for p in alive)),
    ]
    return [r for r in out if r["n"]]


def _merge_judge(pairs: list[dict]) -> dict:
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
        "SILVER model agreement, merge-pass pairs only",
        sum(p["label"] for p in kept),
        len(kept),
        f"{floor:g}",
    )


CLUSTER_LABELS = "gold_labels human, 6 largest July events"


def _cluster_rows(clusters: list[dict]) -> list[dict]:
    """Pairwise P and R over article pairs: same stored root record vs same label."""
    alive = [c for c in clusters if c["event"] is not None]

    def pairs(groups: Counter) -> int:
        return sum(math.comb(m, 2) for m in groups.values())

    both = pairs(Counter((c["event"], c["label"]) for c in alive))
    stored, labelled = (
        pairs(Counter(c["event"] for c in alive)),
        pairs(Counter(c["label"] for c in alive)),
    )
    return [
        _stored("stored clusters P", CLUSTER_LABELS, both, stored),
        _stored("stored clusters R", CLUSTER_LABELS, both, labelled),
    ]


def _clip_judge(clips: list[dict]) -> dict:
    judged = [c for c in clips if c["verdict"] is not None]
    attached = [c for c in judged if c["verdict"] == "event"]
    refused = sum(c["label"] == "y" and c["verdict"] != "event" for c in judged)
    return _stored(
        "clip judge",
        f"gold_clips human, near-floor sample, {refused} y refused",
        sum(c["label"] == "y" for c in attached),
        len(attached),
        "event",
        wilson=True,  # one clip per (record, window): independent
    )


def _snapshot() -> tuple[str, dict[str, list[dict]]]:
    snap = _labels(PROD_SNAPSHOT, f"; run {SNAPSHOT_CMD}")
    taken = next((r["taken"] for r in snap if r["kind"] == "meta"), None)
    if taken is None:
        raise SystemExit(f"evals.quality: {PROD_SNAPSHOT} has no meta row, so its date is unknown")
    kinds = {kind: [r for r in snap if r["kind"] == kind] for kind in ("pair", "cluster", "clip", "band_cell")}
    if not (kinds["pair"] or kinds["cluster"] or kinds["clip"]):  # band cells alone are not a snapshot
        raise SystemExit(
            f"evals.quality: {PROD_SNAPSHOT} has no pair, cluster or clip rows; run {SNAPSHOT_CMD}"
        )
    return taken, kinds


def stored_rows() -> list[dict]:
    _, kinds = _snapshot()
    return [
        *(r for set_ in PAIR_SETS for r in _pair_rows(kinds["pair"], set_)),
        *_cluster_rows(kinds["cluster"]),
        _merge_judge(kinds["pair"]),
        _clip_judge(kinds["clip"]),
    ]


def stored_notes() -> list[str]:
    """What every stored row shares, printed once under the table."""
    taken, kinds = _snapshot()
    pairs, clusters, clips = kinds["pair"], kinds["cluster"], kinds["clip"]
    lost = ", ".join(
        f"{s} {sum(p['together'] is None for p in pairs if p['set'] == s)}" for s in PAIR_SETS
    )
    alive = [c for c in clusters if c["event"] is not None]
    b3 = score({c["article"]: c["event"] for c in alive}, {c["article"]: c["label"] for c in alive})
    unjudged = sum(c["verdict"] is None for c in clips)
    return [
        f"* stored rows: production on {taken} (datasets/prod_snapshot.jsonl), never gated",
        f"* lost from production, left out (never counted apart): {lost} pairs;"
        f" gold_labels {len(clusters) - len(alive)} articles",
        f"* {unjudged} of {len(clips)} clips have no stored verdict",
        f"* gold_labels B3 P {b3.b3_precision:.3f} R {b3.b3_recall:.3f},"
        f" {b3.predicted_clusters} stored vs {b3.gold_clusters} labelled clusters",
        "* gold_labels is the six largest July events, picked where over-merge was worst:"
        " recall on them is close to meaningless",
        "* no Wilson bound on any pair set or on clusters (pairs share articles), nor on silver rows"
        " (model labels against a model judge)",
        "* merge judge: the lower of the two orders' answers by one article, founder of its record,"
        " about the other's current record, as correlation/merge.py _known reads them",
    ]


# Band rows (T-019 phase 2c, .context/T-019-p2c-rules.md): precision INSIDE [lo, hi) on the band
# label sets, each band weighted by its share of the set's population over its decided items (A1).
HOLD = 0.95  # a gated band row holds only at a Wilson lower bound of at least this (A3)
SAME, SAME_OR_LATER = ("same",), ("same", "follow_up")
DECIDED = SAME_OR_LATER + ("different",)
PROXY = "proxy label"  # A7: a record is shown by its founding report, a story by label, scope and hero


def _edge(setting: str, value: float, set_: str, cells: list[dict]) -> float:
    """A threshold the cells can score: on the 0.05 grid, at or above the set's lowest label, below its top (R4)."""
    low, top = min(c["lo"] for c in cells), max(c["hi"] for c in cells)
    if abs(value * 20 - round(value * 20)) > 1e-9 or not low <= round(value, 2) < top:
        raise SystemExit(
            f"evals.quality: {setting} = {value:g} cannot be scored on {set_}: its labels are 0.05 cells"
            f" from {low:.2f} to {top:.2f}"
        )
    return round(value, 2)


def _regions(cells: list[dict]) -> list[tuple]:
    """(set, lo, hi, gated, note) of every band row (R10), each edge checked against its set."""
    s, on = get_settings(), {c["set"] for c in cells}
    # = correlation.merge._floor() unless MERGE_MIN is set (see _merge_judge)
    verify, merge, story, running, escalate = (
        ("prism_event_verify_min", s.prism_event_verify_min), ("prism_event_verify_min", s.prism_event_verify_min),
        ("prism_story_min", s.prism_story_min), ("prism_story_running_min", s.prism_story_running_min),
        ("prism_event_escalate_floor", s.prism_event_escalate_floor))
    plan = [
        ("gist_floor", verify, None, True, ""),
        ("merge_band", merge, None, True, f"one order, {PROXY}"),
        ("merge_band", None, merge, False, f"one order, {PROXY}"),
        ("story_band", story, None, True, PROXY),
        ("story_band", running, story, False, f"{PROXY}, accepted for running stories only; sample not split"),
        ("story_band", None, running, False, PROXY),
        ("attach_band", escalate, None, False, "first reading, not the attach"),
        ("attach_band", None, escalate, False, "first reading, not the attach"),
    ]
    out = []
    for set_, lo, hi, gated, note in (p for p in plan if p[0] in on):
        mine = [c for c in cells if c["set"] == set_]
        edge = [None if e is None else _edge(*e, set_, mine) for e in (lo, hi)]
        out.append((set_, edge[0] if lo is not None else min(c["lo"] for c in mine),
                    edge[1] if hi is not None else max(c["hi"] for c in mine), gated, note))
    return out


def _band_row(cells: list[dict], set_: str, lo: float, hi: float, right: tuple, gated: bool, note: str) -> dict:
    mine = [c for c in cells if c["set"] == set_]
    decided = Counter()
    for c in mine:
        decided[c["band"]] += sum(c[o] for o in DECIDED)
    inside = [c for c in mine if lo <= c["lo"] < hi]
    weighted = [(c["share"] / decided[c["band"]] if decided[c["band"]] else 0.0, c) for c in inside]
    sw = sum(w * sum(c[o] for o in DECIDED) for w, c in weighted)
    sw2 = sum(w * w * sum(c[o] for o in DECIDED) for w, c in weighted)
    rate = sum(w * sum(c[o] for o in right) for w, c in weighted) / sw if sw else 0.0
    n_eff = sw * sw / sw2 if sw2 else 0.0  # Kish
    lower = wilson_lower(rate * n_eff, n_eff) if n_eff else None
    bare = {c["band"] for c in inside} - {c["band"] for c in inside if sum(c[o] for o in DECIDED)}
    short = bool(bare) or not n_eff or wilson_lower(n_eff, n_eff) < HOLD
    reading = "" if right == SAME or set_ == "story_band" else " +follow_up"
    gated = gated and not reading
    audited = f"audited {sum(c['audited'] for c in inside)} of {sum(c['drawn'] for c in inside)}"
    audit = audited if any(c["audited"] for c in mine) else "unaudited"  # A5: never both
    verdict = "not enough labels" if short else ("holds" if lower >= HOLD else "does not hold") if gated else "printed only"
    return {
        "decision": set_ + reading, "threshold": f"{lo:.2f}-{hi:.2f}",
        "labels": f"[{lo:.2f},{hi:.2f}) {note + ', ' if note else ''}model-labelled, {audit}",
        "k": sum(c[o] for c in inside for o in right), "n": sum(sum(c[o] for o in DECIDED) for c in inside),
        "rate": rate, "n_eff": n_eff, "lower": lower, "verdict": verdict, "gated": gated,
        "unsure": sum(c["unsure"] for c in inside), "skipped": sum(c["skipped"] for c in inside),
    }


def _band_rows(cells: list[dict]) -> list[dict]:
    return [
        _band_row(cells, set_, lo, hi, right, gated, note)
        for set_, lo, hi, gated, note in _regions(cells)
        for right in ((SAME_OR_LATER,) if set_ == "story_band" else (SAME, SAME_OR_LATER))
    ]


CELL_KEYS = {"set", "lo", "hi", "band", "share", "drawn", "same", "follow_up", "different", "unsure", "skipped", "audited"}


def band_rows() -> list[dict]:
    cells = _snapshot()[1]["band_cell"]
    for c in cells:
        if CELL_KEYS - c.keys():
            raise SystemExit(
                f"evals.quality: a band_cell row lacks {', '.join(sorted(CELL_KEYS - c.keys()))}: rerun evals.snapshot"
                f" ({SNAPSHOT_CMD})"
            )
    return _band_rows(cells)


BAND_HEADER = (
    f"{'band label sets':<24} {'range':>9} {'k':>4} {'n':>4} {'k/n wtd':>9} {'wilson95':>8} {'n eff':>6}"
    "  left out  verdict, gate  labels"
)


def _band_line(r: dict) -> str:
    counts = r["n_eff"] < SMALL_N
    fig = f"{r['k']} of {r['n']}" if counts else f"{r['rate']:.3f}"
    lb = "-" if counts or r["lower"] is None else f"{r['lower']:.3f}"
    return (
        f"{r['decision']:<24} {r['threshold']:>9} {r['k']:>4} {r['n']:>4} {fig:>9} {lb:>8} {r['n_eff']:>6.1f}"
        f"  {r['unsure']} unsure {r['skipped']} skipped  {r['verdict']}, {'gated' if r['gated'] else 'not gated'}"
        f"  {r['labels']}"
    )


def _line(r: dict) -> str:
    if "n_eff" in r:
        return _band_line(r)
    counts = r["n"] < SMALL_N or r["k"] == 0  # "0 of n" says more than "0.000 0.000"
    lb = None if counts or not r.get("wilson", True) else wilson_lower(r["k"], r["n"])
    p = f"{r['k']} of {r['n']}" if counts else f"{r['k'] / r['n']:.3f}"
    return (
        f"{r['decision']:<24} {r['labels']:<{LABELS_W}} {r['threshold']:>9} {r['k']:>4} {r['n']:>4} {p:>9}"
        f" {'-' if lb is None else f'{lb:.3f}':>8}  {'gated' if r['gated'] else 'not gated'}"
    )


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
    current, bands = rows() + stored_rows(), band_rows()
    print(
        f"{'decision':<24} {'labels':<{LABELS_W}} {'threshold':>9} {'k':>4} {'n':>4} {'k/n':>9} {'wilson95':>8}  gate"
    )
    for r in current:
        print(_line(r))
    if bands:
        print(f"\n{BAND_HEADER}")
        for r in bands:
            print(_line(r))
    print("\n".join(stored_notes()))
    current = current + bands
    if args.write_baseline:
        args.write_baseline.write_text(json.dumps(_gated(current), indent=2) + "\n")
    return compare(current, json.loads(args.baseline.read_text())) if args.baseline else 0


if __name__ == "__main__":
    sys.exit(main())
