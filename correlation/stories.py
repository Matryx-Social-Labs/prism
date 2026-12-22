"""Stories that persist: a record joins one story at birth, on the judge's word.

WHY NOT A PARTITION. The old story layer was a global partition rebuilt every
15 minutes and kept only while a story trended. CPM over a mutual-kNN graph
(k=4) caps a community near 25 records, so a developing story of 100 shatters:
on 2026-10-01 the Iran war's 360 records sat in 198 groups and Flydubai's 102 in
35. Retrieval was never the limit — a story sibling is among a record's four
nearest neighbours 97-100% of the time — the density cut was. A record needs
one confirmed neighbour in its story, not a dense community.

HOW. The stories of the record's nearest earlier records by founder gist, and
the story of any record the verifier linked it to as a later development, are
proposed (at most CANDIDATES). One Jev call asks, per story, whether the record
is part of it — judged against the story's founding report (a running story's
scope instead), its latest report and its two members nearest the record — and
what kind of development it is (verify.FACETS). The best story at or above
prism_story_min takes it; otherwise the record founds a story. Star to the
story, never record to record, so nothing chains. Prototype on 12,941 records
(24 Sep-1 Oct): Flydubai 13% -> 92% in one story; precision 0.92-0.97 on 60 read.

A failed or slow judge founds a story, as a failed record judgement founds a
record: the cheaper mistake, merged later.
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import NamedTuple

from sqlalchemy import Row, text
from sqlalchemy.ext.asyncio import AsyncSession

from common import timings
from common.config import get_settings
from common.db import wait_for_xact_lock
from common.decisions import Choice, ChoiceAnswer, Noul, NoulAnswer, decide
from common.logging import get_logger
from common.stream import get_redis
from common.text import detect_script, slugify
from correlation.verify import FACETS, PART_OF_STORY, VERIFY_TIMEOUT_S, ann_scan

logger = get_logger(__name__)

NEIGHBOUR_DIST = 0.11  # founder-gist cosine distance (mE5) for a record to propose its story
CANDIDATES = 3
# A big story (BIG_STORY records or more, or a running story) is also proposed by
# its centroid, the mean of its members' gists: for Iran-war records the story
# missed, the story was among the nearest 3 by centroid for 73% against 52% by
# nearest member; Ukraine 100% against 38% (2026-10-02). The judge still decides.
BIG_STORY = 20
CENTROID_CANDIDATES = 2
WINDOW_DAYS = 14
NEAR_MEMBERS = 2
ANN = 200  # nearest in-window founder gists the index scan returns before grouping by story
HEAT_H = 6  # velocity: distinct outlets reporting on the story within six hours


def _vec(v) -> str:
    return "[" + ",".join(f"{float(x):.7f}" for x in v) + "]"


# Cast, hero and regions of many stories in one read, from (story key, member) pairs.
# The hero is the most-covered, most-recent member (the card's title + image + regions/sector).
_FACTS = """
WITH m AS (SELECT DISTINCT * FROM unnest(CAST(:keys AS text[]), CAST(:ids AS uuid[])) AS m(story, event_id)),
named AS (
    SELECT m.story, ent.name, count(DISTINCT ee.event_id) AS n
    FROM m JOIN event_entities ee ON ee.event_id = m.event_id
    JOIN entities ent ON ent.id = ee.entity_id AND ent.entity_type IN ('person', 'organization')
    GROUP BY m.story, ent.name HAVING count(DISTINCT ee.event_id) >= 2
),
hero AS (
    SELECT DISTINCT ON (m.story) m.story, e.id, e.title, e.sector,
           (SELECT h->>'title'
            FROM jsonb_array_elements(
                     CASE WHEN jsonb_typeof(e.projection->'headlines') = 'array'
                          THEN e.projection->'headlines' ELSE '[]'::jsonb END) h
            WHERE h->>'lang' = 'en' AND coalesce(h->>'title', '') <> ''
            LIMIT 1) AS en_title
    FROM m JOIN events e ON e.id = m.event_id
    ORDER BY m.story, (SELECT count(*) FROM event_memberships em WHERE em.event_id = e.id) DESC,
             e.last_updated_at DESC, e.id
)
SELECT h.story, h.id AS hero_event_id, h.title AS hero_title, h.en_title AS hero_en_title, h.sector,
       ARRAY(SELECT name FROM named WHERE named.story = h.story ORDER BY n DESC, name LIMIT 8) AS "cast",
       ARRAY(SELECT DISTINCT r FROM m JOIN events e ON e.id = m.event_id, unnest(e.regions) r
             WHERE m.story = h.story AND r IS NOT NULL) AS regions
