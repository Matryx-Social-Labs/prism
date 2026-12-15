"""The label sets the quality loop calibrates on (T-019 phase 2), drawn from production's own verdicts.

Every set is a stored verdict with the pair the judge read, so a label joins its
score and a threshold can be replayed on it (`make eval`, calibration). The July
gold sets cannot do that: their events predate every verdict (phase 3, measured).

  attach_band   200  an article against a candidate record, the verifier's p(same) 0.55-0.85
                     (refused, proposed and escalated alike; the article's tier in that record, if any, as _tier)
  gist_floor    100  the verified tier's own attaches (gist candidates only) just above its 0.85 floor
  merge_band    100  the record merge pass: one record's founding report against the other record, 0.70-0.95
  story_band    100  a record's founding report against the story the judge placed or refused it in, 0.45-0.85

Each set is drawn evenly across its bands (the floors sit inside them), from
verdicts written since 2026-10-01, at random but reproducibly (--seed). Every
task is the attach check of /label (`attach_identity`: same happening, later
development, different): for a story, same or later development both mean it
belongs. The score, set, band and ids ride under "_" keys, which /label never
serves.

  set -a; . ~/prism-program/secrets/prod-ro.env; set +a
  uv run python -m tools.gold_bands --draw                     # read-only role -> .context/gold_bands_<ts>.jsonl
  uv run python -m tools.gold_bands --push .context/gold_bands_<ts>.jsonl   # PRODUCTION WRITE: only when approved

--push writes four unlisted work batches (one per set) with the admin address
and prints their keys; the answers come back through the `label_answers` view.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from datetime import UTC, datetime
from pathlib import Path

KIND = "attach_identity"
SINCE = datetime(2026, 10, 1, tzinfo=UTC)  # story_verdicts and confirm-mode verdicts start here
OUT = Path(".context")


def _bands(lo: float, hi: float, step: float) -> list[tuple[float, float]]:
    n = round((hi - lo) / step)
    return [(round(lo + i * step, 2), round(lo + (i + 1) * step, 2)) for i in range(n)]


ARTICLE = """
    JOIN articles a ON a.id = p.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id
    LEFT JOIN enrichments en ON en.article_id = a.id"""
ARTICLE_COLS = ("src.slug AS outlet, ri.published_at, src.language, ri.title AS raw_title, "
                "en.shared_fields->>'headline' AS headline, en.summary AS article_summary")
# One CTE picks the k verdicts of a band (md5 of the pair and the seed: random, reproducible), the
# rest only reads what the labeller is shown. :lo <= noul < :hi.
PICK = "ORDER BY md5({pair} || :seed) LIMIT :k"

ATTACH = f"""
WITH p AS (
  SELECT v.article_id, v.event_id, v.noul
  FROM event_match_verdicts v
  WHERE v.mode = 'confirm' AND v.created_at >= :since AND v.noul >= :lo AND v.noul < :hi {{tier}}
  {PICK.format(pair='v.article_id::text || v.event_id::text')})
SELECT p.article_id, p.event_id, p.noul, m.match_type AS tier,
       e.title AS record_headline, e.summary AS record_summary, e.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN events e ON e.id = p.event_id
LEFT JOIN event_memberships m ON m.article_id = p.article_id AND m.event_id = p.event_id {ARTICLE}"""

MERGE = f"""
WITH p AS (
  SELECT v.article_id, v.event_id, v.noul
  FROM event_match_verdicts v
  WHERE v.mode = 'pair' AND v.created_at >= :since AND v.noul >= :lo AND v.noul < :hi
  {PICK.format(pair='v.article_id::text || v.event_id::text')})
SELECT p.article_id, p.event_id, p.noul, 'founder' AS tier,
       e.title AS record_headline, e.summary AS record_summary, e.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN events e ON e.id = p.event_id {ARTICLE}"""

STORY = f"""
WITH p AS (
  SELECT sv.event_id, sv.story_id, sv.noul, f.article_id
  FROM story_verdicts sv
  JOIN event_memberships f ON f.event_id = sv.event_id AND f.match_type = 'new_event'
  WHERE sv.created_at >= :since AND sv.noul >= :lo AND sv.noul < :hi
  {PICK.format(pair='sv.event_id::text || sv.story_id::text')})
SELECT p.article_id, p.event_id, p.story_id, p.noul, sv_in.facet AS tier,
       s.label AS record_headline, concat_ws(' · ', s.scope, h.summary) AS record_summary, s.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN stories s ON s.id = p.story_id
