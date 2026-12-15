"""Cross-event thread linking (war → shipping halt → oil-price coverage).

Runs inside the serial correlation consumer after an event's projection is
rebuilt, so linking never races cluster assignment. Candidates come from
cheap SQL (shared entities, then mid-band embedding distance); one batched
LLM call confirms/rejects; every verdict — including rejections — persists
to event_links so a pair is never asked twice. A rejection is stored as
relation 'none': the negative cache _drop_known_pairs reads, never shown to a
reader (every read path takes 'leads_to', or excludes 'none').

A leads_to link runs from the record first reported earlier to the later one
(correlation/chronology.py), whichever way the model read it.
"""

import uuid

from sqlalchemy import text

from common.config import get_settings
from common.db import session_scope
from common.llm import REASONING_OFF, structured_chat
from common.logging import get_logger
from common.observability import fetch_prompt
from correlation.chronology import place_in_time
from correlation.clustering import _scale
from correlation.schemas import ThreadLinkResult

logger = get_logger(__name__)

MAX_CANDIDATES = 3
WINDOW_DAYS = 14
# Below 0.12 the articles would have merged into one event (clustering
# threshold); the mid band is "related, not identical". Cross-sector links
# (war→stocks) mostly arrive via entity overlap, not embedding proximity.
# Cosine distances are not comparable across embedding models; these move with
# the configured one (correlation.clustering._SCALE).
EMBED_NEAR = _scale()["embedding"]
EMBED_FAR = _scale()["embed_far"]


async def link_event_threads(event_id: uuid.UUID) -> None:
    candidates = await _find_candidates(event_id)
    candidates = await _drop_known_pairs(event_id, candidates)
    if not candidates:
        return

    async with session_scope() as session:
        event = (
            await session.execute(
                text("SELECT title, summary, sector, COALESCE(first_published_at, first_seen_at) AS published "
                     "FROM events WHERE id = :eid"),
                {"eid": str(event_id)},
            )
        ).mappings().first()
    if event is None:
        return

    # The prompt orders cause before effect by "occurred" date. It is given when
    # each was first reported: the extractor's date is day-only, missing on ~40%
    # of records and sometimes a day off, and it oriented links backwards.
    candidate_lines = [
        f"[{i}] title={c['title']} | sector={c['sector']} | occurred={c['published'].isoformat()} | summary={(c['summary'] or '(none)')[:400]}"
        for i, c in enumerate(candidates)
    ]
    prompt = fetch_prompt("thread-link")
    messages = prompt.compile(
        title=event["title"],
        sector=event["sector"] or "unknown",
        occurred_at=event["published"].isoformat(),
        summary=(event["summary"] or "(none)")[:600],
        candidates="\n".join(candidate_lines),
    )
    result = await structured_chat(
        model=get_settings().prism_model_correlate,
        messages=messages,
        output_model=ThreadLinkResult,
        trace_name="thread-link",
        max_tokens=2500,
        reasoning=REASONING_OFF,
        metadata={"stage": "correlation", "event_id": str(event_id)},
        langfuse_prompt=prompt if prompt.version else None,
    )

    judged = {j.index: j for j in result.judgements}
    rows: list[dict] = []
    for i, candidate in enumerate(candidates):
        j = judged.get(i)
        if j is None or not j.related:
            relation, from_id, to_id = "none", event_id, candidate["id"]
            confidence, rationale = (j.confidence if j else None), (j.rationale if j else None)
        else:
            confidence, rationale = j.confidence, j.rationale
            if j.direction == "candidate_causes_event":
                relation, from_id, to_id = "leads_to", candidate["id"], event_id
            elif j.direction == "event_causes_candidate":
                relation, from_id, to_id = "leads_to", event_id, candidate["id"]
            else:
                relation, from_id, to_id = "related", event_id, candidate["id"]
        rows.append({"id": str(uuid.uuid4()), "f": str(from_id), "t": str(to_id),
                     "rel": relation, "conf": confidence, "rat": rationale})
    async with session_scope() as session:
        await session.execute(
            text(
                """
                INSERT INTO event_links (id, from_event_id, to_event_id, relation, confidence, rationale)
                VALUES (:id, :f, :t, :rel, :conf, :rat)
                ON CONFLICT ON CONSTRAINT uq_event_links_pair DO NOTHING
                """
            ),
            rows,  # executemany — one round trip for up to MAX_LINK_CANDIDATES verdicts, not one each
        )
        await place_in_time(session, event_id)  # leads_to from the earlier report, whatever the model said
    linked = sum(1 for j in result.judgements if j.related)
    if linked:
        logger.info("thread_links_created", event_id=str(event_id), linked=linked)


