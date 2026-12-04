"""Cut the sentences that rate the coverage's tone from stored lens briefs
(correlation/briefs.strip_tone_ratings, T-008-b). The guard stops new ones at
every writer; this is for the briefs written before it.

    DATABASE_URL=postgresql+asyncpg://… uv run python -m tools.repair_tone_briefs          # dry run
    DATABASE_URL=postgresql+asyncpg://… uv run python -m tools.repair_tone_briefs --apply  # writes

The dry run cannot write (its transaction is READ ONLY): it prints how many
briefs would change, per lens, and three examples. --apply first appends every
brief it is about to change to a journal (JSON lines: id, the old lens_briefs),
then writes a record only if its briefs are still what was read, so a brief
rewritten meanwhile is left alone. A brief with nothing left is removed. The
Reader brief's lens_cites (shadow, not served) keep their old line numbers.
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

from sqlalchemy import text

from common.db import session_scope
from correlation.briefs import strip_tone_ratings

BATCH = 500

_READ = text(
    "SELECT id, projection -> 'lens_briefs' AS briefs FROM events "
    "WHERE id > CAST(:after AS uuid) AND jsonb_typeof(projection -> 'lens_briefs') = 'object' "
    "ORDER BY id LIMIT :n"
)
_WRITE = text(
    "UPDATE events SET projection = jsonb_set(projection, '{lens_briefs}', CAST(:new AS jsonb)) "
    "WHERE id = :id AND projection -> 'lens_briefs' = CAST(:old AS jsonb)"
)


def repaired(briefs: dict) -> dict | None:
    """The briefs with every tone rating cut, or None when nothing changes."""
    new = {slug: strip_tone_ratings(t) if isinstance(t, str) else t for slug, t in briefs.items()}
    if new == briefs:
        return None
    return {slug: t for slug, t in new.items() if t != ""}


async def run(*, write: bool, journal: Path) -> None:
    seen = changed = written = 0
    per_lens: dict[str, int] = {}
    examples: list[tuple[str, str, str]] = []
    after = "00000000-0000-0000-0000-000000000000"
    while True:
        async with session_scope() as s:
            if not write:
                await s.execute(text("SET TRANSACTION READ ONLY"))
            rows = (await s.execute(_READ, {"after": after, "n": BATCH})).all()
            if not rows:
                break
            after = str(rows[-1][0])
            fixes = []
            for eid, briefs in rows:
                seen += 1
                new = repaired(briefs)
                if new is None:
                    continue
                changed += 1
                for slug, old_text in briefs.items():
                    if new.get(slug) != old_text:
                        per_lens[slug] = per_lens.get(slug, 0) + 1
                        if len(examples) < 3:
                            examples.append((str(eid), slug, old_text))
                fixes.append((eid, briefs, new))
            if write and fixes:
                with journal.open("a") as f:
                    for eid, old, _ in fixes:
                        f.write(json.dumps({"id": str(eid), "lens_briefs": old}, ensure_ascii=False) + "\n")
                for eid, old, new in fixes:
                    res = await s.execute(_WRITE, {"id": eid, "old": json.dumps(old), "new": json.dumps(new)})
                    written += res.rowcount
    print(f"records with briefs: {seen}; would change: {changed}; per lens: {per_lens}")
    for eid, slug, old_text in examples:
        print(f"\n{eid} [{slug}]\n  before: {old_text}\n  after:  {strip_tone_ratings(old_text) or '(removed)'}")
    if write:
        print(f"\nwritten: {written} (journal: {journal})")
    else:
        print("\nDRY RUN — nothing was written. Re-run with --apply.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--apply", action="store_true", help="write; without it nothing is")
    ap.add_argument("--journal", type=Path, default=Path("repair_tone_briefs.journal.jsonl"))
    args = ap.parse_args()
    asyncio.run(run(write=args.apply, journal=args.journal))


if __name__ == "__main__":
    main()
