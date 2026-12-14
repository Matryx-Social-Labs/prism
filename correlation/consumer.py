"""Phase 4 — correlation: canonicalize into events, perspectives, impacts.

Consumes enriched.items. Assigns each enriched article to an existing event
(match cascade in clustering.py, trail persisted on event_memberships) or
creates a new one. Upserts entities, rebuilds the event projection, then
runs perspective grouping + impact propagation and emits event.updates.
"""

import asyncio
import json
import time
import uuid
from collections import Counter
from collections.abc import Awaitable, Callable
from contextlib import nullcontext
from typing import NamedTuple

from sqlalchemy import delete, func, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import DBAPIError

from common import subjects, timings
from common.config import get_settings
from common.countries import gdelt_country_to_iso
from common.db import session_scope, sqlstate_in_chain, wait_for_xact_lock
from common.entities import drop_source_names, source_name_slugs
from common.llm import REASONING_OFF, structured_chat
from common.logging import get_logger
from common.models import (
    Article,
    ArticleEntity,
    Enrichment,
    Entity,
    Event,
    EventEntity,
    EventMembership,
    Impact,
    Perspective,
    RawItem,
    Source,
)
from common.observability import fetch_prompt, observe
from common.outlets import RAW_RECORD_FEEDS
from common.stream import get_redis
from common.text import entity_slug, is_latin_text
from correlation.briefs import available_lenses, persist_briefs, template_briefs
from correlation.chronology import place_in_time
from correlation.clustering import Match, _attaches, _scale, find_event
from correlation.schemas import CorrelationResult, EventAnalysis
from correlation.stories import assign_story, decide_in_shadow
from correlation.threads import link_event_threads
from correlation.variants import reconcile_on_attach
from correlation.verify import Candidate, article_block, event_blocks, judge_story, record

logger = get_logger(__name__)


def english_headline(shared: dict) -> str | None:
    """The extractor's headline, only if it is the English one the prompt asks
    for. The model sometimes echoes a Hindi or Urdu source title into the field
    (23 of ~6,750 events in a fortnight, 2026-09-21); a headline in another
    script is not Prism's and never becomes the record's title or the
    cross-language tier's query."""
    headline = (shared.get("headline") or "").strip()
    return headline if headline and is_latin_text(headline) else None


@observe(name="correlation-stage")
def canonical_title(shared: dict, raw_title: str) -> tuple[str, str | None]:
    """The event's title and whose words it is (founder decision 1b, 2026-09-17).

    Prism's headline when the extractor wrote one in English, marked 'prism';
    otherwise the first report's own headline, unmarked. The outlet's words are
    never lost: they stay on the raw item and print under Sources.
    """
    headline = english_headline(shared)
    return (headline, "prism") if headline else (raw_title, None)


def extracted_reader_brief(shared: dict) -> dict | None:
    """The Reader brief the extractor wrote, in persist_briefs' shape; None when
    the model gave nothing usable (a brief under two sentences is not one)."""
    text = (shared.get("reader_brief") or "").strip()
    if len(text) < 80 or text.count(".") < 2:
        return None
    points = [str(p).strip() for p in (shared.get("watch_points") or []) if str(p).strip()][:3]
    return {"text": text, "points": points}


def placement(classifications: list[dict], event_path: str | None, event_confidence: float | None) -> dict | None:
    """The event's sector and subject, from its members' classifications
    (earliest first): the majority's sector, ties to the earliest member, and
    that member's path. No model call — the classifier already answered.

    The founding article used to file the event for good, so one general-feed
    report forced to business kept a Punjab campus protest under Business &
    Markets however many political reports joined it. And the path is primary
    (classification/decide.py derives the sector from it), so the sector is
    always the path's: two sources of truth disagreed on 6.4% of events. A
    member classified before the subject tree has no path and does not outvote
    one that has; an event placed on the tree after the fact
    (tools/archive/backfill_subjects) keeps that placement while no member has one."""
    placed = [c for c in classifications if c.get("subject_path")]
    if not placed and event_path:
        placed = [{"subject_path": event_path, "subject_confidence": event_confidence}]
    votes = (
        [(subjects.legacy_for(c["subject_path"])[0], c) for c in placed]
        if placed else [(c["sector"], c) for c in classifications if c.get("sector")]
    )
    if not votes:
        return None
    # most_common keeps first-encountered order on a tie: the earliest member.
    sector = Counter(s for s, _ in votes).most_common(1)[0][0]
    chosen = next(c for s, c in votes if s == sector)
    path = chosen.get("subject_path")
    return {
        "sector": sector,
        "subsector": subjects.legacy_for(path)[1] if path else chosen.get("subsector"),
        "subject_path": path,
        "subject_confidence": chosen.get("subject_confidence"),
    }


def chosen_states(classifications: list[dict]) -> list[str]:
    """The states (ISO 3166-2) the classifier placed the event in: each one
    chosen for at least half its members, earliest first. Never a feed's stamp,
    and never one member's state over the rest — a national bank strike was
    filed under Kerala because one member said so (audit, 2026-09-27)."""
    votes = Counter(r for c in classifications for r in dict.fromkeys(c.get("regions") or []) if "-" in r)
    return [state for state, n in votes.items() if 2 * n >= len(classifications)]


async def _has_reader_brief(event_id: uuid.UUID) -> bool:
    async with session_scope() as session:
        return bool(
            (
                await session.execute(
                    text("SELECT projection->'lens_briefs'->>'reader' IS NOT NULL FROM events WHERE id = :eid"),
                    {"eid": str(event_id)},
                )
            ).scalar()
        )


async def handle_enriched_item(payload: dict) -> None:
    article_id = uuid.UUID(payload["article_id"])
    enrichment_id = uuid.UUID(payload["enrichment_id"])

    session = None
    event_id = None
    try:
        async with session_scope() as session:
            enrichment = await session.get(Enrichment, enrichment_id)
            article = await session.get(Article, article_id)
            if enrichment is None or article is None:
                logger.warning("enrichment_or_article_missing", enrichment_id=str(enrichment_id), article_id=str(article_id))
                return
            shared = enrichment.shared_fields or {}
            # A replayed message (the stream redelivers after any failure past the
            # first commit below) resumes at the projection rebuild instead of
            # returning: the article is attached, but the projection, the brief and
            # the analysis mark may not have happened (audit C4).
            attached = (
                await session.execute(select(EventMembership.event_id).where(EventMembership.article_id == article_id))
            ).scalar_one_or_none()
            if attached is not None:
                event_id, is_new_event = attached, False
                if get_settings().prism_match == "optimistic":
                    # Idempotent; heals the entities an optimistic attach's T3 left out.
                    await _upsert_entities(session, attached, shared.get("entities") or [], article_id)
            elif not await _optimistic_ready(session):
                event_id, is_new_event = await _attach(session, article, enrichment, shared, article_id,
                                                       cve_ids_of(enrichment))
    finally:
        # The commit or rollback above is what releases the lock.
        await _record_match_lock(session, article_id)
    if event_id is None:
        event_id, is_new_event = await _attach_optimistic(article, enrichment, shared, article_id,
                                                          cve_ids_of(enrichment))

    # Real-time path: rebuild the served projection (fast, DB-only) and publish so
    # the feed reflects the new coverage immediately — before any LLM runs.
    await _rebuild_projection(event_id)
    # The founding has committed on both match paths, so the loop never reads an uncommitted record.
    if is_new_event and get_settings().prism_story_loop != "off":
        await mark_story_due(event_id)
    # The extractor wrote the Reader brief; a ticket opens with it rather than
    # paying for a live generation. A new event takes it; an event that has no
    # brief yet (single-source before this shipped, or wiped) takes it too. The
    # analysis pass still rewrites it at each membership tier.
    brief = extracted_reader_brief(shared)
    if brief and (is_new_event or not await _has_reader_brief(event_id)):
        await persist_briefs(event_id, {"reader": brief})
    # Defer the expensive per-story analysis (perspectives/impacts/briefs/threads)
    # to the debounced sweeper: a burst of coverage for one story then costs a
    # single analysis pass, off the ingest hot path.
    await mark_event_dirty(event_id)
    # Another spelling of one of its names already in the record's cast is asked
    # of Jev and folded on its word — after the commit, so never under the lock.
    if not is_new_event:
        try:
            await reconcile_on_attach(event_id, article_id)
        except Exception:  # noqa: BLE001 — an unfolded spelling is the old behaviour; never fail ingest
            logger.exception("entity_variant_reconcile_failed", article_id=str(article_id))