FROM hero h
"""


async def _facts_by_story(session: AsyncSession, members: dict[str, list[str]]) -> dict[str, dict]:
    """{story key: cast, hero, sector, regions} for every story in `members`, one statement."""
    pairs = [(k, e) for k, ids in members.items() for e in ids]
    rows = (await session.execute(text(_FACTS), {"keys": [k for k, _ in pairs], "ids": [e for _, e in pairs]})).all()
    return {r.story: {"cast": list(r.cast), "hero_event_id": str(r.hero_event_id), "hero_title": r.hero_title,
                      "hero_en_title": r.hero_en_title, "sector": r.sector, "regions": sorted(r.regions)}
            for r in rows}


def _label(cast: list[str], hero_title: str | None, hero_en_title: str | None = None) -> str:
    """The story's headline, not its cast list.

    This used to return the top three protagonists and fall back to the headline
    only when the cast was empty — backwards. Trending read as
    "BJP · Amit Shah · Asom Gana Parishad" where the news belonged
    ("Assam flood toll rises: 21 killed in a day; over 5.6 lakh affected"). The
    cast names who is involved and never says what happened, and the fallback was
    effectively dead: 0 of 27 active stories had an empty cast.

    The hero's own title is Prism's headline and leads when it is readable. The
    English headline in the projection is an OUTLET's, clickbait and all ("…Here's
    all you need to know", audit 2026-09-27), so it is only the fallback for a
    title in a script the English-only page cannot show: 5 of the 10 most
    trending heroes once carried Devanagari or Kannada titles. Cast survives as
    the last resort for the 3-of-24 case where the hero has neither, since three
    readable names beat an unreadable sentence.
    """
    if hero_title and detect_script(hero_title) == "latin":
        return hero_title
    if hero_en_title:
        return hero_en_title
    return " · ".join(cast[:3]) if cast else (hero_title or "Developing story")


def story_slug(label: str, sid: uuid.UUID) -> str:
    """A shareable story URL: readable prefix + id suffix for uniqueness.

    ASCII-restricted, unlike an ENTITY slug. The two are different jobs sharing one
    normaliser: an entity slug is an IDENTITY and must keep its script, or names in
    eight languages collapse into a single row. A story slug is a URL, and a
    Devanagari label here would produce a percent-encoded link that reads as line
    noise. Stripping leaves the fallback intact, so a fully non-Latin label
    degrades to `story-<id>` — readable, and still unique.
    """
    prefix = "".join(ch for ch in slugify(label) if ch.isascii())[:48].strip("-")
    return f"{prefix or 'story'}-{sid.hex[:6]}"


async def _record(session: AsyncSession, event_id: uuid.UUID):
    return (
        await session.execute(
            text(
                """
                SELECT e.id, e.title, e.summary, e.merged_into,
                       coalesce(e.first_published_at, e.first_seen_at) AS at,
                       (SELECT a.gist_embedding::text FROM event_memberships m JOIN articles a ON a.id = m.article_id
                        WHERE m.event_id = e.id AND m.match_type = 'new_event' LIMIT 1) AS gist,
                       EXISTS (SELECT 1 FROM story_events se WHERE se.event_id = e.id) AS placed
                FROM events e WHERE e.id = :e
                """
            ),
            {"e": str(event_id)},
        )
    ).one_or_none()


async def _candidates(session: AsyncSession, rec) -> list[tuple[uuid.UUID, float | None]]:
    """(story, nearest member's gist distance) — a verified follow-up's story first."""
    found: dict[uuid.UUID, float | None] = {}
    linked = (
        await session.execute(
            text(
                """
                SELECT DISTINCT se.story_id FROM event_links l
                JOIN story_events se ON se.event_id = CASE WHEN l.to_event_id = :e THEN l.from_event_id ELSE l.to_event_id END
                JOIN stories s ON s.id = se.story_id AND s.merged_into IS NULL
                WHERE (l.to_event_id = :e OR l.from_event_id = :e) AND l.method = 'verified' AND l.relation = 'leads_to'
                """
            ),
            {"e": str(rec.id)},
        )
    ).scalars().all()
    for sid in linked:
        found[sid] = None
    if rec.gist is not None:
        await ann_scan(session)  # the window is applied inside the HNSW scan
        rows = (
            await session.execute(
                text(
                    f"""
                    WITH near AS MATERIALIZED (
                        SELECT a.id, a.gist_embedding <=> CAST(:vec AS vector) AS d
                        FROM articles a
                        WHERE a.gist_embedding IS NOT NULL
                          AND a.created_at >= CAST(:at AS timestamptz) - interval '{WINDOW_DAYS + 1} days'
                        ORDER BY a.gist_embedding <=> CAST(:vec AS vector)
                        LIMIT :ann
                    )
                    SELECT se.story_id, min(near.d) AS d
                    FROM near
                    JOIN event_memberships m ON m.article_id = near.id AND m.match_type = 'new_event'
                    JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
                    JOIN story_events se ON se.event_id = e.id
                    JOIN stories s ON s.id = se.story_id AND s.merged_into IS NULL
                    WHERE near.d <= :maxd
                      AND coalesce(e.first_published_at, e.first_seen_at)
                          BETWEEN CAST(:at AS timestamptz) - interval '{WINDOW_DAYS} days'
                              AND CAST(:at AS timestamptz) + interval '1 hour'
                    GROUP BY se.story_id
                    ORDER BY d, se.story_id
                    LIMIT :k
                    """
                ),
                {"vec": rec.gist, "at": rec.at, "maxd": NEIGHBOUR_DIST, "k": CANDIDATES, "ann": ANN},
            )
        ).all()
        for r in rows:
            found.setdefault(r.story_id, float(r.d))
    found = dict(list(found.items())[:CANDIDATES])
    if rec.gist is not None:
        for r in await _big_story_centroids(session, rec):
            found.setdefault(r.story_id, float(r.d))
    return list(found.items())


# A story's live members' founder gists: the centroid's terms.
_MEMBER_GISTS = """
    JOIN story_events se ON se.story_id = big.story_id
    JOIN events e ON e.id = se.event_id AND e.merged_into IS NULL
    JOIN event_memberships m ON m.event_id = e.id AND m.match_type = 'new_event'
    JOIN articles a ON a.id = m.article_id AND a.gist_embedding IS NOT NULL
"""


def _big_sql(at: str) -> str:
    """The big stories moving in the window ending `at`: BIG_STORY records or a running story."""
    return f"""
    SELECT s.id AS story_id, s.gist_sum, s.last_updated_at FROM stories s
    JOIN story_events se ON se.story_id = s.id
    WHERE s.merged_into IS NULL AND s.last_updated_at >= {at} - interval '{WINDOW_DAYS} days'
    GROUP BY s.id
    HAVING count(*) >= :big OR s.scope IS NOT NULL
"""


# Finding the big stories scans the window's stories and groups their story_events
# (127 ms p50 on production, spikes to 7.6 s, on every placement and under the
# lock); handed the ids, the read is 1.7 ms p50. So a now-ish record (first
# reported within NOW_ISH_H) reads ids found at most BIG_IDS_TTL_S ago, over a
# window NOW_ISH_H wider, and the window, merges, size and sums are re-read per
# record. ponytail: inside the TTL a story is not proposed by its centroid until
# the ids are found again when it crosses BIG_STORY records or is a new running
# story (2-8 stories a day on production), or when it sat idle past the window
# and a new member revives it; its nearest members still propose it. Upgrade
# path: recompute the ids in refresh_stories, or add a story to the list in _join
# when it crosses BIG_STORY. Per process, not shared; two placements racing to
# fill it both find the same ids, and the last write wins harmlessly.
BIG_IDS_TTL_S = 600
NOW_ISH_H = 24
_big_ids: tuple[float, list[str]] | None = None  # (monotonic time found, story ids)

# The size test is the discovery's (BIG_STORY records or a running story), read
# from ix_story_events_story and stopped at BIG_STORY rows per story: a record
# merge (correlation/merge.py) deletes story_events rows, so a story can shrink.
_BIG_BY_IDS = f"""
    SELECT s.id AS story_id, s.gist_sum FROM stories s
    WHERE s.id = ANY(CAST(:ids AS uuid[])) AND s.merged_into IS NULL
      AND s.last_updated_at >= CAST(:at AS timestamptz) - interval '{WINDOW_DAYS} days'
      AND (s.scope IS NOT NULL
           OR (SELECT count(*) FROM (SELECT 1 FROM story_events se WHERE se.story_id = s.id LIMIT :big) n) >= :big)
"""


async def _big_story_ids(session: AsyncSession) -> list[str]:
    sql = _big_sql(f"(now() - interval '{NOW_ISH_H} hours')")
    return [str(r.story_id) for r in await session.execute(text(sql), {"big": BIG_STORY})]


async def _cached_big_ids(session: AsyncSession, at: datetime) -> list[str] | None:
    """The big stories' ids for a now-ish record; None (find them in the query, as
    before) for an older one: tools/assign_stories and backfills."""
    global _big_ids
    if at < datetime.now(UTC) - timedelta(hours=NOW_ISH_H):
        return None
    if _big_ids is None or time.monotonic() - _big_ids[0] >= BIG_IDS_TTL_S:
        _big_ids = (time.monotonic(), await _big_story_ids(session))
    return _big_ids[1]


async def _big_story_centroids(session: AsyncSession, rec):
    """The big stories moving in the window whose centroid is nearest the record:
    the stored sum (cosine distance is scale-free, so it ranks as the average),
    or the average of the member gists while the sum is unknown (NULL)."""
    ids = await _cached_big_ids(session, rec.at)
    big = _big_sql("CAST(:at AS timestamptz)") if ids is None else _BIG_BY_IDS
    return (
        await session.execute(
            text(
                f"""
                WITH big AS MATERIALIZED ({big})
                SELECT story_id, gist_sum <=> CAST(:vec AS vector) AS d FROM big WHERE gist_sum IS NOT NULL
                UNION ALL
                SELECT big.story_id, avg(a.gist_embedding) <=> CAST(:vec AS vector) AS d
                FROM big {_MEMBER_GISTS}
                WHERE big.gist_sum IS NULL
                GROUP BY big.story_id
                ORDER BY d, story_id
                LIMIT :k
                """
            ),
            {"vec": rec.gist, "at": rec.at, "big": BIG_STORY, "k": CENTROID_CANDIDATES, "ids": ids},
        )
    ).all()


def _report_block(rec) -> str:
    return f"First reported {rec.at:%Y-%m-%d %H:%M}.\nHeadline: {rec.title}\nSummary: {(rec.summary or '')[:400]}"


async def _near_members(session: AsyncSession, story_id: uuid.UUID, rec) -> list[str]:
    """Titles of the story's NEAR_MEMBERS members nearest the record (PRISM_STORY_NEAR).
    A prepared statement's first five runs per connection get a custom plan (HNSW
    for a story of ~733+ members), the rest a generic one that sorts every member
    (856-1,407 ms on a 6,114-record story). exact: `+ 0` keeps the planner off the
    index on every run. ann: a custom plan on every run, so the planner picks the
    index for a big story (10.4 ms p50 on the largest) and a sort for a small one;
    the SET LOCALs hold to the end of the transaction."""
    dist = "a.gist_embedding <=> CAST(:vec AS vector)"
    if get_settings().prism_story_near == "ann":
        await ann_scan(session)  # story_merge reads blocks without _candidates' scan settings
        # Both stay in force for the rest of the transaction: every later statement
        # is custom-planned (each planned afresh, under a millisecond), and
        # story_merge's other vector query orders a CTE, so no index serves it.
        await session.execute(text("SET LOCAL plan_cache_mode = force_custom_plan"))
    else:
        dist = f"({dist}) + 0"
    return list(
        (
            await session.execute(
                text(
                    f"""
                    SELECT e.title FROM story_events x
                    JOIN events e ON e.id = x.event_id AND e.merged_into IS NULL
                    JOIN stories s ON s.id = x.story_id
                    JOIN event_memberships m ON m.event_id = e.id AND m.match_type = 'new_event'
                    JOIN articles a ON a.id = m.article_id
                    WHERE x.story_id = :s AND e.id IS DISTINCT FROM s.anchor_event_id AND a.gist_embedding IS NOT NULL
                    ORDER BY {dist} LIMIT :n
                    """
                ),
                {"s": str(story_id), "vec": rec.gist, "n": NEAR_MEMBERS},
            )
        ).scalars().all()
    )


async def _story_block(session: AsyncSession, story_id: uuid.UUID, rec) -> str:
    """The story as the judge reads it: its founding report (a running story's
    scope), its latest report, and the two members nearest the record."""
    s = (
        await session.execute(
            text(
                """
                SELECT s.scope, a.title, a.summary, coalesce(a.first_published_at, a.first_seen_at) AS at,
                       (SELECT count(*) FROM story_events x WHERE x.story_id = s.id) AS n,
                       (SELECT e.title FROM story_events x JOIN events e ON e.id = x.event_id
                        WHERE x.story_id = s.id AND e.merged_into IS NULL
                        ORDER BY coalesce(e.first_published_at, e.first_seen_at) DESC LIMIT 1) AS latest
                FROM stories s
                LEFT JOIN events a ON a.id = s.anchor_event_id
                WHERE s.id = :s
                """
            ),
            {"s": str(story_id)},
        )
    ).one()
    near = await _near_members(session, story_id, rec) if rec.gist is not None else []
    if s.scope:
        lines = [f"Running story: {s.scope}"]
    else:
        lines = [f"Story first reported {s.at:%Y-%m-%d %H:%M}, {s.n} records so far.",
                 f"Founding report: {s.title}. {(s.summary or '')[:300]}"]
    if s.latest and s.latest != s.title:
        lines.append(f"Latest report: {s.latest}")
    lines += [f"Also in this story: {t}" for t in near if t not in (s.title, s.latest)]
    return "\n".join(lines)


async def _judge(rec, blocks: list[str]) -> tuple[list[tuple[float, str]], str]:
    """(part-of-story, facet) per story block, one Jev call. Network only."""
    state = {"REPORT": _report_block(rec), **{f"STORY_{k}": b for k, b in enumerate(blocks, 1)}}
    questions: dict = {}
    for k in range(1, len(blocks) + 1):
        questions[f"part_{k}"] = Noul(instructions=PART_OF_STORY.format(a="REPORT", b=f"STORY_{k}"))
        questions[f"facet_{k}"] = Choice(instructions=f"What kind of development in STORY_{k} does REPORT report?",
                                         criteria=FACETS)
    async with timings.timed("jev.story-assign"):
        d = await asyncio.wait_for(decide(state, questions, trace_name="story-assign",
                                          metadata={"stage": "stories", "event_id": str(rec.id)}), VERIFY_TIMEOUT_S)
    out = []
    for k in range(1, len(blocks) + 1):
        part, facet = d.answers[f"part_{k}"], d.answers[f"facet_{k}"]
        assert isinstance(part, NoulAnswer) and isinstance(facet, ChoiceAnswer)
        out.append((part.noul, facet.choice if facet.choice in FACETS else "event"))
    return out, d.model or get_settings().prism_model_decide


async def _found(session: AsyncSession, rec, status: str) -> uuid.UUID:
    sid = uuid.uuid4()
    label = _label([], rec.title, None)
    await session.execute(
        text(
            """
            INSERT INTO stories (id, slug, label, "cast", member_event_ids, hero_event_id, anchor_event_id,
                                 source_count, velocity, status, first_seen_at, last_updated_at, gist_sum)
            VALUES (:id, :slug, :label, '[]'::jsonb, CAST(:members AS jsonb), :e, :e, 0, 0, :status, now(), now(),
                    CAST(:g AS vector))
            """
        ),
        # A shadow story keeps member_event_ids empty: search and the record page
        # find a record's story through it, and a shadow story is never served.
        # A founder with no gist leaves the sum unknown (NULL), not zero.
        {"id": str(sid), "slug": story_slug(label, sid), "label": label, "g": rec.gist,
         "members": "[]" if status == "shadow" else f'["{rec.id}"]', "e": str(rec.id), "status": status},
    )
    # clock_timestamp, not now(): the placement is visible when it is written, after
    # the judge, and story_visibility (common/freshness) measures exactly that.
    await session.execute(text("INSERT INTO story_events (event_id, story_id, facet, created_at) "
                               "VALUES (:e, :s, 'event', clock_timestamp())"),
                          {"e": str(rec.id), "s": str(sid)})
    return sid


async def _join(session: AsyncSession, rec, story_id: uuid.UUID, noul: float, facet: str) -> None:
    await session.execute(text("INSERT INTO story_events (event_id, story_id, noul, facet, created_at) "
                               "VALUES (:e, :s, :n, :f, clock_timestamp())"),
                          {"e": str(rec.id), "s": str(story_id), "n": noul, "f": facet})
    # The sum in one statement, never read-modify-write: a concurrent join's UPDATE
    # waits on this row and then adds to the committed value. A gistless record
    # adds nothing; an unknown (NULL) sum stays unknown until refresh_stories heals it.
    await session.execute(
        text("UPDATE stories SET member_event_ids = CASE WHEN status = 'shadow' THEN member_event_ids "
             "ELSE member_event_ids || CAST(:m AS jsonb) END, last_updated_at = now(), "
             "gist_sum = CASE WHEN CAST(:g AS vector) IS NULL THEN gist_sum ELSE gist_sum + CAST(:g AS vector) END "
             "WHERE id = :s"),
        {"m": f'["{rec.id}"]', "s": str(story_id), "g": rec.gist},
    )


def _placeable(rec) -> bool:
    return rec is not None and rec.merged_into is None and not rec.placed


class JudgeFailed(Exception):
    """The story judge failed or timed out: nothing was decided."""


class Decision(NamedTuple):
    story_id: uuid.UUID | None  # None: the record founds a story
    noul: float | None
    facet: str | None
    verdicts: list[dict]  # story_verdicts rows to keep


async def _decide(session: AsyncSession, rec: Row) -> Decision:
    """The story the record joins, from its candidates and one judge call. Reads
    and the judge only, no writes. Raises JudgeFailed when the judge does."""
    candidates = await _candidates(session, rec)
    if not candidates:
        return Decision(None, None, None, [])
    blocks = [await _story_block(session, sid, rec) for sid, _ in candidates]
    try:
        answers, model = await _judge(rec, blocks)
    except Exception as exc:
        raise JudgeFailed(str(exc)[:160]) from exc
    verdicts = [{"e": str(rec.id), "s": str(sid), "n": n, "f": f, "d": d, "m": model}
                for (sid, d), (n, f) in zip(candidates, answers, strict=True)]
    meta = await _meta(session, [sid for sid, _ in candidates])
    passing = [(sid, n, f) for (sid, _), (n, f) in zip(candidates, answers, strict=True)
               if sid in meta and n >= join_floor(meta[sid].scope)]
    if not passing:
        return Decision(None, None, None, verdicts)
    return Decision(*_established(meta, passing), verdicts)


async def _keep_verdicts(session: AsyncSession, verdicts: list[dict]) -> None:
    if verdicts:
        await session.execute(
            text("INSERT INTO story_verdicts (event_id, story_id, noul, facet, distance, model) "
                 "VALUES (:e, :s, :n, :f, :d, :m) ON CONFLICT (event_id, story_id) DO UPDATE "
                 "SET noul = EXCLUDED.noul, facet = EXCLUDED.facet, model = EXCLUDED.model"),
            verdicts,
        )


async def assign_story(session: AsyncSession, event_id: uuid.UUID, *, strict: bool = False) -> uuid.UUID | None:
    """Place one record in exactly one story (prism_stories shadow|live). Returns
    the story, or None when off, merged away or already placed. Serialised: two
    records of one new story arriving together must not found two stories.
    A failed judge founds a story (the merge pass folds it later), unless
    `strict` (the story loop), where JudgeFailed goes to the loop's retry."""
    mode = get_settings().prism_stories
    if mode not in ("shadow", "live"):
        return None
    # Read before the lock too: a record the story loop placed returns at once
    # instead of queueing behind another record's judge.
    if not _placeable(await _record(session, event_id)):
        return None
    await wait_for_xact_lock(session, "stories.assign")
    # Again under the lock (a fresh snapshot: _record is a plain SELECT): the other
    # path may have placed it while this one waited.
    rec = await _record(session, event_id)
    if not _placeable(rec):
        return None
    try:
        d = await _decide(session, rec)
    except JudgeFailed as exc:
        if strict:
            raise
        logger.warning("story_assign_failed", event_id=str(event_id), error=str(exc))
        d = None
    if get_settings().prism_story_loop == "shadow":
        await _compare_with_early(event_id, d.story_id if d else None, judged=d is not None)
    if d is not None:
        await _keep_verdicts(session, d.verdicts)
        if d.story_id is not None:
            await _join(session, rec, d.story_id, d.noul, d.facet)
            return d.story_id
    # Live, a new story waits unlisted until refresh_stories finds it earned (two records, two outlets).
    return await _found(session, rec, "shadow" if mode == "shadow" else "dormant")


