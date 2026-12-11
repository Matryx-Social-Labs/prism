"""Event routes: detail, on-demand lens brief, suggested questions, Ask (SSE).

The on-demand brief is where the read-time paywall gate will attach (freemium
PR2). The single-flight lock below is in-process only — PR2 replaces it with a
Redis lock so it holds across API replicas.
"""

import asyncio
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from agent.questions import suggested_questions
from agent.rag import answer_stream, ensure_session
from api.cache_headers import PrivateRoute
from api.deps import client_ip, get_current_user_optional
from api.queries.records import (
    corrections_for,
    event_claim_verdicts,
    event_clips,
    event_entities,
    event_exists,
    event_impacts,
    event_merged_into,
    event_perspectives,
    event_projection,
    event_row,
    event_source_rows,
    event_story_slug,
    event_x_posts,
    follow_ups,
    group_claims,
)
from api.schemas import (
    AskRequest,
    BriefResponse,
    CyberFacts,
    EntityOut,
    EventDetail,
    FinanceFacts,
    ImpactOut,
    PerspectiveOut,
    QuestionsResponse,
    SourceRef,
    SpeakerClaims,
)
from common import outlets, usage
from common.billing import PLUS, plan_for
from common.db import get_db
from common.images import hi_res, https_only, is_placeholder, placeholders
from common.lenses import LENSES, PAID_LENS_FIELDS
from common.locks import single_flight
from common.logging import get_logger
from common.outlets import record_indexable
from common.quota import (
    ANON_LENS_PER_SESSION,
    READER_LENS,
    USER_LENS_PER_DAY,
    anon_lens_open,
    anon_lens_release,
    ask_allowance,
    ask_burst_ok,
    ask_record_spend,
    has_unlocked,
    lens_reads_today,
    record_unlock,
    release_unlock,
)
from correlation.briefs import available_lenses, generate_briefs, persist_briefs

# dedupe_sources and speaker_key are shared with the worker's rendering sweep
# (enrichment/renderings.py), which judges the card from the same rows. It does
# not apply the quote checks yet: it asks about the unchecked card, in shadow.
from enrichment.claims import dedupe_sources, same_words

logger = get_logger(__name__)


async def _on_plus(db: AsyncSession, user_id: uuid.UUID | None) -> bool:
    """Plus opens every lens on every story (docs/BUSINESS-MODEL.md §3). The
    three lens gates below asked only for per-story unlocks and free samples,
    so a reader on an active yearly plan read "0 left" (2026-09-27)."""
    return user_id is not None and await plan_for(db, user_id) == PLUS
router = APIRouter()
# The reads a lens quota or the Ask cap meters: their own router, tagged `metered` (api/main.ROUTERS).
metered = APIRouter(route_class=PrivateRoute)  # never cached, errors included

# The model of each projection key a paid lens's facts live under (PAID_LENS_FIELDS).
FACTS_MODEL = {"cyber": CyberFacts, "finance": FinanceFacts}
assert set(FACTS_MODEL) == set(PAID_LENS_FIELDS.values()), "a paid lens's facts key has no model in FACTS_MODEL"


def _moved(request: Request, into) -> HTTPException:
    """A record folded into the one it duplicated (correlation/merge.py)
    answers with a permanent redirect to that record, path and query kept, so a
    shared link lands on the record that now holds its reports and its paid
    unlocks. `merged_into` never chains, so one hop."""
    path = request.url.path.replace(request.path_params["event_id"], str(into), 1)
    query = f"?{request.url.query}" if request.url.query else ""
    return HTTPException(status_code=308, detail="merged", headers={"Location": path + query})


async def follow_merge(event_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db)) -> None:
    """The same redirect ahead of a route's own reads — for the paid brief, whose
    gate would otherwise charge a stale tab a sample on the absorbed record."""
    into = await event_merged_into(db, event_id)
    if into is not None:
        raise _moved(request, into)