LEFT JOIN events h ON h.id = s.hero_event_id  -- a story's label alone does not say what it covers
LEFT JOIN story_events sv_in ON sv_in.event_id = p.event_id AND sv_in.story_id = p.story_id {ARTICLE}"""

# set -> (query, bands, size)
SETS: dict[str, tuple[str, list[tuple[float, float]], int]] = {
    "attach_band": (ATTACH.replace("{tier}", ""), _bands(0.55, 0.85, 0.05), 200),
    "gist_floor": (ATTACH.replace("{tier}", "AND EXISTS (SELECT 1 FROM event_memberships g WHERE g.article_id = "
                                  "v.article_id AND g.event_id = v.event_id AND g.match_type = 'verified')"),
                   _bands(0.85, 0.95, 0.05), 100),
    "merge_band": (MERGE, _bands(0.70, 0.95, 0.05), 100),
    "story_band": (STORY, _bands(0.45, 0.85, 0.10), 100),
}


def quotas(n: int, bands: int) -> list[int]:
    """n tasks over the bands as evenly as they go, the remainder to the lowest bands."""
    return [n // bands + (i < n % bands) for i in range(bands)]


def _when(t: datetime | None) -> str:
    return f"{t:%Y-%m-%d %H:%M}" if t else ""


def payload(r: dict) -> dict:
    """The /label attach task for one drawn row; what joins it back to its verdict under "_"."""
    hidden = {"_set": r["set"], "_band": f"{r['lo']:.2f}-{r['hi']:.2f}", "_noul": r["noul"],
              "_article_id": str(r["article_id"]), "_event_id": str(r["event_id"]), "_tier": r.get("tier")}
    if r.get("story_id"):
        hidden["_story_id"] = str(r["story_id"])
    return {
        "kind": KIND,
        "record": {"headline": r["record_headline"], "summary": r["record_summary"] or "",
                   "first_reported": _when(r["record_first"])},
        "article": {"outlet": r["outlet"], "published": _when(r["published_at"]), "language": r["language"],
                    "title": r["raw_title"], "headline_english": r["headline"] or "",
                    "summary_english": r["article_summary"] or ""},
        **hidden,
    }


async def draw(seed: str) -> Path:
    import asyncpg

    c = await asyncpg.connect(os.environ["PROD_RO_DATABASE_URL"], timeout=30)
    tasks: list[dict] = []
    try:
        async with c.transaction(readonly=True):
            for name, (sql, bands, n) in SETS.items():
                q = sql.replace(":since", "$1").replace(":lo", "$2").replace(":hi", "$3")
                q = q.replace(":seed", "$4").replace(":k", "$5")
                for (lo, hi), k in zip(bands, quotas(n, len(bands)), strict=True):
                    rows = await c.fetch(q, SINCE, lo, hi, seed, k)
                    tasks += [payload({**dict(r), "set": name, "lo": lo, "hi": hi}) for r in rows]
                    print(f"  {name} {lo:.2f}-{hi:.2f}: {len(rows)} of {k}")
    finally:
        await c.close()
    path = OUT / f"gold_bands_{datetime.now(UTC):%Y%m%dT%H%M%SZ}.jsonl"
    path.write_text("".join(json.dumps(t, ensure_ascii=False) + "\n" for t in tasks))
    print(f"{len(tasks)} tasks -> {path} (seed {seed})")
    return path


async def push(path: Path) -> None:
    import secrets
    import uuid

    import asyncpg

    from tools.snapshot_l2 import _prod_url

    tasks = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    c = await asyncpg.connect(_prod_url(), timeout=90)
    try:
        for name in SETS:
            mine = [t for t in tasks if t["_set"] == name]
            bid, key = uuid.uuid4(), secrets.token_urlsafe(9)
            async with c.transaction():
                await c.execute(
                    "INSERT INTO label_batches (id, key, name, kind, purpose, open, self_join, listed, notes) "
                    "VALUES ($1, $2, $3, $4, 'work', true, false, false, $5)",
                    bid, key, f"Calibration · {name}", KIND,
                    f"T-019 label set {name} ({path.name}). Is this report about the record's happening? "
                    "For a story: same or later development both mean it belongs.")
                await c.executemany(
                    "INSERT INTO label_tasks (id, batch_id, position, candidates, payload) "
                    "VALUES ($1, $2, $3, '[]'::jsonb, $4::jsonb)",
                    [(uuid.uuid4(), bid, i, json.dumps(t, ensure_ascii=False)) for i, t in enumerate(mine)])
            print(f"{name}: {len(mine)} tasks, key {key}")
    finally:
        await c.close()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--draw", action="store_true", help="read-only role; writes a local file")
    g.add_argument("--push", type=Path, help="PRODUCTION write: the drawn file as four /label batches")
    ap.add_argument("--seed", default="t019-p2")
    a = ap.parse_args()
    asyncio.run(draw(a.seed) if a.draw else push(a.push))


if __name__ == "__main__":
    main()