async def _take_match_lock(session) -> None:
    """The match-or-create lock, timed: the wait and when it was acquired go on
    session.info for _record_match_lock once the transaction has ended. The wait
    outlives the worker's statement_timeout (common/db.wait_for_xact_lock)."""
    started = time.perf_counter()
    await wait_for_xact_lock(session, "correlation.match_or_create")
    acquired = time.perf_counter()
    session.info["match_lock"] = ((acquired - started) * 1000, acquired)


async def _record_match_lock(session, article_id: uuid.UUID) -> None:
    """How long this article waited for the lock and held it (until its
    transaction ended). Nothing when no lock was taken (a replay)."""
    lock = session.info.get("match_lock") if session is not None else None
    if lock is None:
        return
    wait_ms, acquired = lock
    held_ms = (time.perf_counter() - acquired) * 1000
    logger.info("match_lock", wait_ms=round(wait_ms, 1), held_ms=round(held_ms, 1), article_id=str(article_id))
    await timings.observe("match_lock.wait", wait_ms)
    await timings.observe("match_lock.held", held_ms)


def cve_ids_of(enrichment: Enrichment) -> list[str]:
    lens = (enrichment.lens_fields or {}).get("cyber") or {}
    return lens.get("cve_ids") or []


async def _attach(session, article: Article, enrichment: Enrichment, shared: dict, article_id: uuid.UUID,
                  cve_ids: list[str]) -> tuple[uuid.UUID, bool]:
    """Match the article to an event or seed one, and write the membership.
    Returns (event_id, is_new_event).

    Under one advisory lock for the whole match-or-create: two consumers (a
    second replica, or XAUTOCLAIM handing a slow message on) would otherwise
    both miss the match and seed two events for one story. The lock serialises
    exactly what the "correlation runs at concurrency 1" deployment rule
    serialised, but on the database, where a rule cannot be forgotten; the
    unique constraint on article_id (migration a7c3e91d4b28) makes the bad
    state unrepresentable even so (audit C3)."""
    await _take_match_lock(session)
    inputs = await _match_inputs(session, article, enrichment, shared, article_id, cve_ids)
    match = await find_event(session, **inputs)
    event, is_new_event = await _write_attach(session, article, enrichment, shared, inputs, match)
    await _upsert_entities(session, event.id, shared.get("entities") or [], article_id)
    if is_new_event:
        await _link_follow_up(session, article_id, event.id)
    return event.id, is_new_event


async def _match_inputs(session, article: Article, enrichment: Enrichment, shared: dict, article_id: uuid.UUID,
                        cve_ids: list[str]) -> dict:
    """find_event's keyword arguments for this article (both match paths)."""
    raw_item = await session.get(RawItem, article.raw_item_id)
    title = raw_item.title if raw_item else "(untitled)"
    url = (raw_item.url_canonical or raw_item.url) if raw_item else None
    published_at = raw_item.published_at if raw_item else None

    embedding = await _first_chunk_embedding(session, article_id)
    # The outlet is not an actor in its own coverage: left in, `prajavani` was
    # the most-shared "entity" across a 139-article over-merge, i.e. the thing
    # doing the merging.
    entity_names = [e["name"] for e in (shared.get("entities") or []) if e.get("name")]
    entity_slugs = [entity_slug(n) for n in await drop_source_names(session, entity_names)]

    gist = article.gist_embedding
    source = await session.get(Source, raw_item.source_id) if raw_item else None
    return {
        "cve_ids": cve_ids,
        "url": url,
        "title": title,
        "published_at": published_at,
        "embedding": embedding,
        "entity_slugs": entity_slugs or None,
        "gist": [float(v) for v in gist] if gist is not None else None,
        "verify_block": article_block(
            source=source.slug if source else "unknown",
            published_at=published_at,
            headline=english_headline(shared) or title,
            summary=enrichment.summary or "",
        ),
        "article_id": article_id,
    }


async def _write_attach(session, article: Article, enrichment: Enrichment, shared: dict, inputs: dict,
                        match: Match | None) -> tuple[Event, bool]:
    """The membership: into the matched record, or a new record founded on this
    article. Returns (event, is_new_event); the caller links a follow-up."""
    raw_item = await session.get(RawItem, article.raw_item_id)  # identity map: no query on the legacy path
    title, embedding = inputs["title"], inputs["embedding"]
    classification = (raw_item.classification or {}) if raw_item else {}
    if match is not None:
        event = await session.get(Event, match.event_id)
        is_new_event = False
    else:
        canon, by = canonical_title(shared, title)
        event = Event(
            id=uuid.uuid4(),
            title=canon,
            headline_by=by,
            summary=enrichment.summary,
            sector=classification.get("sector", "other"),
            subsector=classification.get("subsector"),
            subject_path=classification.get("subject_path"),
            subject_confidence=classification.get("subject_confidence"),
            regions=shared.get("regions") or classification.get("regions") or [],
            occurred_at=enrichment.occurred_at,
            embedding=embedding,
        )
        session.add(event)
        is_new_event = True

    if event.image_url is None and raw_item is not None and raw_item.image_url:
        event.image_url = raw_item.image_url
    session.add(
        EventMembership(
            event_id=event.id,
            article_id=inputs["article_id"],
            match_type=match.match_type if match else "new_event",
            match_score=match.match_score if match else None,
            is_survivor=is_new_event,
        )
    )
    return event, is_new_event


# ── PRISM_MATCH=optimistic (T-010): the judges run with no lock held ──

MATCH_ATTEMPTS = 2  # the first try and one retry (design point 3)
ENTITY_ATTEMPTS = 3
RETRYABLE = {"40P01", "40001"}  # deadlock detected, serialization failure
EXACT_TIERS = frozenset({"cve_id", "url_exact"})  # legacy attaches on these without asking Jev
SEQ_PROBE_INTERVAL_S = 60
_seq_migrated = False
_seq_probed_at = float("-inf")  # time.monotonic() of the last probe that found no column
_fallback_warned: set[str] = set()


async def _optimistic_ready(session) -> bool:
    """PRISM_MATCH=optimistic, and it can run: it needs Jev's word on every
    attach (verify mode `confirm`) and event_memberships.seq (only the API
    migrates, so a worker can boot first). Otherwise legacy runs, and says so."""
    settings = get_settings()
    if settings.prism_match != "optimistic":
        return False
    if settings.prism_event_verify != "confirm":
        return _fall_back("event_verify_not_confirm")
    global _seq_migrated, _seq_probed_at
    if not _seq_migrated and time.monotonic() - _seq_probed_at >= SEQ_PROBE_INTERVAL_S:
        _seq_probed_at = time.monotonic()
        _seq_migrated = (
            await session.execute(text("SELECT 1 FROM information_schema.columns "
                                       "WHERE table_name = 'event_memberships' AND column_name = 'seq'"))
        ).first() is not None
    return True if _seq_migrated else _fall_back("no_seq_column")


def _fall_back(reason: str) -> bool:
    """Legacy runs instead; said once per process per reason, not per article."""
    if reason not in _fallback_warned:
        _fallback_warned.add(reason)
        logger.warning("optimistic_match_unavailable_running_legacy", reason=reason)
    return False


