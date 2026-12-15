"""Merge duplicate records (correlation/merge.py).

  (default)   the verified tier's shadow verdicts: plan only, in a READ ONLY
              transaction: print the counts, write a CSV of every merge and
              every skip to .context/, touch nothing
  --events    record to record: every served record first seen in the last
              --days N (default 7) is paired with its nearest records by the
              founders' gists (cosine >= 0.90, first seen within 72h), and Jev
              judges each pair on the two founding headlines + summaries. Groups
              are stars: a record joins a survivor (most publishers, then
              earliest) only on its own verdict against it (>= 0.85). The dry run
              CALLS JEV — the verdicts are the plan — and stops asking at $1 (a
              week of production is ~$0.40); pairs answered before, in any mode,
              are not asked again. It writes nothing: --apply keeps this run's
              answers in event_match_verdicts (mode 'pair') before merging
  --apply     fold them, most certain first, one transaction each
  --limit N   only the first N merges (a canary: --apply --limit 20, then read
              the survivors before running the rest)
  --resummarise  rebuild merged records whose summary is not their own founder's
              (before 0.0.118.0 a merge could hand a survivor the absorbed
              record's summary: 144 of 878 on 2026-09-29); dry run unless --apply

Idempotent and resumable: a merged copy leaves the plan, and every merge
re-checks itself under the correlation consumer's lock, so a run that stops
anywhere is finished by running it again. Each survivor is queued for the
ordinary analysis pass (the worker spends on it as it would for an attach), so
run --apply where REDIS_URL is production's, i.e. on the worker:

  railway ssh --service worker -- python -m tools.merge_duplicates --apply --limit 20
  railway ssh --service worker -- python -m tools.merge_duplicates --events --apply --limit 20

A dry run from a laptop needs DATABASE_URL (the Postgres public proxy, as
postgresql+asyncpg://; the read-only role is enough); --events also needs
OPENROUTER_API_KEY, and a local REDIS_URL keeps its spend off production's ledger.

Over all history (T-063): --events --days 400 walks 7-day windows back from now,
each overlapping the next by the 72h pair window (so every pair that may merge
lies inside one), under a 30 s statement timeout. A record planned in two windows
takes its most certain merge once; a merge that would chain (its survivor folded
elsewhere, or its copy another's survivor) is held, and the next run plans it.
Each answer is appended to .context/merge_pair_verdicts.jsonl as it comes:
a stopped run is resumed by running it again, and --apply keeps the file's
answers in event_match_verdicts before it folds. --budget-usd caps Jev's spend
(default $1); --count-only asks nobody and prints the pairs a run would ask —
a floor, since pairs a later round wants judged directly are not known yet.
Every run writes a 60-row sample beside its CSV.

--apply journals every fold (a JSONL line, written inside the fold's own
transaction under its lock, so on disk before it commits, and only for a fold
that is tried;
--journal <path> to choose the file) and --revert <journal> undoes them, newest
first: the copy is un-merged and gets back its members (with their match types),
the rows the fold moved or dropped as twins (actors, lens unlocks, claim, clip
and X-post verdicts, story verdicts), its thread links and agent sessions, and
both records' clocks and the survivor's image. NOT restored: the copy's
impacts (deleted; the analysis pass writes them again) and legacy perspectives, its
story placement (story_events, stories), articles that joined the survivor after
the fold, and pages already served. --revert exits non-zero on a missing or
empty journal, or when any entry is skipped.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import json
import random
import sys
import uuid
from collections import Counter
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import text

from common.db import QUERY_CANCELED, session_scope, sqlstate_in_chain
from correlation import merge
from correlation.consumer import _rebuild_projection, mark_event_dirty
from tools.repair_attaches import (
    _lines,
    append_line,
    journal,
    open_journal,
    revert_journal,
    sample,
    store_verdicts,
)

OUT = Path(".context")
PAIRS = OUT / "merge_pair_verdicts.jsonl"  # the --events dry run's answers, one JSON line a call
TIMEOUT = "30s"  # production's read-only role caps every statement here anyway
WINDOW_DAYS = 7  # _served read 7 days in 18.2 s on production (2026-12-12): no wider


async def _facts(s, ids: set) -> dict:
    rows = (
        await s.execute(
            text(
                "SELECT e.id, e.title, e.first_seen_at, e.projection->>'source_count' AS publishers, "
                "(SELECT string_agg(x, ' ') FROM jsonb_array_elements_text(e.projection->'source_slugs') x) AS outlets, "
                "(SELECT count(*) FROM event_memberships m WHERE m.event_id = e.id) AS n "
                "FROM events e WHERE e.id = ANY(CAST(:ids AS uuid[]))"
            ),
            {"ids": [str(i) for i in ids]},
        )
    ).mappings().all()
    return {r["id"]: r for r in rows}


def _write_csv(path: Path, merges, skips, facts) -> list[dict]:
    def row(action, absorbed, survivor, noul, via=None):
        a, s = facts.get(absorbed, {}), facts.get(survivor, {})
        return {
            "action": action,
            "absorbed_id": absorbed, "survivor_id": survivor, "via_id": via or "",
            "noul": f"{noul:.3f}",
            "absorbed_members": a.get("n", ""), "survivor_members": s.get("n", ""),
            "absorbed_publishers": a.get("publishers", ""), "survivor_publishers": s.get("publishers", ""),
            "absorbed_first_seen": a.get("first_seen_at", ""), "survivor_first_seen": s.get("first_seen_at", ""),
            "absorbed_outlets": a.get("outlets", ""), "survivor_outlets": s.get("outlets", ""),
            "absorbed_title": a.get("title", ""), "survivor_title": s.get("title", ""),
        }

    rows = ([row("merge", m.absorbed, m.survivor, m.noul, m.via) for m in merges]
            + [row(f"skip: {k.reason}", k.absorbed, k.candidate, k.noul) for k in skips])
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(row("", None, None, 0.0)))
        w.writeheader()
        w.writerows(rows)
    return rows


async def _plan_verdicts():
    async with session_scope() as s:
        await s.execute(text("SET TRANSACTION READ ONLY"))
        await s.execute(text("SET LOCAL statement_timeout = '30s'"))
        merges, skips = await merge.plan(s)
    print(f"{len(merges)} merges planned into {len({m.survivor for m in merges})} survivors "
          f"({sum(m.via is not None for m in merges)} resolved through a copy); {len(skips)} skipped")
    for reason, n in Counter(k.reason.split(" (")[0] for k in skips).most_common():
        print(f"  skip {n:4} | {reason}")
    return merges, skips


def _filed_pairs() -> dict[frozenset, float]:
    """Earlier dry runs' answers, as plan_events reads them: the doubtful way counts."""
    out: dict[frozenset, float] = {}
    for line in _lines(PAIRS):
        for eid, noul, _ in line["scored"]:
            k = frozenset((uuid.UUID(line["asker"]), uuid.UUID(eid)))
            out[k] = min(out.get(k, 1.0), noul)
    return out


