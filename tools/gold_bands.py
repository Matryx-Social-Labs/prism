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
verdicts written since 2026-10-01 and before the draw's own start, at random by
--seed, one pair an article within a set, then shuffled (band order would tell
the labeller the score). Even, not proportional: a rate over several bands must
weight each band by its population, which rides on every task (`_band_n`,
counted in pairs while the sample is one pair an article; a
re-judged pair keeps its first date, `_first_judged_at`, beside its latest score). Every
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
import random
import re
from datetime import UTC, datetime
from pathlib import Path

from tools._tls import require_tls

KIND = "attach_identity"
SINCE = datetime(2026, 10, 1, tzinfo=UTC)  # story_verdicts and confirm-mode verdicts start here
OUT = Path(".context")


def _bands(lo: float, hi: float, step: float) -> list[tuple[float, float]]:
    n = round((hi - lo) / step)
    return [(round(lo + i * step, 2), round(lo + (i + 1) * step, 2)) for i in range(n)]


# What the labeller reads of the article. The latest enrichment only: a re-enriched article has two rows.
ARTICLE = """
    JOIN articles a ON a.id = p.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id
    LEFT JOIN LATERAL (SELECT e2.shared_fields, e2.summary FROM enrichments e2 WHERE e2.article_id = a.id
                       ORDER BY e2.created_at DESC LIMIT 1) en ON true"""
ARTICLE_COLS = ("src.slug AS outlet, ri.published_at, src.language, ri.title AS raw_title, "
                "en.shared_fields->>'headline' AS headline, en.summary AS article_summary")
P_COLS = "p.article_id, p.event_id, p.noul, p.model, p.created_at"

# A set is a POOL (every verdict of one band: $1 since, $2 until, $3 lo <= noul < $4 hi; one row a pair -
# both verdict tables are keyed by their pair) and a SHOW (what the labeller reads of the picked rows).
# The pool is counted whole (the band's population, which reweighting needs and no later draw can
# rebuild) and picked from by md5 of the pair and the seed: random, reproducible.
VERDICTS = """SELECT v.article_id, v.event_id, v.noul, v.model, v.created_at
  FROM event_match_verdicts v
  WHERE v.mode = '{mode}' AND v.created_at >= $1 AND v.created_at < $2 AND v.noul >= $3 AND v.noul < $4 {tier}"""
VERIFIED = ("AND EXISTS (SELECT 1 FROM event_memberships g WHERE g.article_id = v.article_id "
            "AND g.event_id = v.event_id AND g.match_type = 'verified')")
# A record merged from two has two founding reports: the earliest, the same one every draw. A story is
# shown by its hero record's summary, so the hero's own verdict is left out: the labeller would read it twice.
STORY_POOL = """SELECT * FROM (
  SELECT DISTINCT ON (sv.event_id, sv.story_id) sv.event_id, sv.story_id, sv.noul, sv.model, sv.created_at, f.article_id
  FROM story_verdicts sv
  JOIN event_memberships f ON f.event_id = sv.event_id AND f.match_type = 'new_event'
  JOIN stories s0 ON s0.id = sv.story_id AND s0.hero_event_id IS DISTINCT FROM sv.event_id
  WHERE sv.created_at >= $1 AND sv.created_at < $2 AND sv.noul >= $3 AND sv.noul < $4
  ORDER BY sv.event_id, sv.story_id, f.created_at, f.article_id) one"""

ATTACH_SHOW = f"""
SELECT {P_COLS}, m.match_type AS tier,
       e.title AS record_headline, e.summary AS record_summary, e.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN events e ON e.id = p.event_id
LEFT JOIN event_memberships m ON m.article_id = p.article_id AND m.event_id = p.event_id {ARTICLE}"""
MERGE_SHOW = f"""
SELECT {P_COLS}, 'founder' AS tier,
       e.title AS record_headline, e.summary AS record_summary, e.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN events e ON e.id = p.event_id {ARTICLE}"""
STORY_SHOW = f"""
SELECT {P_COLS}, p.story_id, sv_in.facet AS tier,
       s.label AS record_headline, concat_ws(' · ', s.scope, h.summary) AS record_summary, s.first_seen_at AS record_first, {ARTICLE_COLS}
FROM p JOIN stories s ON s.id = p.story_id
LEFT JOIN events h ON h.id = s.hero_event_id  -- a story's label alone does not say what it covers
LEFT JOIN story_events sv_in ON sv_in.event_id = p.event_id AND sv_in.story_id = p.story_id {ARTICLE}"""

PAIR = "article_id::text || event_id::text"
# set -> (pool, pair expression, show, bands, size)
SETS: dict[str, tuple[str, str, str, list[tuple[float, float]], int]] = {
    "attach_band": (VERDICTS.format(mode="confirm", tier=""), PAIR, ATTACH_SHOW, _bands(0.55, 0.85, 0.05), 200),
    "gist_floor": (VERDICTS.format(mode="confirm", tier=VERIFIED), PAIR, ATTACH_SHOW, _bands(0.85, 0.95, 0.05), 100),
    "merge_band": (VERDICTS.format(mode="pair", tier=""), PAIR, MERGE_SHOW, _bands(0.70, 0.95, 0.05), 100),
    "story_band": (STORY_POOL, "event_id::text || story_id::text", STORY_SHOW, _bands(0.45, 0.85, 0.10), 100),
}
OVERDRAW = 3  # rows asked for a wanted one: an article already in the set is passed over


def count_sql(pool: str) -> str:
    return f"WITH p AS ({pool}) SELECT count(*) FROM p"