async def _max_seq(session) -> int:
    """The highest membership seq committed. Every seq is taken under the match
    lock, so anything committed after this read has a higher one — which holds
    only under READ COMMITTED (a fresh snapshot per statement): asserted."""
    s0, isolation = (
        await session.execute(text("SELECT coalesce(max(seq), 0), current_setting('transaction_isolation') "
                                   "FROM event_memberships"))
    ).one()
    if isolation != "read committed":
        raise RuntimeError(f"optimistic attach needs READ COMMITTED isolation, got {isolation}")
    return s0


async def _attach_optimistic(article: Article, enrichment: Enrichment, shared: dict, article_id: uuid.UUID,
                             cve_ids: list[str]) -> tuple[uuid.UUID, bool]:
    """Legacy's decisions with the match lock held for SQL only (T-010).
    T1, no lock: s0, then find_event (the judge, the band). T2, under the lock:
    any membership after s0 this attempt did not judge that shares the gist
    floor, the URL or a CVE is a rival; none → attach or found and commit; some
    → release, judge only them, retry once. T3, no lock: the entities."""
    judged: set[uuid.UUID] = set()
    async with session_scope() as session:
        s0 = await _max_seq(session)  # first: anything committed after it is judged or a rival
        inputs = await _match_inputs(session, article, enrichment, shared, article_id, cve_ids)
        match = await find_event(session, **inputs, judged=judged)
    if match is not None:
        judged.add(match.event_id)
    for attempt in range(1, MATCH_ATTEMPTS + 1):
        done, rivals, match = await _commit_or_rivals(
            article, enrichment, shared, inputs, s0, judged, match, last=attempt == MATCH_ATTEMPTS)
        if done is not None:
            break
        match, answered = await _judge_rivals(inputs, rivals, match)
        judged.update(answered)  # a rival the judge never answered on stays a rival
    await _upsert_entities_retried(done[0], shared.get("entities") or [], article_id)
    return done


async def _commit_or_rivals(article: Article, enrichment: Enrichment, shared: dict, inputs: dict, s0: int,
                            judged: set[uuid.UUID], match: Match | None, *, last: bool):
    """One T2, SQL only, under the match lock. Returns (result, rivals, match):
    the result when the article is attached, else the rivals to judge and the
    target still in hand. s0 stays T1's: a rival the judge answered on is out
    by `judged`, and one it never answered on must still count. On the last
    attempt it attaches to the verified, unmerged target in hand whatever is
    still racing, and founds a record only when none is (ruling 2026-12-10)."""
    article_id = inputs["article_id"]
    session = None
    try:
        async with session_scope() as session:
            await _take_match_lock(session)
            attached = (
                await session.execute(select(EventMembership.event_id).where(EventMembership.article_id == article_id))
            ).scalar_one_or_none()
            if attached is not None:  # another delivery of this article got here first
                return (attached, False), [], match
            rivals = await _rivals(session, s0, gist=inputs["gist"], url=inputs["url"], cve_ids=inputs["cve_ids"],
                                   judged=judged)
            rivals, match = await _target_in_hand(session, match, rivals)
            if rivals and not last:
                return None, rivals, match
            event, is_new_event = await _write_attach(session, article, enrichment, shared, inputs, match)
            if is_new_event:
                await _link_follow_up(session, article_id, event.id)
            if rivals:
                logger.warning("optimistic_attach_with_unjudged_rivals", article_id=str(article_id),
                               rivals=len(rivals), target=str(match.event_id) if match else None,
                               founded=is_new_event)
            return (event.id, is_new_event), [], match
    finally:
        await _record_match_lock(session, article_id)  # held_ms: this T2's SQL only


async def _target_in_hand(session, match: Match | None,
                          rivals: list[uuid.UUID]) -> tuple[list[uuid.UUID], Match | None]:
    """The rivals that still count and the target after any fold since T1. A
    folded target is carried to its survivor on the merge's word, never
    dropped: dropped, a failed rival judge left nothing in hand and the article
    founded a duplicate. An exact-key target (legacy never asks Jev) outranks
    every rival, so none is judged."""
    if match is None:
        return rivals, None
    survivor, seen = None, {match.event_id}
    while (nxt := (await session.execute(text("SELECT merged_into FROM events WHERE id = :e"),
                                         {"e": str(survivor or match.event_id)})).scalar_one_or_none()) is not None \
            and nxt not in seen:
        survivor = nxt
        seen.add(nxt)
    if survivor is not None:
        match = Match(event_id=survivor, match_type=match.match_type, match_score=match.match_score)
    return ([] if match.match_type in EXACT_TIERS else rivals), match


async def _rivals(session, s0: int, *, gist: list[float] | None, url: str | None, cve_ids: list[str],
                  judged: set[uuid.UUID]) -> list[uuid.UUID]:
    """Unmerged records that gained a member after s0, not judged in this
    attempt, whose member ARTICLE is inside the gist floor or shares the
    canonical URL or a CVE id. The article, not the record's projection: that
    is rebuilt only after the commit."""
    keys, params = [], {"s0": s0, "judged": [str(j) for j in judged]}
    floor = _scale().get("gist_candidate")
    if gist is not None and floor is not None:
        keys.append("a.gist_embedding <=> CAST(:vec AS vector) <= :floor")
        params |= {"vec": "[" + ",".join(f"{v:.6f}" for v in gist) + "]", "floor": floor}
    if url:
        keys.append("coalesce(ri.url_canonical, ri.url) = :url")
        params["url"] = url
    if cve_ids:
        keys.append("jsonb_exists_any(en.lens_fields -> 'cyber' -> 'cve_ids', CAST(:cves AS text[]))")
        params["cves"] = list(cve_ids)
    if not keys:
        return []
    rows = await session.execute(
        text(
            f"""
            SELECT DISTINCT m.event_id
            FROM event_memberships m
            JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
            JOIN articles a ON a.id = m.article_id
            JOIN raw_items ri ON ri.id = a.raw_item_id
            LEFT JOIN enrichments en ON en.article_id = a.id
            WHERE m.seq > :s0 AND NOT m.event_id = ANY(CAST(:judged AS uuid[]))
              AND ({" OR ".join(keys)})
            ORDER BY m.event_id
            """
        ),
        params,
    )
    return [r.event_id for r in rows]


async def _judge_rivals(inputs: dict, rivals: list[uuid.UUID],
                        match: Match | None) -> tuple[Match | None, set[uuid.UUID]]:
    """The retry's one Jev call, outside the lock, on the rivals only: the
    target (the best that Jev alone would attach, when it is surer) and the
    rivals Jev answered on."""
    article_id = inputs["article_id"]
    async with session_scope() as session:
        blocks = await event_blocks(session, rivals, near=inputs["gist"])
        try:
            verdicts, model, _ = await judge_story(article_id=article_id, block=inputs["verify_block"],
                                                   candidates=[Candidate(e, None) for e in rivals], blocks=blocks)
        except Exception as exc:  # noqa: BLE001 — network only, as clustering._verified: an unjudged rival is refused
            logger.warning("optimistic_rival_judge_failed", article_id=str(article_id), unjudged=len(rivals),
                           error=str(exc)[:160] or type(exc).__name__)
            return match, set()
        await record(session, article_id=article_id, scored=verdicts, model=model, mode="confirm")
    answered = {v.candidate.event_id for v in verdicts}
    best = max((v for v in verdicts if _attaches(v, set())), key=lambda v: v.same, default=None)
    if best is None or (match is not None and best.same <= match.match_score):
        return match, answered
    return Match(event_id=best.candidate.event_id, match_type="verified", match_score=best.same), answered


async def _upsert_entities_retried(event_id: uuid.UUID, entities: list[dict], article_id: uuid.UUID) -> None:
    """T3: the entities in their own transaction, a deadlock or serialization
    failure retried; the last one raises so the stream redelivers, and the
    redelivery (already attached) upserts them again."""
    for attempt in range(1, ENTITY_ATTEMPTS + 1):
        try:
            async with session_scope() as session:
                await _upsert_entities(session, event_id, entities, article_id)
            return
        except DBAPIError as exc:
            if attempt == ENTITY_ATTEMPTS or not sqlstate_in_chain(exc, RETRYABLE):
                raise
            logger.warning("entity_upsert_retry", article_id=str(article_id), attempt=attempt)