# PRISM_STORY_LOOP=shadow: the loop's early decision, one key per record, kept a
# day for the debounced assign to compare.
SHADOW_PREFIX = "stories:shadow:"
SHADOW_TTL_S = 86_400
FOUNDS = "found"


async def decide_in_shadow(session: AsyncSession, event_id: uuid.UUID) -> None:
    """Decide the record's story now, with no lock and no writes, and remember it.
    A failed judge remembers nothing: the late line then reads early="none"."""
    if get_settings().prism_stories not in ("shadow", "live"):
        return
    rec = await _record(session, event_id)
    if not _placeable(rec):
        return
    try:
        d = await _decide(session, rec)
    except JudgeFailed as exc:
        logger.warning("story_shadow_judge_failed", event_id=str(event_id), error=str(exc))
        return
    try:
        await get_redis().set(f"{SHADOW_PREFIX}{event_id}", str(d.story_id) if d.story_id else FOUNDS,
                              ex=SHADOW_TTL_S)
    except Exception as exc:  # noqa: BLE001 — a retry would pay the judge again for a comparison only
        logger.warning("story_shadow_unstored", event_id=str(event_id), error=str(exc)[:160])


async def _compare_with_early(event_id: uuid.UUID, late: uuid.UUID | None, *, judged: bool) -> None:
    """One story_loop_shadow line per late placement. `same` is None, counted as
    neither agreement nor disagreement, when either side has no decision."""
    try:
        early = await get_redis().getdel(f"{SHADOW_PREFIX}{event_id}") or "none"
    except Exception:  # noqa: BLE001 — a comparison is never worth a placement
        logger.exception("story_loop_shadow_unreadable", event_id=str(event_id))
        return
    late_s = (str(late) if late else FOUNDS) if judged else "judge_failed"
    same = early == late_s if judged and early != "none" else None
    logger.info("story_loop_shadow", event_id=str(event_id), early=early, late=late_s, same=same)