async def _find_candidates(event_id: uuid.UUID) -> list[dict]:
    """Recent events sharing entities, then near-but-not-duplicate embeddings."""
    async with session_scope() as session:
        rows = (
            await session.execute(
                text(
                    f"""
                    (
                        SELECT e.id, e.title, e.summary, e.sector,
                               COALESCE(e.first_published_at, e.first_seen_at) AS published,
                               COUNT(*) AS shared, 0.0 AS dist
                        FROM event_entities mine
                        JOIN event_entities theirs
                          ON theirs.entity_id = mine.entity_id AND theirs.event_id != mine.event_id
                        JOIN events e ON e.id = theirs.event_id
                        WHERE mine.event_id = :eid
                          AND e.last_updated_at > now() - interval '{WINDOW_DAYS} days'
                        GROUP BY e.id, e.title, e.summary, e.sector, e.first_published_at, e.first_seen_at
                        ORDER BY shared DESC
                        LIMIT {MAX_CANDIDATES}
                    )
                    UNION ALL
                    (
                        SELECT e.id, e.title, e.summary, e.sector,
                               COALESCE(e.first_published_at, e.first_seen_at) AS published,
                               0 AS shared,
                               (e.embedding <=> (SELECT embedding FROM events WHERE id = :eid)) AS dist
                        FROM events e
                        WHERE e.id != :eid
                          AND e.embedding IS NOT NULL AND e.merged_into IS NULL
                          AND (SELECT embedding FROM events WHERE id = :eid) IS NOT NULL
                          AND e.last_updated_at > now() - interval '{WINDOW_DAYS} days'
                          AND (e.embedding <=> (SELECT embedding FROM events WHERE id = :eid))
                              BETWEEN {EMBED_NEAR} AND {EMBED_FAR}
                        ORDER BY dist ASC
                        LIMIT {MAX_CANDIDATES}
                    )
                    """
                ),
                {"eid": str(event_id)},
            )
        ).mappings().all()
    seen: set[uuid.UUID] = set()
    out: list[dict] = []
    for row in rows:
        if row["id"] in seen:
            continue
        seen.add(row["id"])
        out.append(dict(row))
        if len(out) >= MAX_CANDIDATES:
            break
    return out


async def _drop_known_pairs(event_id: uuid.UUID, candidates: list[dict]) -> list[dict]:
    if not candidates:
        return []
    ids = [str(c["id"]) for c in candidates]
    async with session_scope() as session:
        rows = (
            await session.execute(
                text(
                    """
                    SELECT from_event_id, to_event_id FROM event_links
                    WHERE (from_event_id = :eid AND to_event_id = ANY(CAST(:ids AS uuid[])))
                       OR (to_event_id = :eid AND from_event_id = ANY(CAST(:ids AS uuid[])))
                    """
                ),
                {"eid": str(event_id), "ids": ids},
            )
        ).all()
    known = {r[0] for r in rows} | {r[1] for r in rows}
    return [c for c in candidates if c["id"] not in known]


# Story-graph stopwords: generic responders and national bodies that appear across
# unrelated stories (a flood, a tunnel collapse, and a stampede all name the NDRF,
# the Army, Fire & Emergency Services). They are never a story's own protagonist, so
# they must not carry a story edge — two events sharing only these are NOT one story.
# IDF (1/df) is meant to suppress them, but a small corpus gives them a high 1/df
# (NDRF on 4 events → 0.25), so a flood links a tunnel collapse. This makes the rule
# explicit and immediate; it self-corrects at scale but we don't wait for scale.
# Deliberately NARROW: keep specific bodies like "Delhi Police" (they DO identify a
# story) and investigative bodies like the ED/CBI (often a case's central actor).
STORY_STOP_ENTITIES = {
    "National Disaster Response Force", "NDRF",
    "State Disaster Response Force", "SDRF",
    "National Disaster Management Authority", "NDMA",
    "Fire and Emergency Services", "Fire and Rescue Services", "Fire Department",
    "Army", "Indian Army", "Air Force", "Indian Air Force", "Navy", "Indian Navy",
    "Coast Guard", "Indian Coast Guard",
    "Border Security Force", "BSF", "Central Reserve Police Force", "CRPF",
    "Central Industrial Security Force", "CISF", "Assam Rifles", "ITBP",
    "India Meteorological Department", "Indian Meteorological Department",
    "Meteorological Department", "IMD",
    "Central Water Commission", "Directorate General of Mines Safety",
}
_STORY_STOP_LIST = sorted(STORY_STOP_ENTITIES)