async def _link_follow_up(session, article_id: uuid.UUID, event_id: uuid.UUID) -> None:
    """A new record Jev judged part of an existing one's story is linked to it,
    the earlier record by first report `leads_to` the later. Only on Jev's word
    (the follow-up answer kept by clustering._verified, mode `confirm`), at the
    floor, strongest first — never on shared actors or topic alone. The record
    page reads these as "Earlier / Later in this story".

    The existing record is not always the earlier one: after a backlog the
    queue drains out of publication order, so the record founded first can
    hold the later report. place_in_time sets the new record's time and turns
    the link the right way round."""
    row = (
        await session.execute(
            text(
                "SELECT event_id, story_noul FROM event_match_verdicts "
                "WHERE article_id = :a AND mode = 'confirm' AND story_noul >= :floor AND event_id <> :e "
                "ORDER BY story_noul DESC, event_id LIMIT 1"
            ),
            {"a": str(article_id), "floor": get_settings().prism_follow_up_min, "e": str(event_id)},
        )
    ).first()
    if row is None:
        return
    await session.flush()  # the new record's row, which the link references
    await session.execute(
        text(
            "INSERT INTO event_links (id, from_event_id, to_event_id, relation, confidence, method) "
            "VALUES (:i, :f, :t, 'leads_to', :c, 'verified') "
            "ON CONFLICT ON CONSTRAINT uq_event_links_pair DO NOTHING"
        ),
        {"i": str(uuid.uuid4()), "f": str(row.event_id), "t": str(event_id), "c": float(row.story_noul)},
    )
    await place_in_time(session, event_id)


# ── Deferred analysis: real-time attach above, debounced LLM analysis here ──

DIRTY_KEY = "dirty:events"
STORY_KEY = "dirty:stories"  # new records for the story loop (PRISM_STORY_LOOP), due at once
STORY_RETRY_KEY = "dirty:story_retry"  # placements that raised, retried in every PRISM_STORY_LOOP mode
ANALYSIS_DEBOUNCE_S = 90  # coalesce a burst of coverage for one story into one pass
RETRY_BACKOFF_S = 300  # _requeue: the first retry's delay, doubling
MAX_RETRIES = 8
SWEEP_BATCH = 20


class _QueueLogs(NamedTuple):
    """A queue's log and timing names, spelled out so each can be grepped."""

    claimed: str
    queue_age: str
    failed: str
    requeue_failed: str
    abandoned: str


ANALYSIS_LOGS = _QueueLogs("analysis_claimed", "analysis.queue_age", "deferred_analysis_failed",
                           "analysis_requeue_failed", "analysis_abandoned")
STORY_LOGS = _QueueLogs("story_claimed", "story.queue_age", "deferred_story_failed",
                        "story_requeue_failed", "story_abandoned")
STORY_RETRY_LOGS = _QueueLogs("story_retry_claimed", "story_retry.queue_age", "story_retry_failed",
                              "story_retry_requeue_failed", "story_retry_abandoned")
# queue_unplaced: a live record this old with no story_events row lost its placement.
UNPLACED_AFTER_S = 3600
UNPLACED_WINDOW_H = 72  # by last_updated_at (ix_events_last_updated); older orphans need tools/assign_stories
UNPLACED_BATCH = 50
# Each retry holds the stories lock through a 5-10 s search: spread a pass out, not back to back.
UNPLACED_STAGGER_S = 30
UNPLACED_NAMED = 10  # ids on the alert, so a record that ages out of the window was named


async def mark_event_dirty(event_id: uuid.UUID) -> None:
    """Schedule a debounced analysis. Leading debounce (NX): the first article
    schedules it ANALYSIS_DEBOUNCE_S out; later coverage in the window rides the
    same pass (the sweeper re-reads all members at fire time)."""
    try:
        await get_redis().zadd(DIRTY_KEY, {str(event_id): time.time() + ANALYSIS_DEBOUNCE_S}, nx=True)
    except Exception:  # noqa: BLE001 — never fail ingest on the dirty-mark
        logger.exception("mark_event_dirty_failed", event_id=str(event_id))


async def mark_story_due(event_id: uuid.UUID) -> None:
    """Queue a new record for the story loop, due now. A failed mark leaves the
    record to the analysis' own assign_story, 90 s later."""
    try:
        await get_redis().zadd(STORY_KEY, {str(event_id): time.time()}, nx=True)
    except Exception:  # noqa: BLE001 — never fail ingest on the mark
        logger.exception("mark_story_due_failed", event_id=str(event_id))


async def run_due_analyses() -> int:
    """Drain events whose debounce has elapsed and analyze each once."""
    return await _drain(DIRTY_KEY, ANALYSIS_LOGS, analyze_event_now)


async def run_due_stories() -> int:
    """Place the records the story loop has queued (PRISM_STORY_LOOP)."""
    return await _drain(STORY_KEY, STORY_LOGS, _place_early)


async def run_story_retries() -> int:
    """Retry the placements that raised (analyze_event_now, queue_unplaced)."""
    return await _drain(STORY_RETRY_KEY, STORY_RETRY_LOGS, _place_now)


async def _place_now(event_id: uuid.UUID) -> None:
    async with session_scope() as session:
        await assign_story(session, event_id)  # once per record; a no-op when placed or PRISM_STORIES=off


async def queue_unplaced() -> int:
    """Queue for a retry the live records older than UNPLACED_AFTER_S that have no
    story, and say so at error level (Sentry): what a failed retry, a lost queue item
    or a crash left behind. The index range on last_updated_at bounds the scan; each
    row is one probe of story_events' primary key."""
    if get_settings().prism_stories not in ("shadow", "live"):
        return 0
    async with session_scope() as session:
        rows = (
            await session.execute(
                text(
                    "SELECT e.id, extract(epoch FROM now() - e.first_seen_at) AS age_s, "
                    "count(*) OVER () AS total FROM events e "
                    "WHERE e.last_updated_at >= now() - make_interval(hours => :window) "
                    "AND e.first_seen_at < now() - make_interval(secs => :after) "
                    "AND e.merged_into IS NULL "
                    "AND NOT EXISTS (SELECT 1 FROM story_events se WHERE se.event_id = e.id) "
                    "ORDER BY e.first_seen_at LIMIT :n"
                ),
                {"window": UNPLACED_WINDOW_H, "after": UNPLACED_AFTER_S, "n": UNPLACED_BATCH},
            )
        ).all()
    if not rows:
        return 0
    # Before the zadd: Redis being down must not lose the alert.
    logger.error("stories_unplaced", count=rows[0].total, oldest_s=round(rows[0].age_s),
                 event_ids=[str(r.id) for r in rows[:UNPLACED_NAMED]])
    now = time.time()
    # NX: an item already backing off keeps its delay.
    await get_redis().zadd(STORY_RETRY_KEY, {str(r.id): now + i * UNPLACED_STAGGER_S for i, r in enumerate(rows)},
                           nx=True)
    return len(rows)