def join_floor(scope: str | None) -> float:
    """The judge's floor to join a story. Jev reads a running story's scope line
    lower than a founding report: of 105 running-story judgements at 0.45-0.90,
    101 belonged, none of the ~20 at 0.55-0.70 wrongly (read 2026-10-02), so
    the 0.70 floor was turning away a fifth of a running story's records."""
    settings = get_settings()
    return settings.prism_story_running_min if scope is not None else settings.prism_story_min


async def _meta(session: AsyncSession, ids: list[uuid.UUID]) -> dict:
    """Records, age and scope of each live story among `ids`."""
    rows = (
        await session.execute(
            text("SELECT s.id, s.scope, (SELECT count(*) FROM story_events x WHERE x.story_id = s.id) AS n, "
                 "extract(epoch FROM coalesce(s.first_seen_at, now())) AS since "
                 "FROM stories s WHERE s.id = ANY(CAST(:ids AS uuid[])) AND s.merged_into IS NULL"),
            {"ids": [str(i) for i in ids]},
        )
    ).all()
    return {r.id: r for r in rows}


def _established(meta: dict, passing: list[tuple[uuid.UUID, float, str]]):
    """Of the stories the judge passed, a running story first, then the one with
    the most records, then the oldest; the judge's score only breaks a tie. A
    splinter took records its main story also passed: two of the three Flydubai
    records outside the main story on 2026-10-02 (0.87 for the main story, 0.89
    for a splinter). The other passing stories stay in story_verdicts for the
    merge pass (correlation/story_merge.py)."""
    def rank(p):
        m = meta[p[0]]
        return (m.scope is not None, m.n, -float(m.since), p[1])
    return max(passing, key=rank)