_TIMELINE_ROWS = """
    SELECT e.id, e.title, e.sector, e.occurred_at, e.last_updated_at, e.image_url, e.headline_by,
           COALESCE(e.first_published_at, e.first_seen_at) AS published,
           COALESCE((e.projection->>'source_count')::int, 1) AS source_count,
           se.facet
    FROM events e
    LEFT JOIN story_events se ON se.event_id = e.id
    WHERE e.id = ANY(CAST(:ids AS uuid[]))
"""
# One page, newest first. The keyset is (published, id), so developments that share
# a timestamp are neither repeated nor skipped across pages. `order` is a constant.
_TIMELINE_PAGE = _TIMELINE_ROWS + """
      AND (CAST(:facet AS text) IS NULL OR se.facet = CAST(:facet AS text))
      AND (CAST(:t AS timestamptz) IS NULL
           OR (COALESCE(e.first_published_at, e.first_seen_at), e.id) < (CAST(:t AS timestamptz), CAST(:bid AS uuid)))
    ORDER BY published {order}, e.id {order}
    LIMIT :lim
"""


async def _timeline_page(session, ids: list[str], limit: int, before: tuple | None = None,
                         facet: str | None = None, *, oldest: bool = False) -> list:
    t, bid = before or (None, None)
    # asyncpg prepares statements; from a connection's 6th run the generic plan guesses a
    # handful of members and loops story_events per record (prod, 6,099 records: 1.5-2.5x slower).
    await session.execute(text("SELECT set_config('plan_cache_mode', 'force_custom_plan', true)"))
    sql = text(_TIMELINE_PAGE.format(order="ASC" if oldest else "DESC"))
    params = {"ids": ids, "facet": facet, "t": t, "bid": str(bid) if bid else None, "lim": limit}
    return list((await session.execute(sql, params)).mappings().all())


def _development(e, seed: uuid.UUID, why: dict) -> dict:
    return {
        "id": str(e["id"]),
        "title": e["title"],
        "sector": e["sector"],
        "occurred_at": (e["occurred_at"] or e["last_updated_at"]).isoformat()
        if (e["occurred_at"] or e["last_updated_at"])
        else None,
        "first_published_at": e["published"].isoformat(),
        "image_url": e["image_url"],
        "is_current": str(e["id"]) == str(seed),
        "why": why.get(str(e["id"])),
        # How many outlets filed this development.
        "source_count": e["source_count"],
        # What kind of development it is in its story (correlation/verify.FACETS);
        # None until the record joins a persistent story.
        "facet": e["facet"],
    }


async def _why(session, ids: list[str], explained: list[str]) -> dict[str, str]:
    """Causal "why" notes: confident leads_to links from a story member to one of `explained`."""
    links = (
        await session.execute(
            text(
                """
                SELECT to_event_id, rationale FROM event_links
                WHERE relation = 'leads_to' AND COALESCE(confidence, 1.0) >= 0.55
                  AND from_event_id = ANY(CAST(:ids AS uuid[]))
                  AND to_event_id = ANY(CAST(:to AS uuid[]))
                """
            ),
            {"ids": ids, "to": explained},
        )
    ).mappings().all()
    return {str(row["to_event_id"]): row["rationale"] for row in links if row["rationale"]}