async def _drain(key: str, logs: _QueueLogs, work: Callable[[uuid.UUID], Awaitable[object]]) -> int:
    """Claim each due item of the `key` queue and run `work` on it, one at a time."""
    redis = get_redis()
    due = await redis.zrangebyscore(key, 0, time.time(), start=0, num=SWEEP_BATCH, withscores=True)
    done = 0
    for raw, due_at in due:
        eid = raw.decode() if isinstance(raw, (bytes, bytearray)) else raw
        if not await redis.zrem(key, eid):
            continue  # another sweeper claimed it
        queue_age_ms = (time.time() - due_at) * 1000
        logger.info(logs.claimed, event_id=eid, queue_age_ms=round(queue_age_ms, 1))
        await timings.observe(logs.queue_age, queue_age_ms)
        try:
            await work(uuid.UUID(eid))
        except asyncio.CancelledError:  # shutdown: the claimed item goes back, due now
            try:
                await redis.zadd(key, {eid: time.time()}, nx=True)
            except Exception:  # noqa: BLE001 — the cancel must win, or shutdown hangs
                logger.exception(logs.requeue_failed, event_id=eid, step="cancel")
            raise
        except Exception:
            logger.exception(logs.failed, event_id=eid)
            await _requeue(key, logs, eid)
            continue
        done += 1
        try:
            await redis.hdel(f"{key}:attempts", eid)
        except Exception:  # noqa: BLE001 — a stale count only shortens a later retry run
            logger.exception(logs.requeue_failed, event_id=eid, step="clear_attempts")
    return done


async def _requeue(key: str, logs: _QueueLogs, eid: str) -> None:
    """The item was claimed (zrem), so a transient failure (an LLM timeout, credits
    exhausted mid-run) would leave it undone for good: retry it after
    RETRY_BACKOFF_S, doubling, and after MAX_RETRIES (~21 h) drop it. A dropped
    analysis runs again only if another member joins the record (mark_event_dirty);
    with none, the error line is its only trace. A dropped placement was already
    made by the analysis' assign_story; a dropped retry is queued again by
    queue_unplaced's next pass."""
    attempts_key = f"{key}:attempts"
    try:
        redis = get_redis()
        attempts = await redis.hincrby(attempts_key, eid, 1)
        if attempts > MAX_RETRIES:
            await redis.hdel(attempts_key, eid)
            logger.error(logs.abandoned, event_id=eid, attempts=attempts)
            return
        await redis.zadd(key, {eid: time.time() + RETRY_BACKOFF_S * 2 ** (attempts - 1)}, nx=True)
    except Exception:
        logger.exception(logs.requeue_failed, event_id=eid)


async def _place_early(event_id: uuid.UUID) -> None:
    """The story loop: on, place the record now (a failed judge is retried, not
    founded); shadow, only decide and remember."""
    loop = get_settings().prism_story_loop
    if loop == "off":
        return  # queued before the flag went off; the analysis places it
    async with session_scope() as session:
        if loop == "on":
            await assign_story(session, event_id, strict=True)
        else:
            await decide_in_shadow(session, event_id)


async def analysis_queue() -> dict | None:
    """How many analyses are due and how long the oldest has waited; None when
    Redis cannot be read (unknown, not empty)."""
    now = time.time()
    try:
        pipe = get_redis().pipeline(transaction=False)
        pipe.zcount(DIRTY_KEY, 0, now)
        pipe.zrange(DIRTY_KEY, 0, 0, withscores=True)
        due, oldest = await pipe.execute()
    except Exception as exc:  # noqa: BLE001 — a report, never a failure
        logger.warning("analysis_queue_unavailable", error=str(exc)[:160])
        return None
    return {"due": int(due), "oldest_due_age_s": round(now - oldest[0][1], 1) if due and oldest else None}


async def analyze_event_now(event_id: uuid.UUID) -> None:
    """The deferred work: the record's story, perspectives/impacts/briefs + thread linking + republish."""
    try:
        await _place_now(event_id)
    except Exception:
        # Stories are additive; never fail analysis over them. Retried with the queues' back-off.
        logger.exception("story_assign_failed", event_id=str(event_id))
        await _requeue(STORY_RETRY_KEY, STORY_RETRY_LOGS, str(event_id))
    has_news, ran_llm = await _analyze_event(event_id)
    if has_news and ran_llm:
        try:
            await link_event_threads(event_id)
        except Exception:
            # Threads are additive; never fail analysis over them.
            logger.exception("thread_linking_failed", event_id=str(event_id))


async def _first_chunk_embedding(session, article_id: uuid.UUID) -> list[float] | None:
    result = await session.execute(
        text(
            "SELECT embedding FROM article_chunks WHERE article_id = :aid ORDER BY chunk_index LIMIT 1"
        ),
        {"aid": str(article_id)},
    )
    row = result.first()
    if row and row.embedding is not None:
        raw = row.embedding
        if isinstance(raw, str):
            return json.loads(raw)
        return list(raw)
    return None


async def _upsert_entities(
    session, event_id: uuid.UUID, entities: list[dict], article_id: uuid.UUID
) -> None:
    blocked = await source_name_slugs(session)
    kept: dict[str, tuple[str, dict]] = {}
    for extracted in entities[:15]:
        name = (extracted.get("name") or "").strip()
        # Filtered here as well as at the gate: an outlet that reaches the graph
        # becomes a cast name, and `tv9kannada` led a live trending story.
        if name and entity_slug(name) not in blocked:
            kept.setdefault(entity_slug(name), (name, extracted))
    # One insert per slug, in slug order: two attaches upserting overlapping
    # casts at once take the rows' locks in the same order, so never deadlock.
    for slug, (name, extracted) in sorted(kept.items()):
        stmt = (
            pg_insert(Entity)
            .values(
                id=uuid.uuid4(),
                slug=slug,
                name=name,
                entity_type=extracted.get("type", "organization"),
            )
            .on_conflict_do_nothing(index_elements=["slug"])
            .returning(Entity.id)
        )
        result = await session.execute(stmt)
        entity_id = result.scalar_one_or_none()
        if entity_id is None:
            # FOLLOW THE FOLD. This is the path every mention takes, and it used to
            # stop at whatever row carried the slug — including one already merged
            # away. Folding "Rashtriya Swayamsevak Sangh" into "RSS" repoints the
            # existing mentions but keeps the old row, because real articles use
            # that name; so the next article naming it landed straight back on the
            # dead row and the split reopened.
            #
            # Measured on production 2026-09-03: 31 mentions attached to redirected
            # entities, every one created that day by a single ingestion run —
            # RSS, AICC, Directorate of Enforcement, AAP. The one-off fold reported
            # success while the graph re-fragmented at ingest speed underneath it.
            existing = (
                await session.execute(
                    select(Entity.id, Entity.merged_into).where(Entity.slug == slug)
                )
            ).first()
            entity_id = await _follow_merge(session, *existing) if existing else None
        if entity_id is None:
            continue
        # Both links, written together. The event-level one is what the rest of
        # the product reads; the article-level one is what the matcher weighs, so
        # an actor named by one absorbed article cannot speak for the whole event.
        await session.execute(
            pg_insert(ArticleEntity)
            .values(
                id=uuid.uuid4(),
                article_id=article_id,
                entity_id=entity_id,
                role=extracted.get("role", "affected"),
            )
            .on_conflict_do_nothing(index_elements=["article_id", "entity_id"])
        )
        link = (
            pg_insert(EventEntity)
            .values(
                id=uuid.uuid4(),
                event_id=event_id,
                entity_id=entity_id,
                role=extracted.get("role", "affected"),
            )
            .on_conflict_do_nothing(
                index_elements=["event_id", "entity_id"]
            )
        )
        await session.execute(link)


async def _lock_record(session, event_id: uuid.UUID) -> None:
    """The record's row, before a rebuild reads its members: two rebuilds of one
    record interleaved let the stale write win. The row, not an advisory key:
    merge.apply holds it FOR UPDATE and then rebuilds in the same transaction,
    so a separate projection lock deadlocked against the rebuild's own UPDATE of
    the row. NO KEY: a membership insert's foreign-key check is not held up.
    Lock order is global → record; nothing takes the match lock after a row."""
    await session.execute(text("SELECT 1 FROM events WHERE id = :e FOR NO KEY UPDATE"), {"e": str(event_id)})