async def create_running_story(session: AsyncSession, *, title: str, scope: str,
                               anchor_event_id: uuid.UUID) -> uuid.UUID:
    """A founder-created story for an ongoing war, dispute, campaign or
    tournament: judged on its scope line, not on a founding report."""
    sid = uuid.uuid4()
    status = "active" if get_settings().prism_stories == "live" else "shadow"
    await session.execute(
        text(
            """
            INSERT INTO stories (id, slug, label, "cast", member_event_ids, hero_event_id, anchor_event_id, scope,
                                 source_count, velocity, status, first_seen_at, last_updated_at)
            VALUES (:id, :slug, :label, '[]'::jsonb, '[]'::jsonb, :e, :e, :scope, 0, 0, :status, now(), now())
            """
        ),
        {"id": str(sid), "slug": story_slug(title, sid), "label": title, "e": str(anchor_event_id),
         "scope": scope, "status": status},
    )
    return sid


async def absorb(session: AsyncSession, into: uuid.UUID, story_id: uuid.UUID) -> int:
    """Move every record of `story_id` into `into`; the absorbed story redirects
    there (merged_into; dormant, as a trending merge, unless it is a shadow story,
    which stays unserved). Returns records moved."""
    moved = (
        await session.execute(text("UPDATE story_events SET story_id = :into WHERE story_id = :s"),
                              {"into": str(into), "s": str(story_id)})
    ).rowcount
    await session.execute(
        text(
            """
            UPDATE stories t SET member_event_ids = CASE WHEN t.status = 'shadow' THEN t.member_event_ids
                   ELSE (SELECT coalesce(jsonb_agg(DISTINCT x), '[]'::jsonb)
                         FROM jsonb_array_elements(t.member_event_ids || f.member_event_ids) x) END,
                   gist_sum = t.gist_sum + f.gist_sum,  -- NULL (unknown) on either side stays unknown
                   last_updated_at = now()
            FROM stories f WHERE t.id = :into AND f.id = :s
            """
        ),
        {"into": str(into), "s": str(story_id)},
    )
    await session.execute(
        text("UPDATE stories SET merged_into = :into, last_updated_at = now(), "
             "status = CASE WHEN status = 'shadow' THEN 'shadow' ELSE 'dormant' END WHERE id = :s"),
        {"into": str(into), "s": str(story_id)},
    )
    await _move_follows(session, into, story_id)
    await _move_reads(session, into, story_id)
    return moved


