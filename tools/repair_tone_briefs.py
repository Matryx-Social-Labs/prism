"""Cut the sentences that rate the coverage's tone from stored lens briefs and
their points (correlation/briefs.strip_tone_ratings, T-008-b). The guard stops
new ones at every writer; this is for the briefs written before it.

    DATABASE_URL=postgresql+asyncpg://… uv run python -m tools.repair_tone_briefs          # dry run
    DATABASE_URL=postgresql+asyncpg://… uv run python -m tools.repair_tone_briefs --apply  # writes

The dry run cannot write (its transaction is READ ONLY). It prints how many
records would change, per lens, and writes EVERY sentence and point it would cut
to --review (TSV: event id, lens, text) — read that file before --apply. A cut
sentence sometimes carries a second fact (about 1 in 8 on a held-out sample of
2026-12-04), which goes with it.

--apply first appends each record it is about to change to --journal (JSON
lines: id, old lens_briefs, old lens_points), then writes it only if its briefs
and points are still what was read, so a brief rewritten meanwhile is left
alone. A brief with nothing left is removed with its points. The Reader brief's
lens_cites (shadow, not served) keep their old line numbers.

Every changed record gets an event_revisions row holding the old briefs (the
preservation trigger, IT Rules 19(3)), so /api/v1/events/{id}/versions keeps
serving the brief as it was published, tone sentence included. That is the
record working, not a leak: never bypass the trigger.
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

from sqlalchemy import text

from common.db import session_scope
from correlation.briefs import SENTENCE_END, rates_tone, strip_tone_ratings

BATCH = 500

_READ = text(
    "SELECT id, projection -> 'lens_briefs' AS briefs, COALESCE(projection -> 'lens_points', '{}'::jsonb) AS points "
    "FROM events WHERE id > CAST(:after AS uuid) AND jsonb_typeof(projection -> 'lens_briefs') = 'object' "
    "ORDER BY id LIMIT :n"
)
_WRITE = text(
    "UPDATE events SET projection = projection || CAST(:patch AS jsonb) "
    "WHERE id = :id AND projection -> 'lens_briefs' = CAST(:old AS jsonb) "
    "AND COALESCE(projection -> 'lens_points', '{}'::jsonb) = CAST(:old_points AS jsonb)"
)


def repaired(briefs: dict, points: dict) -> tuple[dict, dict] | None:
    """(briefs, points) with every tone rating cut, or None when nothing changes."""
    new = {slug: strip_tone_ratings(t) if isinstance(t, str) else t for slug, t in briefs.items()}
    new_points = {
        slug: [p for p in ps if not (isinstance(p, str) and rates_tone(p))] if isinstance(ps, list) else ps
        for slug, ps in points.items()
        if new.get(slug, True) != ""  # a removed brief takes its points
    }
    if new == briefs and new_points == points:
        return None
    return {slug: t for slug, t in new.items() if t != ""}, new_points


def cuts(briefs: dict, points: dict) -> list[tuple[str, str]]:
    """Every (lens, sentence or point) the repair would cut."""
    out = [(slug, s) for slug, t in briefs.items() if isinstance(t, str)
           for s in SENTENCE_END.split(t)[0::2] if rates_tone(s)]
    out += [(slug, p) for slug, ps in points.items() if isinstance(ps, list)
            for p in ps if isinstance(p, str) and rates_tone(p)]
    return out


async def run(*, write: bool, journal: Path, review: Path) -> None:
    seen = changed = written = 0
    per_lens: dict[str, int] = {}
    after = "00000000-0000-0000-0000-000000000000"
    with review.open("w") as rv:
        while True:
            async with session_scope() as s:
                if not write:
                    await s.execute(text("SET TRANSACTION READ ONLY"))
                rows = (await s.execute(_READ, {"after": after, "n": BATCH})).all()
                if not rows:
                    break
                after = str(rows[-1][0])
                fixes = []
                for eid, briefs, points in rows:
                    seen += 1
                    fix = repaired(briefs, points)
                    if fix is None:
                        continue
                    changed += 1
                    for slug, cut in cuts(briefs, points):
                        per_lens[slug] = per_lens.get(slug, 0) + 1
                        rv.write(f"{eid}\t{slug}\t{cut}\n")
                    fixes.append((eid, briefs, points, fix))
                if write and fixes:
                    with journal.open("a") as j:
                        for eid, old, old_points, _ in fixes:
                            j.write(json.dumps({"id": str(eid), "lens_briefs": old, "lens_points": old_points},
                                               ensure_ascii=False) + "\n")
                    for eid, old, old_points, (new, new_points) in fixes:
                        patch = {"lens_briefs": new} | ({"lens_points": new_points} if new_points != old_points else {})
                        res = await s.execute(_WRITE, {"id": eid, "patch": json.dumps(patch), "old": json.dumps(old),
                                                       "old_points": json.dumps(old_points)})
                        written += res.rowcount
    print(f"records with briefs: {seen}; would change: {changed}; cuts per lens: {per_lens}; every cut: {review}")
    print(f"written: {written} (journal: {journal})" if write else "DRY RUN — nothing was written. Re-run with --apply.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--apply", action="store_true", help="write; without it nothing is")
    ap.add_argument("--journal", type=Path, default=Path("repair_tone_briefs.journal.jsonl"))
    ap.add_argument("--review", type=Path, default=Path("repair_tone_briefs.cuts.tsv"))
    args = ap.parse_args()
    asyncio.run(run(write=args.apply, journal=args.journal, review=args.review))


if __name__ == "__main__":
    main()