async def _rebuild_projection(event_id: uuid.UUID, session=None, *, touch: bool = True) -> None:
    """Merge member enrichments into the served projection. `touch=False`
    leaves last_updated_at alone — a backfill re-deriving the record is not news.

    Never merge identity, never inflate impact: lens fields are merged
    field-by-field, the first member to disclose a value keeping it; disclosed
    values are attributed once.

    Its own transaction, unless handed one: correlation/merge.py rebuilds the
    survivor inside the merge so the fold and the counts commit together.
    """
    async with nullcontext(session) if session is not None else session_scope() as session:
        await _lock_record(session, event_id)
        rows = (
            await session.execute(
                text(
                    """
                    SELECT e.shared_fields, e.lens_fields, e.summary, e.event_type, s.slug AS source_slug,
                           s.country AS source_country, s.language AS source_language,
                           s.publisher AS source_publisher,
                           ri.title AS article_title, ri.published_at AS published_at,
                           ri.raw ->> 'sourcecountry' AS gdelt_country,
                           ri.classification AS classification
                    FROM event_memberships em
                    JOIN articles a ON a.id = em.article_id
                    JOIN enrichments e ON e.article_id = a.id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    JOIN sources s ON s.id = ri.source_id
                    WHERE em.event_id = :eid
                    -- em.id breaks the tie, and the tie is REAL: created_at
                    -- defaults to now(), which Postgres evaluates as the
                    -- TRANSACTION start time — so every member inserted in one
                    -- transaction gets an identical timestamp and the row order
                    -- is then arbitrary. summaries[0] is the founder's summary,
                    -- so an unstable sort silently swaps the event's summary for
                    -- a later member's, reintroducing the exact headline/summary
                    -- mismatch #135 fixed.
                    -- The founder is the earliest member, and the tie is REAL:
                    -- created_at defaults to now(), which Postgres evaluates as
                    -- the TRANSACTION start time, so members written in one
                    -- transaction share a timestamp exactly. em.id is a uuid4 and
                    -- orders nothing. Falling back to the article's own clock makes
                    -- this both deterministic and semantically right — the founder
                    -- is the first article published, not the first row inserted.
                    -- summaries[0] is the event summary, so an unstable sort
                    -- silently swaps in a later member's and reintroduces the
                    -- headline/summary mismatch #135 fixed.
                    -- The record's own founder first, whenever it was written: a merge
                    -- moves the absorbed record's members in with their OLD created_at,
                    -- and 144 of 878 merged records took the absorbed founder's summary
                    -- under their own headline (2026-09-29). Only the founder is 'new_event'.
                    ORDER BY (em.match_type = 'new_event') DESC, em.created_at, ri.published_at NULLS LAST, a.id
                    """
                ),
                {"eid": str(event_id)},
            )
        ).mappings().all()
        if not rows:
            return

        cyber: dict = {}
        finance: dict = {}
        summaries: list[str] = []
        event_types: list[str] = []
        source_slugs: list[str] = []
        role_interests: set[str] = set()
        origins: dict[str, int] = {}
        unknown_origins = 0
        # Distinct MASTHEADS, which is what 'single-origin' means to a reader:
        # one newsroom telling this, nobody corroborating it. Publisher rather
        # than source slug so The Hindu's six regional feeds count once.
        publishers: set[str] = set()
        # When the NEWS happened, as distinct from when Prism noticed it.
        latest_published: object = None
        languages: set[str] = set()
        best_headline: dict[str, dict] = {}  # lang -> most-recent member headline
        for row in rows:
            source_slugs.append(row["source_slug"])
            role_interests.update((row["classification"] or {}).get("role_interests") or [])
            # Per-language display headline: the cluster stays cross-language; the
            # feed renders each reader the headline in their preferred language (or
            # falls back to English). Keep the most recent title per language.
            lang = row["source_language"]
            if lang:
                languages.add(lang)
                title = row["article_title"]
                if title:
                    pub = row["published_at"]
                    cur = best_headline.get(lang)
                    if cur is None or (
                        pub is not None and (cur["_pub"] is None or pub > cur["_pub"])
                    ):
                        best_headline[lang] = {
                            "lang": lang,
                            "title": title,
                            "source_slug": row["source_slug"],
                            "published_at": pub.isoformat() if pub else None,
                            "_pub": pub,
                        }
            publishers.add(row["source_publisher"] or row["source_slug"])
            if row["published_at"] and (
                latest_published is None or row["published_at"] > latest_published
            ):
                latest_published = row["published_at"]
            origin = row["source_country"] or gdelt_country_to_iso(row["gdelt_country"])
            if origin:
                origins[origin] = origins.get(origin, 0) + 1
            else:
                unknown_origins += 1
            if row["summary"]:
                summaries.append(row["summary"])
            if row["event_type"]:
                event_types.append(row["event_type"])
            row_finance = (row["lens_fields"] or {}).get("finance") if row["lens_fields"] else None
            if row_finance:
                for ticker in row_finance.get("tickers") or []:
                    finance.setdefault("tickers", [])
                    if ticker not in finance["tickers"]:
                        finance["tickers"].append(ticker)
                if row_finance.get("sector") and not finance.get("sector"):
                    finance["sector"] = row_finance["sector"]
                if row_finance.get("catalyst") and not finance.get("catalyst"):
                    finance["catalyst"] = row_finance["catalyst"]
                # Prefer the highest-confidence price read; never average —
                # a disclosed read is attributed once (no impact inflation).
                pi = row_finance.get("price_impact")
                if pi and (pi.get("confidence") or 0) >= (
                    (finance.get("price_impact") or {}).get("confidence") or 0
                ):
                    finance["price_impact"] = pi
            row_lens = (row["lens_fields"] or {}).get("cyber") if row["lens_fields"] else None
            if not row_lens:
                continue
            for cve in row_lens.get("cve_ids") or []:
                cyber.setdefault("cve_ids", [])
                if cve not in cyber["cve_ids"]:
                    cyber["cve_ids"].append(cve)
            if row_lens.get("cvss") and not cyber.get("cvss"):
                if row_lens["cvss"].get("score") is not None:
                    cyber["cvss"] = row_lens["cvss"]
            if row_lens.get("exploitation") and not cyber.get("exploitation"):
                if any(v is not None for v in row_lens["exploitation"].values()):
                    cyber["exploitation"] = row_lens["exploitation"]
            if row_lens.get("affected") and len(row_lens["affected"]) > len(cyber.get("affected", [])):
                cyber["affected"] = row_lens["affected"]
            if row_lens.get("remediation") and any(
                v is not None for v in row_lens["remediation"].values()
            ):
                cyber.setdefault("remediation", row_lens["remediation"])
            for cm in row_lens.get("control_mapping") or []:
                cyber.setdefault("control_mapping", [])
                if cm not in cyber["control_mapping"]:
                    cyber["control_mapping"].append(cm)
            for cwe in row_lens.get("weakness") or []:
                cyber.setdefault("weakness", [])
                if cwe not in cyber["weakness"]:
                    cyber["weakness"].append(cwe)

        event = await session.get(Event, event_id)
        if event is None:
            return
        # The FOUNDER's summary, not the newest member's.
        #
        # `rows` is ordered by em.created_at, so summaries[-1] was whichever
        # article joined most recently — while the title is copied from the
        # founding article at creation and never changes. Those are different
        # articles for any event with more than one member, so the headline and
        # the summary underneath it described different pieces of news. Measured
        # on production: 830 of 1,054 multi-member events, 79%.
        #
        # It is worst exactly where a reader notices. The lead story on the feed
        # read "AAIB explains to SC why AI171 crash report is getting delayed"
        # over a summary about a seafarer missing in the Black Sea, because one
        # late member had wrongly merged on the shared entity "Supreme Court".
        # One bad merge at the tail replaced the whole event's summary; the
        # founder's own summary ("Aircraft Accident Investigation Bureau informs
        # Supreme Court") matched its headline perfectly.
        #
        # Coherence beats freshness here: a headline and a summary about the same
        # article is the product's basic promise, and a stale-but-matching summary
        # is a far smaller defect than a mismatched one. Updating BOTH from the
        # newest member would also be coherent, but it rewrites the headline a
        # reader may have arrived on, which is a bigger product change than this.
        event.summary = summaries[0] if summaries else event.summary
        classifications = [r["classification"] or {} for r in rows]
        for key, value in (placement(classifications, event.subject_path, event.subject_confidence) or {}).items():
            setattr(event, key, value)
        # Countries stay as the founder's extraction gave them; states are the
        # classifier's, re-read from every member on every rebuild.
        event.regions = [r for r in (event.regions or []) if "-" not in r] + chosen_states(classifications)
        # Merged at WRITE time, never replaced (audit H11). This rebuild owns
        # the keys below and nothing else: lens_briefs and lens_points belong to
        # persist_briefs (the analysis pass, the extractor, and the API's
        # on-demand lens brief). It used to read the projection, keep the briefs
        # it saw, and write the whole object back, so a brief committed between
        # that read and this write was lost and the next reader paid for it
        # again. `||` in one UPDATE reads the row as it is when the write lands.
        computed = {
            "event_type": max(set(event_types), key=event_types.count) if event_types else None,
            # Corroboration: distinct MASTHEADS, the unit /sources counts and the
            # row prints as "k outlets". It was len(rows), the member articles,
            # so one outlet re-filing or carrying a story on three section feeds
            # read as three outlets, and a five-article Indian Express record led
            # the front page (audit P0 #8). Ranking, chart order, the one-source
            # style and Top of the record all read this.
            "source_count": len(publishers),
            # The newest member's publication time. events.last_updated_at is
            # set to now() on every projection rebuild, so it records when the
            # INGEST ran, not when the news happened — the feed printed one
            # identical batch timestamp against every story, and 79% of events
            # (13,657 of 17,385) were more than six hours out, one by 7.7.
            # DESIGN.md reserves the mono provenance line for exactly this
            # claim, so it has to be the news's own clock.
            "latest_published_at": (
                latest_published.isoformat() if latest_published else None
            ),
            "source_slugs": sorted(set(source_slugs)),
            "role_interests": sorted(role_interests),
            # Languages this event is covered in + the per-language display headline
            # (drop the internal sort key). Feed filters/ranks + localises on these.
            "languages": sorted(languages),
            "headlines": [
                {k: v for k, v in h.items() if k != "_pub"}
                for h in sorted(best_headline.values(), key=lambda x: x["lang"])
            ],
            # Origin-country distribution of the coverage — the axis Prism
            # measures balance on (vs. Ground News' US left/right axis).
            "coverage": {
                "origins": origins,
                "unknown": unknown_origins,
                # ONE MASTHEAD, not one country. This was len(origins) == 1,
                # and origins are source COUNTRIES — so on an India-first feed
                # it fired on 97% of multi-article events (1,039 of 1,070) and
                # told a reader nothing. Counting publishers it fires on 57%,
                # which is the thing worth warning about: a story only one
                # newsroom is carrying, with no second account of it.
                "single_origin": len(publishers) == 1 and len(rows) >= 2,
            },
            "cyber": cyber or None,
            "finance": finance or None,
        }
        await session.execute(
            text("UPDATE events SET projection = COALESCE(projection, '{}'::jsonb) || CAST(:p AS jsonb) WHERE id = :eid"),
            {"p": json.dumps(computed, default=str), "eid": str(event_id)},
        )
        # When it was first reported moves with its members (an earlier report
        # joins, a merge brings one in), and its links turn with it.
        await place_in_time(session, event_id)
        if touch:
            event.last_updated_at = func.now()