async def _move_follows(session: AsyncSession, into: uuid.UUID, story_id: uuid.UUID) -> None:
    """Readers who followed the absorbed story follow the survivor (T-035); one who
    followed both keeps one follow, alerts on if either had them on."""
    ids = {"into": str(into), "s": str(story_id)}
    # A device→account merge (api/routes/me.py) deletes a device reader. Lock the readers
    # first, in id order: one the merge is deleting is waited for and then skipped, rather
    # than failing the FK check and aborting the whole story-merge batch, and the move's
    # fresh snapshot sees the rows the merge moved. The move is one statement, so a follow
    # made between a separate insert and delete could not be deleted unmoved.
    await session.execute(
        text("SELECT 1 FROM readers WHERE id IN (SELECT reader_id FROM follows WHERE kind = 'story' AND value = :s) "
             "ORDER BY id FOR KEY SHARE"),
        ids,
    )
    await session.execute(
        text("WITH gone AS (DELETE FROM follows WHERE kind = 'story' AND value = :s "
             "RETURNING reader_id, alerts, created_at) "
             "INSERT INTO follows (reader_id, kind, value, alerts, created_at) "
             "SELECT reader_id, 'story', :into, alerts, created_at FROM gone "
             "ON CONFLICT (reader_id, kind, value) DO UPDATE SET alerts = follows.alerts OR EXCLUDED.alerts"),
        ids,
    )


# Follow kind -> the table its value is an id of. Both redirect along `merged_into`.
_FOLLOWED = {"entity": "entities", "story": "stories"}
SWEEP_MAX_HOPS = 50  # as api/routes/me.MAX_MERGE_HOPS: a cycle stops here and its follows stay put


