"""Score a story grouping against tools/gold_stories: pairwise precision/recall
over the labelled slice (tools/l2 and the gold-set tests import it).

READ THE NUMBERS CORRECTLY.

  - PRECISION is over-merging: of the pairs we put together, how many belong
    together. This is the defect the CJP slice was chosen for.
  - RECALL is over-splitting.
  - Cdet weights a false alarm 4x a miss, the TDT convention, because a wrong
    merge is visible to a reader (two stories fused on one card) while a miss is
    only a duplicate card. Same weighting tools/gold_pairs uses at layer 1.

And the standing warning from tools/gold_pairs, which cost a reverted PR to learn:
PAIRWISE SCORES OVER-PREDICT THE BENEFIT OF TIGHTENING. Scoring pairs is stateless,
so it cannot see that removing one edge cascades into a component splitting three
ways. A change that looks good here must still be replayed before it ships.
"""

from __future__ import annotations

from tools.gold_stories import STORY_OF, pairs

C_MISS, C_FA = 1.0, 4.0
MIN_COVERAGE = 0.90


def require_coverage(found: int, total: int, *, what: str,
                     minimum: float = MIN_COVERAGE) -> float:
    """Refuse to turn a stale/partial join into a plausible quality score."""
    coverage = found / total if total else 0.0
    if coverage < minimum:
        raise SystemExit(
            f"INVALID SCORE: only {found}/{total} {what} covered "
            f"({coverage:.1%}; need >= {minimum:.0%}). Rebuild with the gold "
            "set's --as-of date or refresh the labels."
        )
    return coverage


def score_pairs(predicted: dict[str, str], keys: set[str] | None = None) -> dict:
    """THE scorer. One copy, so two callers cannot quietly disagree about what a
    number means.

    `keys` restricts scoring to events in those gold stories, which is how the
    cross-validation split judges a config on stories it was not tuned on.
    """
    tp = fp = fn = tn = 0
    for (a, b), same in pairs().items():
        if a not in predicted or b not in predicted:
            continue
        if keys is not None and not (STORY_OF[a] in keys and STORY_OF[b] in keys):
            continue
        together = predicted[a] == predicted[b]
        tp += together and same
        fp += together and not same
        fn += (not together) and same
        tn += (not together) and not same
    prec = tp / (tp + fp) if tp + fp else 0.0
    rec = tp / (tp + fn) if tp + fn else 0.0
    npos, nneg = tp + fn, fp + tn
    return {
        "P": prec, "R": rec,
        "F1": 2 * prec * rec / (prec + rec) if prec + rec else 0.0,
        "Cdet": (C_MISS * fn / npos if npos else 0) + (C_FA * fp / nneg if nneg else 0),
        "tp": tp, "fp": fp, "fn": fn, "tn": tn, "pairs": tp + fp + fn + tn,
    }