def quote_aliases(sources: list[dict], groups: list[SpeakerClaims]) -> dict[str, str]:
    """The quote links shared before 2026-09-27 — `<speaker>-<quote>` positions
    in the unchecked card — mapped to the row now holding their words.

    The checks remove and merge rows, so every old position after the first
    removal would otherwise name a different sentence. A position whose words
    were withdrawn maps to nothing, and its page sends the reader to the story;
    one that printed another speaker's words now shows them under that speaker.
    """
    rows = [c for g in groups for c in g.claims]
    exact = {c.quote_text: c.id for c in rows}
    out: dict[str, str] = {}
    for si, g in enumerate(group_claims(sources, checked=False)):
        for ci, c in enumerate(g.claims):
            hit = exact.get(c.quote_text) or next((r.id for r in rows if same_words(r.quote_text, c.quote_text)), None)
            if hit:
                out[f"{si}-{ci}"] = hit
    return out


@router.get("/api/v1/events/{event_id}", response_model=EventDetail)
async def get_event(event_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    # PUBLIC: the same bytes for every caller (T-033), so an edge may cache it. It takes
    # no session and no Request; tests/test_api_cache_headers.py fails if it ever does.
    event = await event_row(db, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="event not found")
    if event.get("merged_into"):
        # The route takes no query, so the merged record's address is the whole Location.
        raise HTTPException(status_code=308, detail="merged",
                            headers={"Location": f"/api/v1/events/{event['merged_into']}"})

    source_rows = await event_source_rows(db, event_id)
    sources = dedupe_sources(list(source_rows))

    perspectives = await event_perspectives(db, event_id)

    impacts = await event_impacts(db, event_id)

    entities = await event_entities(db, event_id)

    story = await event_story_slug(db, event_id)
    projection = event["projection"] or {}

    # THE PAYWALL'S REAL BOUNDARY. Gating /brief alone was bypassable: this
    # endpoint returns every cached lens brief as a plain field, so one request
    # here handed over exactly what /brief was refusing. Found by the outside
    # voice in review; the server-side gate has to live wherever the content
    # leaves the server, not only on the route that generates it.
    #
    # Only the free Reader lens leaves here, for everyone, Plus included: a paid
    # lens reaches its reader through /brief, gated there (T-033).
    all_briefs = projection.get("lens_briefs") or {}
    all_points = projection.get("lens_points") or {}
    allowed = {READER_LENS}
    briefs = {k: v for k, v in all_briefs.items() if k in allowed}
    points = {k: v for k, v in all_points.items() if k in allowed}
    # `projection` carries the same content, so it is filtered too rather than
    # left as an open side door.
    safe_projection = dict(projection)
    if "lens_briefs" in safe_projection:
        safe_projection["lens_briefs"] = briefs
    if "lens_points" in safe_projection:
        safe_projection["lens_points"] = points
    # A lens's cited lines are its brief again, line by line (correlation/cites.py).
    if "lens_cites" in safe_projection:
        safe_projection["lens_cites"] = {k: v for k, v in (projection.get("lens_cites") or {}).items() if k in allowed}
    # THE FACTS, NOT JUST THE PROSE. projection.cyber / projection.finance hold
    # CVSS, KEV status, tickers and the catalyst — what the desktop rail renders
    # when a lens is selected. The flip to a LOCKED lens is allowed (it is the
    # upgrade moment), so with these still in the payload the rail showed
    # "CATALYST · REGULATORY_ACTION" to a reader who had not paid. Same class as
    # the /questions leak. available_lenses below stays computed from the
    # UNFILTERED projection: which lenses exist is public, what they say is not.
    for lens_slug, key in PAID_LENS_FIELDS.items():
        if lens_slug not in allowed and key in safe_projection:
            safe_projection[key] = None

    claims = group_claims(sources, await event_claim_verdicts(db, event["id"]))
    reg = await outlets.registry(db)
    mon = await outlets.monitored(db)
    furniture = await placeholders(db)
    return EventDetail(
        id=str(event["id"]),
        indexable=record_indexable(projection.get("source_slugs") or [], reg),
        title=event["title"],
        headline_by=event["headline_by"],
        summary=event["summary"],
        sector=event["sector"],
        subsector=event["subsector"],
        subject_path=event.get("subject_path"),
        image_url=https_only(event["image_url"]),
        regions=event["regions"] or [],
        occurred_at=event["occurred_at"].isoformat() if event["occurred_at"] else None,
        first_published_at=event["first_published_at"].isoformat() if event.get("first_published_at") else None,
        last_updated_at=event["last_updated_at"].isoformat(),
        projection=safe_projection,
        lens_briefs=briefs,
        lens_points=points,
        available_lenses=available_lenses(projection, event["sector"]),
        coverage=projection.get("coverage"),
        entities=[
            EntityOut(name=e["name"], entity_type=e["entity_type"], role=e["role"], slug=e["slug"],
                      indexable=e["indexable"])
            for e in entities
        ],
        story_slug=story["slug"] if story else None,
        follow_ups=await follow_ups(db, event_id),
        monitored_outlets=mon.outlets,
        corrections=await corrections_for(db, event_id),
        monitored_checked_at=mon.checked_at,
        sources=[
            SourceRef(
                article_id=str(s["article_id"]),
                source_name=s["source_name"],
                source_slug=s["source_slug"],
                url=s["url"],
                title=s["title"],
                published_at=s["published_at"].isoformat() if s["published_at"] else None,
                funding=s["funding"],
                code=reg[s["source_slug"]].code if s["source_slug"] in reg else None,
                origin=reg[s["source_slug"]].origin if s["source_slug"] in reg else None,
                language=reg[s["source_slug"]].language if s["source_slug"] in reg else None,
                publisher=reg[s["source_slug"]].publisher if s["source_slug"] in reg else None,
                domain=reg[s["source_slug"]].domain if s["source_slug"] in reg else None,
                image_url=None if is_placeholder(s.get("image_phash"), s.get("image_url"), furniture) else hi_res(s.get("image_url")),
                image_phash=s.get("image_phash"),
            )
            for s in sources
        ],
        perspectives=[
            PerspectiveOut(
                label=p["label"],
                origin_country=p["origin_country"],
                summary=p["summary"],
                article_ids=[str(a) for a in (p["member_articles"] or [])],
            )
            for p in perspectives
        ],
        claims=claims,
        quote_aliases=quote_aliases(sources, claims),
        clips=await event_clips(db, event["id"]),
        x_posts=await event_x_posts(db, event["id"]),
        impacts=[
            ImpactOut(
                id=str(i["id"]),
                entity_name=i["entity_name"],
                effect=i["effect"],
                direction=i["direction"],
                horizon=i["horizon"],
                confidence=i["confidence"],
                parent_impact_id=str(i["parent_impact_id"]) if i["parent_impact_id"] else None,
            )
            for i in impacts
        ],
    )


async def _brief_of(db: AsyncSession, event_id: uuid.UUID, lens: str) -> BriefResponse:
    """What the event holds for this lens now: the written brief if any, and the
    lens's facts. 404 when there is no such event."""
    row = await event_projection(db, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="event not found")
    projection = row["projection"] or {}
    facts_key = PAID_LENS_FIELDS.get(lens)
    facts = (projection.get(facts_key) or None) if facts_key else None
    return BriefResponse(
        lens=lens,
        brief=(projection.get("lens_briefs") or {}).get(lens) or None,
        points=(projection.get("lens_points") or {}).get(lens) or [],
        cached=True,
        # The lens says which facts these are; never matched on their keys.
        facts=FACTS_MODEL[facts_key].model_validate(facts) if facts else None,
    )


def _lens_limit(lens: str, used: int, limit: int, *, anonymous: bool) -> HTTPException:
    # The reader is told what would open it: an account, or Plus (as Ask's 429).
    return HTTPException(
        status_code=402,
        detail={"error": "lens limit reached", "lens": lens, "used": used, "limit": limit, "remaining": 0,
                "signin_helps": anonymous, "plus_helps": True},
    )


async def _open_lens(
    db: AsyncSession, user_id: uuid.UUID | None, anon: str | None, ip: str | None,
    event_id: uuid.UUID, lens: str,
) -> None:
    """THE GATE for a professional lens. Plus reads every lens. Anyone else
    spends one read the first time they open this lens on this story, and it
    stays open for them there; past the meter, 402 (common/quota.py)."""
    if user_id is None:
        if anon is None:  # a caller that keeps no session (an old page, a script)
            raise HTTPException(status_code=401, detail="sign in to open this lens")
        allowed, used = await anon_lens_open(anon, ip, event_id, lens)
        if not allowed:
            # The lens wall, counted as Ask's is (ask_limit): the demand signal
            # the admin reads, in a transaction the 402 does not roll back.
            await usage.bump_detached("lens_limit", "anonymous")
            raise _lens_limit(lens, used, ANON_LENS_PER_SESSION, anonymous=True)
        return
    # The claim is the read; a claim that already existed (this story, an
    # earlier visit or another tab) spends nothing.
    if await _on_plus(db, user_id) or not await record_unlock(db, user_id, event_id, lens):
        return
    used = await lens_reads_today(db, user_id)
    if used > USER_LENS_PER_DAY:
        await release_unlock(db, user_id, event_id, lens)
        await usage.bump_detached("lens_limit", "free")
        raise _lens_limit(lens, used - 1, USER_LENS_PER_DAY, anonymous=False)


# The on-demand brief's own deadline: a reader is waiting, and one is written
# in ~5 s. The single-flight lock outlives it and a waiter outwaits it, so a
# re-tap waits for the one generation rather than starting a second: the lock
# was 30 s and the wait 25 s against a 25 s generation, so it paid twice.
BRIEF_DEADLINE_S = 45.0
BRIEF_LOCK_TTL_S = int(BRIEF_DEADLINE_S) + 15
BRIEF_WAIT_S = BRIEF_DEADLINE_S + 5


# On-demand lens briefs: any lens on any story — this is what lets a cyber
# professional pull the cyber read of a war, or a trader the market read of a
# breach. Generated once, cached on the event projection. A Redis single-flight
# per (event, lens) holds across API replicas so a burst of viewers costs
# exactly one LLM call.
@metered.get("/api/v1/events/{event_id}/brief", response_model=BriefResponse, dependencies=[Depends(follow_merge)])
async def get_brief(
    event_id: uuid.UUID,
    lens: str,
    request: Request,
    # False: answer from what is written (and the facts) at once, never wait on
    # the model; the page asks again with True only when that was nothing.
    generate: bool = True,
    # An anonymous reader's browser session: a random id the page keeps.
    anon_session: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
):
    # Served lenses only, before any gate or model call: an upcoming lens
    # (common/lenses.py) has no fields and no prompt, so each request was an LLM
    # call that wrote nothing and cached nothing.
    if lens not in LENSES or LENSES[lens].upcoming:
        raise HTTPException(status_code=422, detail=f"lens '{lens}' is not served")

    current = await _brief_of(db, event_id, lens)
    # THE GATE SITS ABOVE EVERY RETURN, and that placement is the whole thing:
    # a check placed below the cached answer would only ever run for the FIRST
    # viewer of each (event, lens) — every later reader would be served free.
    ip = client_ip(request)
    anon = str(anon_session) if anon_session else None
    if lens != READER_LENS:
        await _open_lens(db, user_id, anon, ip, event_id, lens)
    if current.brief or not generate:
        return current.model_copy(update={"pending": not current.brief})

    async with single_flight(f"brief:{event_id}:{lens}", ttl=BRIEF_LOCK_TTL_S, wait_timeout=BRIEF_WAIT_S):
        # Past the single-flight barrier, re-read: the leader may have just
        # filled the cache while we waited. If it's still empty, generate — that
        # covers the leader and the fallback case where the leader stalled/died.
        current = await _brief_of(db, event_id, lens)
        if current.brief:
            return current
        try:
            async with asyncio.timeout(BRIEF_DEADLINE_S):
                briefs = await generate_briefs(event_id, [lens])
            await persist_briefs(event_id, briefs)
            read = briefs.get(lens) or {}
        except Exception:
            # The brief is an on-demand LLM synthesis. If the model is unavailable
            # (quota exhausted, timeout), return an empty brief so the story page
            # shows "the <lens> read isn't available yet" — never a 500.
            logger.warning("brief_unavailable", event_id=str(event_id), lens=lens, exc_info=True)
            read = {}
        if not read.get("text") and lens != READER_LENS:
            # NOBODY PAYS FOR AN EMPTY PANEL, whether the model failed or wrote
            # nothing (it used to be only the first). Giving back is idempotent,
            # so it does not matter which request made the claim.
            if user_id is not None:
                await release_unlock(db, user_id, event_id, lens)
            elif anon:
                await anon_lens_release(anon, ip, event_id, lens)
        return current.model_copy(
            update={"brief": read.get("text") or None, "points": read.get("points") or [], "cached": False}
        )


@metered.get("/api/v1/events/{event_id}/questions", response_model=QuestionsResponse)
async def get_questions(
    event_id: uuid.UUID,
    lens: str | None = None,
    db: AsyncSession = Depends(get_db),
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
):
    row = await event_projection(db, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="event not found")
    # Anonymous is the common case and needs no query at all: without a user
    # there is nothing to have unlocked.
    unlocked = (
        user_id is not None
        and lens is not None
        and (await _on_plus(db, user_id) or await has_unlocked(db, user_id, event_id, lens))
    )
    return QuestionsResponse(
        questions=suggested_questions(row["projection"], lens, unlocked=unlocked)
    )


@metered.post(
    "/api/v1/events/{event_id}/ask",
    response_class=StreamingResponse,  # Server-Sent Events, not JSON: the schema says so
    responses={200: {"content": {"text/event-stream": {}}}},
)
async def ask(
    event_id: uuid.UUID,
    body: AskRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
):
    exists = await event_exists(db, event_id)
    if exists is None:
        raise HTTPException(status_code=404, detail="event not found")
    question = body.question.strip()
    if not question or len(question) > 2000:
        raise HTTPException(status_code=422, detail="question must be 1-2000 characters")

    session_id = await ensure_session(
        event_id,
        uuid.UUID(body.session_id) if body.session_id else None,
        user_ref=str(user_id) if user_id else None,
    )

    # THE SPEND GATE, and it runs before any retrieval or generation. Ask is the
    # only endpoint whose cost scales with users rather than corpus size, and it
    # was unlimited and unauthenticated. Checked AFTER ensure_session so an
    # anonymous session that has just been adopted counts against the account
    # rather than restarting its allowance.
    plan = await plan_for(db, user_id)
    allowed, used, cap = await ask_allowance(
        db, str(user_id) if user_id else None, session_id, plan
    )
    if not allowed:
        # Someone who wanted another answer and could not have one: the demand
        # signal for Plus (admin dashboard). Counted apart from this request,
        # whose transaction the 429 rolls back.
        await usage.bump_detached("ask_limit", plan if user_id else "anonymous")
        raise HTTPException(
            status_code=429,
            detail={
                "error": "question limit reached",
                "used": used,
                "limit": cap,
                # Anonymous readers are told the way forward is signing in, not
                # that they are blocked: the cap exists to convert, not to wall.
                "signin_helps": user_id is None,
                # A free account at its cap is told what Plus gives (BUSINESS-MODEL.md §3).
                "plus_helps": user_id is not None and plan != "plus",
            },
        )
    # The Redis-side brakes: a burst from one identity, an anonymous flood from
    # one address, and the day's spend ceiling. Plan caps above still hold if
    # Redis is away.
    ip = client_ip(request)
    reason = await ask_burst_ok(str(user_id) if user_id else str(session_id), ip, anonymous=user_id is None)
    if reason == "burst":
        raise HTTPException(status_code=429, detail={"error": "too many questions this minute", "retry_after_s": 60})
    if reason == "ip":
        await usage.bump_detached("ask_limit", "anonymous")
        raise HTTPException(status_code=429, detail={"error": "question limit reached", "signin_helps": True})
    if reason == "ceiling" and plan != "plus":
        raise HTTPException(status_code=503, detail={"error": "Ask is resting for today for free readers; it is back at midnight UTC", "plus_helps": user_id is not None})
    await ask_record_spend(plan)

    async def sse():
        yield f"event: session\ndata: {json.dumps({'session_id': str(session_id)})}\n\n"
        async for chunk in answer_stream(event_id=event_id, session_id=session_id, question=question, plan=plan):
            yield f"event: {chunk['type']}\ndata: {json.dumps(chunk)}\n\n"

    return StreamingResponse(
        sse(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