def pick_sql(pool: str, pair: str, show: str) -> str:
    """$5 the seed, $6 how many. The outer ORDER BY repeats the pick's: the joins do not keep it."""
    return (f"WITH pool AS ({pool}), p AS (SELECT *, md5({pair} || $5) AS k FROM pool ORDER BY k LIMIT $6) "
            f"{show} ORDER BY p.k")


def take(rows: list[dict], k: int, seen: frozenset | set) -> list[dict]:
    """The first k rows whose article is not yet in the set: one article read against two records
    gives two answers that lean on each other."""
    out: list[dict] = []
    for r in rows:
        if len(out) == k:
            break
        if r["article_id"] not in seen and all(r["article_id"] != o["article_id"] for o in out):
            out.append(r)
    return out


def quotas(n: int, bands: int) -> list[int]:
    """n tasks over the bands as evenly as they go, the remainder to the lowest bands."""
    return [n // bands + (i < n % bands) for i in range(bands)]


def _when(t: datetime | None) -> str:
    return f"{t:%Y-%m-%d %H:%M}" if t else ""


def payload(r: dict) -> dict:
    """The /label attach task for one drawn row; what joins it back to its verdict under "_"."""
    hidden = {"_set": r["set"], "_band": f"{r['lo']:.2f}-{r['hi']:.2f}", "_noul": r["noul"],
              "_article_id": str(r["article_id"]), "_event_id": str(r["event_id"]), "_tier": r.get("tier"),
              "_band_n": r["band_n"], "_judge": r["model"], "_first_judged_at": r["created_at"].isoformat(),
              "_until": r["until"], "_seed": r["seed"]}
    if r.get("story_id"):
        hidden["_story_id"] = str(r["story_id"])
    return {
        "kind": KIND,
        "record": {"headline": r["record_headline"] or "", "summary": r["record_summary"] or "",
                   "first_reported": _when(r["record_first"])},
        "article": {"outlet": r["outlet"], "published": _when(r["published_at"]), "language": r["language"] or "",
                    "title": r["raw_title"], "headline_english": r["headline"] or "",
                    "summary_english": r["article_summary"] or ""},
        **hidden,
    }


async def draw(seed: str) -> Path:
    import asyncpg

    until = datetime.now(UTC)  # one upper bound for every count and pick of this draw
    url = re.sub(r"^postgres(ql)?(\+asyncpg)?://", "postgresql://", os.environ["PROD_RO_DATABASE_URL"])
    OUT.mkdir(exist_ok=True)  # before the queries: a failed write would lose a draw no rerun repeats
    c = await asyncpg.connect(require_tls(url), timeout=30)
    tasks: list[dict] = []
    try:
        # One snapshot: a pair re-judged mid-draw (its row is updated in place) must not change band between a
        # band's count and its pick.
        async with c.transaction(readonly=True, isolation="repeatable_read"):
            for name, (pool, pair, show, bands, n) in SETS.items():
                mine: list[dict] = []
                seen: frozenset = frozenset()
                # Highest band first: where a pool is small (the merge pass) the top bands are the
                # scarcest and hold the floor, so they pick before an article is taken lower down.
                for (lo, hi), k in reversed(list(zip(bands, quotas(n, len(bands)), strict=True))):
                    band_n = await c.fetchval(count_sql(pool), SINCE, until, lo, hi)
                    rows = await c.fetch(pick_sql(pool, pair, show), SINCE, until, lo, hi, seed, k * OVERDRAW)
                    got = take([dict(r) for r in rows], k, seen)
                    seen = seen | {r["article_id"] for r in got}
                    mine += [payload({**r, "set": name, "lo": lo, "hi": hi, "band_n": band_n,
                                      "until": until.isoformat(), "seed": seed}) for r in got]
                    print(f"  {name} {lo:.2f}-{hi:.2f}: {len(got)} of {k}, band holds {band_n}"
                          + ("  SHORT" if len(got) < k else ""))
                # Served in file order (/label reads by position): band order would tell the labeller the score.
                random.Random(f"{seed}:{name}").shuffle(mine)
                tasks += mine
    finally:
        await c.close()
    path = OUT / f"gold_bands_{until:%Y%m%dT%H%M%SZ}.jsonl"
    path.write_text("".join(json.dumps(t, ensure_ascii=False) + "\n" for t in tasks))
    print(f"{len(tasks)} tasks -> {path} (seed {seed}, until {until.isoformat()})")
    return path


def read_drawn(path: Path) -> list[dict]:
    tasks = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    empty = [name for name in SETS if not any(t["_set"] == name for t in tasks)]
    if empty:
        raise SystemExit(f"{path.name} has no task for {empty}: not the file --draw wrote; nothing pushed")
    return tasks


async def push(path: Path) -> None:
    import secrets
    import uuid

    import asyncpg

    from tools.snapshot_l2 import _prod_url

    tasks = read_drawn(path)
    c = await asyncpg.connect(_prod_url(), timeout=90)
    try:
        print(f"writing to database {await c.fetchval('SELECT current_database()')} "
              f"at {await c.fetchval('SELECT inet_server_addr()')}")
        if await c.fetchval("SELECT count(*) FROM label_batches WHERE position($1 in notes) > 0", path.name):
            raise SystemExit(f"{path.name} is already pushed (a batch's notes name it); nothing pushed")
        async with c.transaction():  # all four batches or none: a re-run after a failure must not double one
            for name in SETS:
                mine = [t for t in tasks if t["_set"] == name]
                bid, key = uuid.uuid4(), secrets.token_urlsafe(9)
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