# Re-run the (LLM) analysis only when the membership crosses a tier — a
# burst of near-simultaneous members otherwise re-buys the same analysis
# once per article. Fibonacci-ish: early members change the story most.
REGEN_TIERS = {2, 3, 5, 8, 13, 21, 34}
# Single-source news has no competing perspective and its brief generates on
# demand — so it never triggers the LLM analysis here (the throughput win).
MIN_SOURCES_FOR_ANALYSIS = 2


async def _analysis_members(session, event_id: uuid.UUID) -> list:
    """The record's reports as the analysis reads them, the founder first."""
    return (
        await session.execute(
            text(
                """
                SELECT a.id AS article_id, e.summary, e.shared_fields,
                       s.name AS source_name, s.country AS source_country,
                       s.slug AS source_slug
                FROM event_memberships em
                JOIN articles a ON a.id = em.article_id
                JOIN enrichments e ON e.article_id = a.id
                JOIN raw_items ri ON ri.id = a.raw_item_id
                JOIN sources s ON s.id = ri.source_id
                WHERE em.event_id = :eid
                -- em.id breaks the tie, and the tie is REAL: created_at
                -- defaults to now(), which Postgres evaluates as the
                -- TRANSACTION start time — so every member inserted in one
                -- transaction gets an identical timestamp and the row order
                -- is then arbitrary. summaries[0] is the founder's summary,
                -- so an unstable sort silently swaps the event's summary for
                -- a later member's, reintroducing the exact headline/summary
                -- mismatch #135 fixed.
                -- The founder is the earliest member, and the tie is REAL:
                -- created_at defaults to now(), which Postgres evaluates as
                -- the TRANSACTION start time, so members written in one
                -- transaction share a timestamp exactly. em.id is a uuid4 and
                -- orders nothing. Falling back to the article's own clock makes
                -- this both deterministic and semantically right — the founder
                -- is the first article published, not the first row inserted.
                -- summaries[0] is the event summary, so an unstable sort
                -- silently swaps in a later member's and reintroduces the
                -- headline/summary mismatch #135 fixed.
                ORDER BY (em.match_type = 'new_event') DESC, em.created_at, ri.published_at NULLS LAST, a.id
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()


async def _run_analysis(
    event_id: uuid.UUID,
    members: list,
    event_summary: str | None,
    event_sector: str | None,
    event_regions: list[str],
    event_projection: dict,
) -> tuple[EventAnalysis, list[str]]:
    """The event-analysis call: prompt from the members, the parsed answer and
    the lenses it was asked for. Writes nothing (evals/brief_groundedness.py
    calls it to regenerate a brief)."""
    settings = get_settings()
    article_lines = []
    for m in members:
        stance = ((m["shared_fields"] or {}).get("stance") or {})
        article_lines.append(
            f"- id={m['article_id']} source={m['source_name']} country={m['source_country'] or '?'} "
            f"stance={stance.get('label') or 'unknown'} summary={m['summary'] or '(none)'}"
        )
    # Every lens the story offers, not only its sector's: a Markets tap on a
    # politics story found no brief and waited ~30 s on the model (audit,
    # 2026-09-27). One more lens is a few hundred output tokens in a call
    # that is made anyway.
    lenses = available_lenses(event_projection, event_sector)
    lens_fields = {k: v for k, v in event_projection.items() if k in ("cyber", "finance") and v}
    prompt = fetch_prompt("event-analysis")
    messages = prompt.compile(
        event_summary=event_summary or "(no summary)",
        sector=event_sector or "unspecified",
        regions=", ".join(event_regions) or "unspecified",
        lenses=", ".join(lenses),
        articles="\n".join(article_lines),
        lens_fields=json.dumps(lens_fields, default=str)[:2500] or "(none)",
    )
    analysis = await structured_chat(
        model=settings.prism_model_correlate,
        messages=messages,
        output_model=EventAnalysis,
        trace_name="event-analysis",
        max_tokens=6000,
        # At glm's default reasoning a call wrote 2,567 tokens in 39.5 s for
        # $0.00166; minimal on the brief providers wrote 661 in 9.2 s for
        # $0.00053, all valid, briefs as grounded (bake-off, 8 prod records,
        # 2026-09-29). It was the second-largest line on the bill.
        reasoning=REASONING_OFF,
        providers=[p.strip() for p in settings.prism_brief_providers.split(",") if p.strip()] or None,
        metadata={"stage": "correlation", "event_id": str(event_id)},
        langfuse_prompt=prompt if prompt.version else None,
    )
    return analysis, lenses


async def _analyze_event(event_id: uuid.UUID) -> tuple[bool, bool]:
    """One pass per tier: perspectives + impacts + pipeline briefs.

    Returns (has_news, ran_llm/deterministic-analysis).
    """
    async with session_scope() as session:
        members = await _analysis_members(session, event_id)
        event = await session.get(Event, event_id)
        event_summary = event.summary if event else ""
        event_sector = event.sector if event else None
        event_regions = list(event.regions or []) if event else []
        event_projection = dict(event.projection or {}) if event else {}
        # The marker the analysis writes, or rows an analysis wrote before it existed.
        analysed = "analysed_members" in event_projection or (
            await session.execute(
                text("SELECT 1 FROM perspectives WHERE event_id = :eid LIMIT 1"),  # perspectives: dropped in T-028
                {"eid": str(event_id)},
            )
        ).first() is not None
    if not members:
        return False, False

    has_news = any(m["source_slug"] not in RAW_RECORD_FEEDS for m in members)

    # Single-source news: no competing perspectives; brief is generated on demand
    # on first view. Skip the LLM entirely — this is where most events land.
    if has_news and len(members) < MIN_SOURCES_FOR_ANALYSIS:
        return has_news, False

    if len(members) not in REGEN_TIERS and analysed:
        return has_news, False  # between tiers: keep the existing analysis

    briefs: dict = {}
    if has_news:
        analysis, lenses = await _run_analysis(
            event_id, members, event_summary, event_sector, event_regions, event_projection
        )
        result = analysis
        briefs = {
            slug: read
            for slug, read in analysis.briefs.model_dump().items()
            if slug in lenses and read and read.get("text")
        }
    else:
        result = _deterministic_correlation(members)
        briefs = template_briefs(event_projection, event_summary)

    valid_article_ids = {str(m["article_id"]) for m in members}
    async with session_scope() as session:
        # Idempotent rebuild: perspectives/impacts are derived data.
        await session.execute(delete(Perspective).where(Perspective.event_id == event_id))
        await session.execute(delete(Impact).where(Impact.event_id == event_id))

        for group in result.perspectives[:4]:  # cap for readability (prompt also asks for <=4)
            member_ids = [uuid.UUID(a) for a in group.article_ids if a in valid_article_ids]
            session.add(
                Perspective(
                    event_id=event_id,
                    label=group.label[:200],
                    origin_country=group.origin_country,
                    stance=group.stance,
                    member_articles=member_ids or None,
                    summary=group.summary,
                )
            )

        impact_ids: list[uuid.UUID] = []
        for imp in result.impacts[:20]:
            impact_id = uuid.uuid4()
            parent_id = None
            if imp.parent_index is not None and 0 <= imp.parent_index < len(impact_ids):
                parent_id = impact_ids[imp.parent_index]
            entity_id = await _resolve_entity(session, imp.entity)
            session.add(
                Impact(
                    id=impact_id,
                    event_id=event_id,
                    entity_id=entity_id,
                    effect=imp.effect[:200],
                    direction=imp.direction,
                    horizon=imp.horizon,
                    confidence=imp.confidence,
                    parent_impact_id=parent_id,
                    provenance={"entity_name": imp.entity},
                )
            )
            impact_ids.append(impact_id)

    try:
        await persist_briefs(event_id, briefs)
    except Exception:
        # Briefs are additive; never fail the correlation stage over them.
        logger.exception("pipeline_briefs_failed", event_id=str(event_id))
        return has_news, True  # unmarked: the next member retries the analysis
    # Marked once everything it produced is stored, never when it produced nothing:
    # an empty analysis retries on the next member. Unlike the old rows check, a
    # result with impacts or briefs and no perspectives counts as analysed (it was
    # re-bought on every member before).
    if result.perspectives or result.impacts or briefs:
        async with session_scope() as session:
            await session.execute(
                text(
                    "UPDATE events SET projection = COALESCE(projection, '{}'::jsonb) "
                    "|| jsonb_build_object('analysed_members', CAST(:n AS int)) WHERE id = :eid"
                ),
                {"n": len(members), "eid": str(event_id)},
            )
    return has_news, True


def _deterministic_correlation(members) -> CorrelationResult:
    """CVE-record-only events: advisory framing + impacts from enrichment."""
    from correlation.schemas import CorrelatedImpact, PerspectiveGroup

    impacts: list[CorrelatedImpact] = []
    seen: set[tuple[str, str]] = set()
    for m in members:
        for imp in ((m["shared_fields"] or {}).get("impacts") or [])[:5]:
            key = (imp.get("entity", ""), imp.get("effect", ""))
            if key in seen:
                continue
            seen.add(key)
            impacts.append(
                CorrelatedImpact(
                    entity=imp.get("entity", "affected systems"),
                    effect=imp.get("effect", "patch_required"),
                    direction=imp.get("direction", "negative"),
                    horizon=imp.get("horizon", "days"),
                    confidence=float(imp.get("confidence", 0.8)),
                )
            )
    return CorrelationResult(
        perspectives=[
            PerspectiveGroup(
                label="Advisory record",
                stance="neutral",
                origin_country="US",
                article_ids=[str(m["article_id"]) for m in members],
                summary="Authoritative vulnerability database records (NVD / CISA KEV).",
            )
        ],
        impacts=impacts,
    )


# Folds observed are one hop; this is a corruption guard, not a limit. Mirrors the
# bound `api/queries/stories.py` puts on the story merge chain, and for the same
# reason: a cycle would hang the caller rather than fail.
_MAX_ENTITY_MERGE_HOPS = 8


async def _follow_merge(session, entity_id: uuid.UUID,
                        merged_into: uuid.UUID | None) -> uuid.UUID:
    """Walk `merged_into` to the row that actually holds the mentions.

    Bounded rather than `while`: a cycle would hang the consumer, and a chain
    longer than this is corruption worth stopping on. Production carries a real
    two-hop chain (CJP -> Cockroach Janta Party -> Cockroach Janata Party), so one
    hop is not enough.
    """
    seen: set[uuid.UUID] = set()
    for _ in range(_MAX_ENTITY_MERGE_HOPS):
        if merged_into is None:
            return entity_id
        if merged_into in seen:
            return entity_id      # cycle: stop on the last sound row
        seen.add(merged_into)
        nxt = (
            await session.execute(
                select(Entity.id, Entity.merged_into).where(Entity.id == merged_into)
            )
        ).first()
        if nxt is None:
            return entity_id      # dangling pointer: the row we have is the best one
        entity_id, merged_into = nxt
    return entity_id


async def _resolve_entity(session, name: str) -> uuid.UUID | None:
    """The entity a name belongs to, following any fold to the canonical row.

    Without the follow, canonicalization decays the moment it is applied. Folding
    "BJP" into "Bharatiya Janata Party" repoints existing mentions but keeps the
    `bjp` row — it is referenced elsewhere and still holds a name real articles
    used — so the next article naming BJP resolves straight back to it and the
    split reopens. The corpus would drift apart again at ingest speed while the
    one-off measurement still said it was fixed.
    """
    slug = entity_slug(name)
    row = (
        await session.execute(
            select(Entity.id, Entity.merged_into).where(Entity.slug == slug)
        )
    ).first()
    if row is None:
        return None
    entity_id, merged_into = row
    seen: set[uuid.UUID] = set()
    for _ in range(_MAX_ENTITY_MERGE_HOPS):
        if merged_into is None:
            return entity_id
        if merged_into in seen:
            return entity_id  # cycle: stop on the last sound row rather than loop
        seen.add(merged_into)
        nxt = (
            await session.execute(
                select(Entity.id, Entity.merged_into).where(Entity.id == merged_into)
            )
        ).first()
        if nxt is None:
            return entity_id  # dangling pointer: the row we have is still real
        entity_id, merged_into = nxt
    return entity_id