async def sweep_follows(session: AsyncSession, *, apply: bool) -> dict[str, int]:
    """Follows left on a folded entity or an absorbed story move to the row that survived
    (T-035-d). The fold and the absorb move the follows they can see; one inserted while
    either commits (api/routes/me.py reads `merged_into`, then inserts, with no lock), or
    made before the fold moved follows, is found here. Returns, per kind, the follows
    moved; without `apply`, the follows stranded, and nothing is written. Counts only.

    As `_move_follows`: readers locked first in id order, one statement, alerts on if
    either had them on. A chain is followed to its end; a follow whose chain has no end
    (a cycle) is left where it is."""
    out = {}
    for kind, table in _FOLLOWED.items():
        stranded = (f"FROM follows f JOIN {table} t ON t.id::text = f.value "
                    "WHERE f.kind = :kind AND t.merged_into IS NOT NULL")
        p = {"kind": kind}
        out[kind] = await session.scalar(text(f"SELECT count(*) {stranded}"), p)
        if not (apply and out[kind]):
            continue
        # A fold of the survivor itself, running now, takes the same follows in the other
        # order. Give up before the deadlock check (1 s) can pick the fold as its victim:
        # the sweep runs again in ten minutes, a failed fold costs more.
        await session.execute(text("SET LOCAL lock_timeout = '500ms'"))
        await session.execute(
            text(f"SELECT 1 FROM readers WHERE id IN (SELECT f.reader_id {stranded}) ORDER BY id FOR KEY SHARE"), p)
        out[kind] = await session.scalar(text(f"""
            WITH RECURSIVE chain(lost, id, merged_into, hops) AS (
                SELECT t.id, t.id, t.merged_into, 0 FROM {table} t
                WHERE t.id IN (SELECT t.id {stranded})
                UNION ALL
                SELECT c.lost, t.id, t.merged_into, c.hops + 1 FROM {table} t JOIN chain c ON t.id = c.merged_into
                WHERE c.hops < :max_hops
            ), dest AS (SELECT lost::text AS lost, id::text AS survivor FROM chain WHERE merged_into IS NULL),
            gone AS (DELETE FROM follows f USING dest d WHERE f.kind = :kind AND f.value = d.lost
                     RETURNING f.reader_id, d.survivor, f.alerts, f.created_at),
            moved AS (INSERT INTO follows (reader_id, kind, value, alerts, created_at)
                      SELECT reader_id, :kind, survivor, bool_or(alerts), min(created_at)
                      FROM gone GROUP BY reader_id, survivor
                      ON CONFLICT (reader_id, kind, value) DO UPDATE SET alerts = follows.alerts OR EXCLUDED.alerts)
            SELECT count(*) FROM gone"""), {**p, "max_hops": SWEEP_MAX_HOPS})
    return out


async def _move_reads(session: AsyncSession, into: uuid.UUID, story_id: uuid.UUID) -> None:
    """Read marks on the absorbed story move to the survivor (T-035). A reader of both keeps
    the EARLIER mark, time and development together: never hide a development, so they are
    told about everything since the older of the two reads."""
    ids = {"into": str(into), "s": str(story_id)}
    # Lock the accounts first, in id order, as _move_follows does: a concurrent account
    # deletion is waited for rather than failing the FK check and aborting the batch.
    # FOR SHARE, not KEY SHARE: a consent withdrawal (api/routes/me_profile) UPDATEs the
    # users row before it deletes the marks, so it waits for this move to commit and then
    # sees the moved mark. With KEY SHARE it would not wait, and the mark would survive.
    await session.execute(
        text("SELECT 1 FROM users WHERE id IN (SELECT user_id FROM reads WHERE story_id = :s) "
             "ORDER BY id FOR SHARE"),
        ids,
    )
    await session.execute(
        text("WITH gone AS (DELETE FROM reads WHERE story_id = :s "
             "RETURNING user_id, last_seen_at, last_seen_development_id) "
             "INSERT INTO reads (user_id, story_id, last_seen_at, last_seen_development_id) "
             "SELECT user_id, :into, last_seen_at, last_seen_development_id FROM gone "
             "ON CONFLICT (user_id, story_id) DO UPDATE SET "
             "last_seen_at = LEAST(reads.last_seen_at, EXCLUDED.last_seen_at), "
             "last_seen_development_id = CASE WHEN EXCLUDED.last_seen_at < reads.last_seen_at "
             "THEN EXCLUDED.last_seen_development_id ELSE reads.last_seen_development_id END"),
        ids,
    )


# Live serving (prism_stories=live): what /trending lists and in what order.
LISTED_FOR_H = 24  # a story is listed while its newest record was first reported within a day
RUNNING_LISTED_FOR_H = 72  # a running story, three days
RELABEL_MIN = 20  # stories joined since: label, cast and hero re-read (the pass runs every 10 minutes)

_REFRESH = f"""
WITH s AS (
    SELECT id, scope FROM stories
    WHERE anchor_event_id IS NOT NULL AND merged_into IS NULL AND status <> 'shadow'
      -- an outlet joining an existing record does not touch the story row, so a
      -- story that could still be listed is re-read until it no longer can
      AND (CAST(:everything AS boolean) OR status = 'active'
           OR (last_updated_at > now() - interval '{RUNNING_LISTED_FOR_H} hours'
               AND (SELECT count(*) FROM (SELECT FROM story_events se WHERE se.story_id = stories.id LIMIT 2) two) >= 2))
),
rec AS (
    SELECT se.story_id, e.id, e.first_seen_at, coalesce(e.first_published_at, e.first_seen_at) AS at
    FROM s JOIN story_events se ON se.story_id = s.id
    JOIN events e ON e.id = se.event_id AND e.merged_into IS NULL
),
n AS (SELECT story_id, count(*) AS records, max(at) AS newest FROM rec GROUP BY story_id),
arr AS (  -- each outlet's first article on each record, at its own publication time, windowed as the timeline is
    SELECT r.story_id, coalesce(src.publisher, src.slug) AS outlet,
           min(CASE WHEN ri.published_at BETWEEN r.first_seen_at - interval '7 days' AND r.first_seen_at + interval '1 hour'
                    THEN ri.published_at ELSE m.created_at END) AS t
    FROM rec r
    JOIN event_memberships m ON m.event_id = r.id
    JOIN articles a ON a.id = m.article_id
    JOIN raw_items ri ON ri.id = a.raw_item_id
    JOIN sources src ON src.id = ri.source_id AND src.source_type = 'rss'
    GROUP BY r.story_id, r.id, outlet
),
o AS (
    SELECT story_id, count(DISTINCT outlet) AS outlets,
           count(DISTINCT outlet) FILTER (WHERE t > now() - interval '{HEAT_H} hours') AS recent
    FROM arr GROUP BY story_id
)
UPDATE stories st
SET source_count = coalesce(o.outlets, 0), velocity = coalesce(o.recent, 0),
    status = CASE WHEN n.records >= 2 AND o.outlets >= 2 AND n.newest > now() - interval '{LISTED_FOR_H} hours' THEN 'active'
                  WHEN s.scope IS NOT NULL AND n.newest > now() - interval '{RUNNING_LISTED_FOR_H} hours' THEN 'active'
                  ELSE 'dormant' END
FROM s LEFT JOIN n ON n.story_id = s.id LEFT JOIN o ON o.story_id = s.id
WHERE st.id = s.id
RETURNING st.status
"""