async def _developments_page(session, seed: uuid.UUID, ids: list[str], limit: int,
                             before: tuple | None = None, facet: str | None = None) -> tuple[list[dict], bool]:
    """One page newest first, strictly older than `before` = (published, id), only `facet`
    rows; and whether more follow."""
    rows = await _timeline_page(session, ids, limit + 1, before, facet)
    page = rows[:limit]
    why = await _why(session, ids, [str(e["id"]) for e in page])
    return [_development(e, seed, why) for e in page], len(rows) > limit


async def _story_ends(session, seed: uuid.UUID, ids: list[str]) -> list[dict | None]:
    """[latest, first]: one row each, with its `headline_by`; [None, None] with no records."""
    ends = await _timeline_page(session, ids, 1) + await _timeline_page(session, ids, 1, oldest=True)
    why = await _why(session, ids, [str(e["id"]) for e in ends])
    return [{**_development(e, seed, why), "headline_by": e["headline_by"]} for e in ends] or [None, None]


async def _assemble_timeline(session, seed: uuid.UUID, ids: list[str], *, limit: int | None = None) -> dict:
    """Every development, oldest first. With `limit`: the first page newest first, whether
    `more` follow, and the story's `latest` and `first` records."""
    cast = await _story_cast(session, ids)
    if limit is not None:
        devs, more = await _developments_page(session, seed, ids, limit)
        latest, first = await _story_ends(session, seed, ids)
        return {"developments": devs, "cast": cast, "more": more, "latest": latest, "first": first}
    # In the order the records were first reported. occurred_at (the extractor's
    # day, else the last rebuild) put a backlog's records in processing order.
    rows = (await session.execute(text(_TIMELINE_ROWS), {"ids": ids})).mappings().all()
    events = sorted(rows, key=lambda e: (e["published"], str(e["id"])))
    why = await _why(session, ids, ids)
    return {"developments": [_development(e, seed, why) for e in events], "cast": cast}


async def _story_cast(session, ids: list[str]) -> list[str]:
    # Cast: the story's recurring protagonists (person/org in >=2 of its developments,
    # most-frequent first). No df filter — the whole point is these ARE the story's
    # central, high-frequency actors (CJP, Pradhan, Wangchuk).
    # Runs before _timeline_page sets this: the generic plan guessed 133 of 66k rows (prod: 6.98 s vs 326 ms).
    await session.execute(text("SELECT set_config('plan_cache_mode', 'force_custom_plan', true)"))
    rows = (
        await session.execute(
            text(
                """
                SELECT ent.name, count(DISTINCT ee.event_id) AS n
                FROM event_entities ee
                JOIN entities ent ON ent.id = ee.entity_id AND ent.entity_type IN ('person', 'organization')
                                 AND ent.name <> ALL(:stop)
                WHERE ee.event_id = ANY(CAST(:ids AS uuid[]))
                GROUP BY ent.name HAVING count(DISTINCT ee.event_id) >= 2
                ORDER BY n DESC LIMIT 8
                """
            ),
            {"ids": ids, "stop": _STORY_STOP_LIST},
        )
    ).mappings().all()
    return [c["name"] for c in rows]


async def story_timeline_from_members(seed: uuid.UUID, member_ids: list, *, limit: int | None = None,
                                      session=None) -> dict:
    """Assemble a timeline for a GIVEN frozen member set rather than recomputing the
    boundary — keeps a /trending/<slug> share link pinned to the identity it EARNED
    as coverage and boundaries shift (codex #4). The caller decides the member set
    (the trending routes: api/queries/stories.story_members, the hero included). The
    share route asks for its first page (`limit`: see _assemble_timeline) on its own
    request `session`, which is only read; without one, a scope of its own."""
    ids = [str(m) for m in member_ids or []]
    if session is not None:
        return await _assemble_timeline(session, seed, ids, limit=limit)
    async with session_scope() as own:
        return await _assemble_timeline(own, seed, ids, limit=limit)


async def story_developments_page(seed: uuid.UUID, member_ids: list, *, limit: int, before: tuple | None = None,
                                  facet: str | None = None, session) -> tuple[list[dict], bool]:
    """One page of a frozen member set's developments and whether more follow: the rows
    and their "why" notes only, for the story page's "Older" (no cast, no ends). Reads
    on the caller's `session` (the route's, with its statement timeout)."""
    return await _developments_page(session, seed, [str(m) for m in member_ids], limit, before, facet)