def _file_pair(known: dict, founder, asker, scored, model) -> None:
    """One call's answers, on disk as they come."""
    append_line(PAIRS, {"founder": str(founder), "asker": str(asker), "model": model,
                        "scored": [[str(c.event_id), p, c.distance] for c, p in scored]})
    for c, p in scored:
        k = frozenset((asker, c.event_id))
        known[k] = min(known.get(k, 1.0), p)


def one_star(merges: list[merge.Merge]) -> tuple[list[merge.Merge], list[merge.Merge]]:
    """Overlapping windows' merges, most certain first: each copy once, and never
    a merge whose survivor is folded or whose copy is a survivor (a chain)."""
    kept: list[merge.Merge] = []
    held: list[merge.Merge] = []
    absorbed: set = set()
    survivors: set = set()
    for m in sorted(merges, key=lambda m: (-m.noul, str(m.absorbed))):
        if m.absorbed in absorbed:
            continue
        if m.absorbed in survivors or m.survivor in absorbed:
            held.append(m)
            continue
        kept.append(m)
        absorbed.add(m.absorbed)
        survivors.add(m.survivor)
    return kept, held


async def _plan_events(days: int, budget: float, count_only: bool,
                       window: int = WINDOW_DAYS, sample: int = 0, seed: int = 0) -> tuple[list, list, int] | None:
    """--events over `days`, in `window`-day windows back from now. Count-only
    windows do not overlap, so no pair is counted twice (and none is asked).
    `sample` reads that many windows drawn by `seed` instead of all of them: a
    budget stop keeps only the newest windows, a draw is spread over the span."""
    known = _filed_pairs()
    now = datetime.now(UTC)
    step = timedelta(days=window) - (timedelta(0) if count_only else merge.PAIR_WINDOW)
    spent, merges, t = 0.0, [], Counter()
    ends = [now - i * step for i in range(-(-timedelta(days=days) // step))]
    if sample:
        every = len(ends)
        ends = sorted(random.Random(seed).sample(ends, min(sample, every)), reverse=True)
        print(f"A SAMPLE: {len(ends)} of {every} {window}-day windows (seed {seed}); every count below is the sample's")
    for end in ends:
        for attempt in (1, 2):
            try:
                p = await merge.plan_events(
                    days=window, end=end, timeout=TIMEOUT, known=known,
                    budget=0.0 if count_only else max(budget - spent, 0.0),
                    on_judged=lambda *x: _file_pair(known, *x),
                )
                break
            except Exception as exc:
                # A window's first read from disk can pass the 30 s cap (28.8 s cold, 4.4 s
                # warm on 2026-12-14); the cancelled read leaves its pages cached for the second.
                # 57014 is also an operator's pg_cancel_backend ("due to user request"): never read that again.
                if attempt == 2 or not sqlstate_in_chain(exc, {QUERY_CANCELED}) or "statement timeout" not in str(exc):
                    raise
                print(f"  window to {end:%Y-%m-%d %H:%M}: statement timeout on a cold read; reading it again", flush=True)
        spent += p.cost
        merges += p.merges
        t.update(records=p.records, candidates=p.candidates, reused=p.reused, calls=p.calls, pairs=p.pairs,
                 failed=p.failed, unasked=p.unasked)
        print(f"  window to {end:%Y-%m-%d %H:%M}: {p.records} records, {p.calls} calls, ${spent:.4f} so far", flush=True)
    print(f"{t['records']} records (windows overlap: some twice); {t['candidates']} gist pairs, {t['reused']} answered before")
    if count_only:
        print(f"would ask Jev about at least {t['unasked']} pairs (a floor: pairs a later round wants judged directly "
              "are not known until the first answers come); none asked")
        return None
    print(f"Jev: {t['calls']} calls, {t['pairs']} pairs, cost ${spent:.4f}")
    if t["unasked"]:
        print(f"budget exhausted (${budget:.2f}): {t['unasked']} pairs left unasked")
    if t["failed"]:
        print(f"{t['failed']} pairs failed: unjudged, asked again on the next run")
    kept, held = one_star(merges)
    sizes = Counter(m.survivor for m in kept)
    print(f"{len(kept)} merges planned into {len(sizes)} survivors; {len(held)} held (they would chain: next run)")
    return kept, [merge.Skip(m.absorbed, m.survivor, m.noul, "held: would chain across windows; the next run plans it")
                  for m in held], t["unasked"] + t["failed"]


async def snapshot_fold(s, m: merge.Merge) -> dict:
    """What a revert needs, read in merge.apply's own transaction, under its
    lock, once the fold is certain to be tried (merge.apply's `note`)."""
    ids = {"a": str(m.absorbed), "s": str(m.survivor)}

    async def rows(sql: str) -> list:
        return list((await s.execute(text(sql), ids)).scalars().all())

    keyed = {}
    for table, keys in merge.KEYED.items():
        twin = " AND ".join(f"x.{k} = t.{k}" for k in keys)
        keyed[table] = [{"row": r, "twin": tw} for r, tw in (await s.execute(text(
            f"SELECT to_jsonb(t), EXISTS (SELECT 1 FROM {table} x WHERE x.event_id = :s AND {twin}) "
            f"FROM {table} t WHERE t.event_id = :a"), ids)).all()]
    return {
        "kind": "fold", "absorbed": ids["a"], "survivor": ids["s"], "noul": m.noul,
        "events": await rows("SELECT jsonb_build_object('id', id, 'image_url', image_url, "
                             "'last_updated_at', last_updated_at) FROM events WHERE id IN (:a, :s)"),
        "memberships": await rows("SELECT jsonb_build_object('id', id, 'match_type', match_type, 'match_score', "
                                  "match_score, 'is_survivor', is_survivor) FROM event_memberships WHERE event_id = :a"),
        "keyed": keyed,
        "links": await rows("SELECT to_jsonb(l) FROM event_links l WHERE :a IN (l.from_event_id, l.to_event_id)"),
        "sessions": await rows("SELECT id::text FROM agent_sessions WHERE event_id = :a"),
        "repointed": await rows("SELECT id::text FROM events WHERE merged_into = :a"),
    }


def journaller(path: Path, m: merge.Merge):
    """merge.apply's `note`: the fold's snapshot, on disk before the fold commits."""
    async def note(s) -> None:
        journal(path, await snapshot_fold(s, m))
    return note


async def revert_fold(e: dict) -> str:
    """Un-merge a journalled fold; says what it restored and what it did not."""
    ids = {"a": e["absorbed"], "s": e["survivor"]}
    async with session_scope() as s:
        await s.execute(text(merge.MATCH_OR_CREATE_LOCK))
        state = dict((await s.execute(text("SELECT id::text, merged_into::text FROM events WHERE id IN (:a, :s) FOR UPDATE"),
                                      ids)).all())
        if state.get(e["absorbed"]) != e["survivor"] or state.get(e["survivor"]) is not None:
            return ("skipped: no such fold on record — the fold may never have committed (its line is written "
                    "before the commit); else already reverted, or its survivor was folded since (revert newer entries first)")
        on_survivor = (await s.execute(text(
            "SELECT count(*) FROM event_memberships WHERE event_id = :s AND id = ANY(CAST(:i AS uuid[]))"
        ), {**ids, "i": [x["id"] for x in e["memberships"]]})).scalar_one()
        if e["memberships"] and not on_survivor:
            return "skipped: none of its members is on the survivor any more; un-merging would leave an empty record"

        async def run(sql: str, rows) -> int:
            return (await s.execute(text(sql), {**ids, "r": json.dumps(rows)})).rowcount

        await run("UPDATE events SET merged_into = NULL WHERE id = :a", [])
        await s.execute(text("UPDATE events SET merged_into = :a WHERE id = ANY(CAST(:r AS uuid[]))"),
                        {"a": e["absorbed"], "r": e["repointed"]})
        members = await run(
            "UPDATE event_memberships m SET event_id = :a, match_type = r.match_type, match_score = r.match_score, "
            "is_survivor = r.is_survivor FROM jsonb_populate_recordset(NULL::event_memberships, CAST(:r AS jsonb)) r "
            "WHERE m.id = r.id AND m.event_id = :s", e["memberships"])
        held = 0
        for table, keys in merge.KEYED.items():
            moved = [x["row"] for x in e["keyed"][table] if not x["twin"]]
            # The moved row itself: by its id where it has one, else by its key (its primary key, with event_id).
            on = "x.id = r.id" if moved and "id" in moved[0] else " AND ".join(f"x.{k} = r.{k}" for k in keys)
            await run(f"DELETE FROM {table} x USING jsonb_populate_recordset(NULL::{table}, CAST(:r AS jsonb)) r "
                      f"WHERE x.event_id = :s AND {on}", moved)
            held += await run(f"INSERT INTO {table} SELECT * FROM jsonb_populate_recordset(NULL::{table}, "
                              "CAST(:r AS jsonb)) ON CONFLICT DO NOTHING", [x["row"] for x in e["keyed"][table]])
        await s.execute(text("DELETE FROM event_links WHERE id = ANY(CAST(:i AS uuid[]))"), {"i": [x["id"] for x in e["links"]]})
        links = await run("INSERT INTO event_links SELECT * FROM jsonb_populate_recordset(NULL::event_links, "
                          "CAST(:r AS jsonb)) ON CONFLICT DO NOTHING", e["links"])
        await s.execute(text("UPDATE agent_sessions SET event_id = :a WHERE id = ANY(CAST(:i AS uuid[]))"),
                        {"a": e["absorbed"], "i": e["sessions"]})
        for event_id in (e["absorbed"], e["survivor"]):
            await _rebuild_projection(uuid.UUID(event_id), session=s, touch=False)
        await run("UPDATE events x SET image_url = r.image_url, last_updated_at = r.last_updated_at "
                  "FROM jsonb_to_recordset(CAST(:r AS jsonb)) AS r(id uuid, image_url text, last_updated_at timestamptz) "
                  "WHERE x.id = r.id", e["events"])
    for event_id in (e["absorbed"], e["survivor"]):
        await mark_event_dirty(uuid.UUID(event_id))
    return (f"restored: {members} of {len(e['memberships'])} member(s), {held} of "
            f"{sum(len(v) for v in e['keyed'].values())} held rows, {links} of {len(e['links'])} links. Not restored: "
            "its impacts (queued for analysis) and legacy perspectives, its story placement, articles that joined the survivor since")


async def _revert(path: Path) -> int:
    return await revert_journal(path, revert_fold, lambda e: f"{e['absorbed']} out of {e['survivor']}")


MISMATCHED = """
    SELECT e.id FROM events e
    JOIN event_memberships m ON m.event_id = e.id AND m.match_type = 'new_event'
    JOIN enrichments en ON en.article_id = m.article_id
    WHERE e.merged_into IS NULL
      AND EXISTS (SELECT 1 FROM events c WHERE c.merged_into = e.id)
      AND e.summary IS DISTINCT FROM en.summary
    ORDER BY e.id
"""


# Records an older fold left with two or more founders: the rebuild orders the
# founder first, so a record must have one. The one whose English headline IS
# the record's title keeps it (the title was copied from it), else the earliest.
MULTI_FOUNDER = """
    SELECT m.id, m.event_id,
           row_number() OVER (PARTITION BY m.event_id
                              ORDER BY (en.shared_fields->>'headline' = e.title) DESC NULLS LAST, m.created_at, m.id) AS rank
    FROM event_memberships m
    JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
    LEFT JOIN enrichments en ON en.article_id = m.article_id
    WHERE m.match_type = 'new_event'
      AND m.event_id IN (SELECT event_id FROM event_memberships WHERE match_type = 'new_event'
                         GROUP BY event_id HAVING count(*) > 1)
"""


async def _resummarise(apply: bool) -> int:
    from correlation.consumer import _rebuild_projection

    async with session_scope() as s:
        multi = (await s.execute(text(MULTI_FOUNDER))).all()
        ids = set((await s.execute(text(MISMATCHED))).scalars().all())
    retag = [r.id for r in multi if r.rank > 1]
    ids |= {r.event_id for r in multi}
    print(f"{len({r.event_id for r in multi})} records have more than one founder ({len(retag)} to retag 'merged'); "
          f"{len(ids)} records to rebuild in all")
    if not apply:
        print("dry run — pass --apply to rebuild them (without moving them up the feed)")
        return 0
    async with session_scope() as s:
        await s.execute(text("UPDATE event_memberships SET match_type = 'merged' WHERE id = ANY(CAST(:i AS uuid[]))"),
                        {"i": [str(i) for i in retag]})
    for eid in sorted(ids):
        await _rebuild_projection(eid, touch=False)
    async with session_scope() as s:
        left = len((await s.execute(text(MISMATCHED))).scalars().all())
    print(f"rebuilt {len(ids)}; {left} still differ")
    return 0


async def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--events", action="store_true", help="judge records against records (calls Jev)")
    ap.add_argument("--days", type=int, default=7, help="with --events: records first seen in the last N days")
    ap.add_argument("--budget-usd", type=float, default=merge.PAIR_BUDGET_USD, help="with --events: stop asking Jev here")
    ap.add_argument("--count-only", action="store_true", help="with --events: print the pairs a run would ask; ask none")
    ap.add_argument("--window-days", type=int, default=WINDOW_DAYS,
                    help="with --events: days a statement reads (a cold 7-day read can pass the read-only role's 30 s)")
    ap.add_argument("--sample-windows", type=int, default=0,
                    help="with --events: read this many windows drawn at random over --days, not all (a dry run only)")
    ap.add_argument("--seed", type=int, default=0, help="with --sample-windows: the draw")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--journal", type=Path, default=None, help="with --apply: the journal file (default under .context/)")
    ap.add_argument("--revert", type=Path, default=None, help="undo the folds a journal holds, newest first")
    ap.add_argument("--resummarise", action="store_true")
    ap.add_argument("--min", type=float, default=None,
                    help="merge floor (default: PRISM_EVENT_VERIFY_MIN); never changes the live attach floor")
    a = ap.parse_args(argv)
    if timedelta(days=a.window_days) <= (timedelta(0) if a.count_only else merge.PAIR_WINDOW):
        ap.error("--window-days must be longer than the 72h pair window (any positive count with --count-only)")
    if a.min is not None and not 0.5 <= a.min <= 1.0:
        ap.error("--min is a Jev probability floor between 0.5 and 1.0")
    if a.sample_windows < 0:
        ap.error("--sample-windows takes a count of windows, 0 for all of them")
    if a.sample_windows and a.apply:
        ap.error("--sample-windows is for a dry run: an apply folds every window or says which it left")
    merge.MERGE_MIN = a.min
    if a.revert:
        return await _revert(a.revert)
    if a.resummarise:
        return await _resummarise(a.apply)
    if a.apply:
        try:
            jpath = open_journal(a.journal, "merge_duplicates")
        except OSError as exc:
            print(f"refusing: the journal cannot be opened for append ({exc})")
            return 1
        print(f"journal: {jpath}")

    incomplete = 0
    if a.events:
        planned = await _plan_events(a.days, a.budget_usd, a.count_only, a.window_days, a.sample_windows, a.seed)
        if planned is None:
            return 0
        merges, skips, incomplete = planned
    else:
        merges, skips = await _plan_verdicts()
    if not merges and not skips:
        print("0 rows: no CSV written")
        return 1 if incomplete else 0
    async with session_scope() as s:
        await s.execute(text("SET TRANSACTION READ ONLY"))
        await s.execute(text(f"SET LOCAL statement_timeout = '{TIMEOUT}'"))
        facts = await _facts(s, {m.absorbed for m in merges} | {m.survivor for m in merges}
                             | {k.absorbed for k in skips} | {k.candidate for k in skips})
    todo = merges[: a.limit] if a.limit is not None else merges

    OUT.mkdir(exist_ok=True)
    path = OUT / (f"merge_duplicates{'_events' if a.events else ''}_{datetime.now(UTC):%Y%m%dT%H%M%SZ}"
                  f"{'_PARTIAL' if incomplete else ''}.csv")
    rows = _write_csv(path, merges, skips, facts)
    print(f"wrote {path}")
    picked = sample(rows, lambda r: (r["action"].split(":")[0], int(float(r["noul"]) * 20) / 20),
                    path.with_suffix(".sample.csv"))
    print(f"wrote {picked}")
    if incomplete:
        print("incomplete: the CSV and sample are marked PARTIAL; nothing applied")
        return 1
    if not a.apply:
        print("dry run — pass --apply to merge" + (f" the first {len(todo)}" if a.limit is not None else ""))
        return 0

    if a.events:
        kept = await store_verdicts([
            {"article_id": x["founder"], "event_id": c, "noul": p, "story_noul": None, "gist_distance": d,
             "model": x["model"], "mode": merge.PAIR_MODE} for x in _lines(PAIRS) for c, p, d in x["scored"]])
        print(f"kept {kept} filed answers (event_match_verdicts, mode '{merge.PAIR_MODE}'); the rest were on record")
    done = 0
    for i, m in enumerate(todo, 1):
        if await merge.apply(m, note=journaller(jpath, m)):
            done += 1
        if i % 50 == 0 or i == len(todo):
            print(f"  {i}/{len(todo)} tried, {done} merged", flush=True)
    print(f"merged {done} of {len(todo)}; {len(todo) - done} had nothing to do or changed since the plan")
    print(f"journal: {jpath}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