# Heal the big stories' sums from their members: what a join cannot keep (a sum
# still NULL, a record merged away by correlation/merge.py, a deploy window, a
# tool). A story a join or absorb changes while this runs moves last_updated_at,
# so the guard skips it (its sum carried that addend) and the next pass heals it.
# A sum is rewritten when known on one side only or off by more than HEAL_TOL in
# cosine distance: float32 sums added in another order differ in the last bits.
# Both NULL: NULL OR NULL is not true, so no write. A zero vector makes <=> NaN,
# and NaN > HEAL_TOL is true in Postgres, so it is rewritten, never kept.
HEAL_TOL = 1e-6
_HEAL_SUMS = f"""
WITH big AS MATERIALIZED ({_big_sql("now()")}),
total AS (SELECT big.story_id, sum(a.gist_embedding) AS g FROM big {_MEMBER_GISTS} GROUP BY big.story_id),
healed AS (
    UPDATE stories st SET gist_sum = total.g
    FROM big LEFT JOIN total ON total.story_id = big.story_id
    WHERE st.id = big.story_id AND st.last_updated_at = big.last_updated_at
      AND ((st.gist_sum IS NULL) <> (total.g IS NULL) OR (st.gist_sum <=> total.g) > {HEAL_TOL})
    RETURNING st.id
)
SELECT (SELECT count(*) FROM healed) AS healed,
       count(*) FILTER (WHERE CASE WHEN big.story_id IN (SELECT id FROM healed) THEN total.g IS NULL
                                   ELSE big.gist_sum IS NULL END) AS still_null
FROM big LEFT JOIN total ON total.story_id = big.story_id
"""

_TOUCHED = f"""
SELECT s.id, s.scope, s.label, array_agg(se.event_id) AS members
FROM stories s
JOIN story_events se ON se.story_id = s.id
JOIN events e ON e.id = se.event_id AND e.merged_into IS NULL
WHERE s.anchor_event_id IS NOT NULL AND s.merged_into IS NULL AND s.status <> 'shadow'
  AND (CAST(:everything AS boolean) OR s.last_updated_at > now() - interval '{RELABEL_MIN} minutes')
GROUP BY s.id HAVING count(*) >= 2
"""

_RELABEL = """
UPDATE stories SET label = x.label, "cast" = x.cast, hero_event_id = x.hero, sector = x.sector, regions = x.regions
FROM jsonb_to_recordset(CAST(:rows AS jsonb)) AS x(id uuid, label text, "cast" jsonb, hero uuid, sector text,
                                                  regions text[])
WHERE stories.id = x.id
"""


async def _relabels(session: AsyncSession, everything: bool) -> list[dict]:
    """Hero, cast and label of every story joined since the last pass (all, with
    `everything`): two reads, whatever the number of stories."""
    touched = (await session.execute(text(_TOUCHED), {"everything": everything})).all()
    facts = await _facts_by_story(session, {str(r.id): [str(m) for m in r.members] for r in touched})
    out = []
    for row in touched:
        f = facts.get(str(row.id))
        if f is None:  # its records changed between the two reads; the next pass relabels it
            logger.warning("story_relabel_skipped", story_id=str(row.id))
            continue
        label = row.label if row.scope else _label(f["cast"], f["hero_title"], f["hero_en_title"])
        out.append({"id": str(row.id), "label": label, "cast": f["cast"], "hero": f["hero_event_id"],
                    "sector": f["sector"], "regions": f["regions"]})
    return out


async def refresh_stories(session: AsyncSession, *, everything: bool = False) -> int:
    """The live stories' counts and state. Listed (active): two or more records from two or
    more outlets, the newest first reported within LISTED_FOR_H; a running story,
    any record within RUNNING_LISTED_FOR_H. Velocity counts outlets by their own
    publication time, so a backlog cannot fake heat. A story joined since the last
    pass re-reads its hero, cast and label; a running story keeps its title.
    The big stories' centroid sums are healed. `everything` covers every live
    story (the go-live, tools/stories_live). Returns the stories listed.
    Every read comes before the first write: no story row is locked across them
    (assign_story's _join waits on those locks)."""
    relabels = await _relabels(session, everything)
    heal = (await session.execute(text(_HEAL_SUMS), {"big": BIG_STORY})).one()
    # still_null: big in-window stories left unknown (no gisted member, or skipped by the guard)
    logger.info("story_sums_healed", healed=heal.healed, still_null=heal.still_null)
    states = (await session.execute(text(_REFRESH), {"everything": everything})).scalars().all()
    if relabels:
        await session.execute(text(_RELABEL), {"rows": json.dumps(relabels)})
    listed = sum(1 for st in states if st == "active")
    logger.info("stories_refreshed", stories=len(states), listed=listed, relabelled=len(relabels))
    return listed
