"""Event routes: detail, on-demand lens brief, suggested questions, Ask (SSE).

The on-demand brief is where the read-time paywall gate will attach (freemium
PR2). The single-flight lock below is in-process only — PR2 replaces it with a
Redis lock so it holds across API replicas.
"""

import asyncio
import hashlib
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from agent.questions import suggested_questions
from agent.rag import answer_stream, ensure_session
from api.deps import client_ip, get_current_user_optional
from api.routes.corrections import corrections_for
from api.routes.entity import indexable_sql
from api.schemas import (
    AskRequest,
    BriefResponse,
    ClaimOut,
    ClipOut,
    ClipShow,
    CyberFacts,
    EntityOut,
    EventDetail,
    FinanceFacts,
    FollowUpRef,
    FollowUps,
    ImpactOut,
    PerspectiveOut,
    QuestionsResponse,
    QuoteSource,
    SourceRef,
    SpeakerClaims,
    XPostOut,
)
from common import outlets, usage
from common.billing import PLUS, plan_for
from common.config import get_settings
from common.db import get_db
from common.images import hi_res, is_placeholder, placeholders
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
    unlocked_lenses,
)
from correlation.briefs import available_lenses, generate_briefs, persist_briefs

# dedupe_sources and speaker_key are shared with the worker's rendering sweep
# (enrichment/renderings.py), which judges the card from the same rows. It does
# not apply the quote checks yet: it asks about the unchecked card, in shadow.
from enrichment.claims import (
    Said,
    check_quote,
    collapse_repeats,
    dedupe_sources,
    flat_ws,
    fold_speakers,
    one_speaker_per_quote,
    same_words,
)
from enrichment.claims import speaker_key as _speaker_key
from enrichment.renderings import apply as apply_renderings
from enrichment.renderings import claim_key

logger = get_logger(__name__)


async def _on_plus(db: AsyncSession, user_id: uuid.UUID | None) -> bool:
    """Plus opens every lens on every story (docs/BUSINESS-MODEL.md §3). The
    three lens gates below asked only for per-story unlocks and free samples,
    so a reader on an active yearly plan read "0 left" (2026-09-27)."""
    return user_id is not None and await plan_for(db, user_id) == PLUS
router = APIRouter()
# The reads a lens quota or the Ask cap meters: their own router, tagged `metered` (api/main.ROUTERS).
metered = APIRouter()

# The model of each projection key a paid lens's facts live under (PAID_LENS_FIELDS).
FACTS_MODEL = {"cyber": CyberFacts, "finance": FinanceFacts}
assert set(FACTS_MODEL) == set(PAID_LENS_FIELDS.values()), "a paid lens's facts key has no model in FACTS_MODEL"

CONTEXT_CHARS = 220


def quote_context(clean_text: str | None, quote: str, start: int | None, end: int | None) -> tuple[str, str]:
    """The article's own words either side of a verified quote, cut at word
    boundaries. Empty unless the span still points at the quote: the text is
    re-checked here, so a stale offset shows nothing rather than the wrong
    sentence."""
    clean_text = flat_ws(clean_text)  # the span was measured on the flattened text
    if not clean_text or start is None or end is None or clean_text[start:end] != quote:
        return "", ""
    before = clean_text[max(0, start - CONTEXT_CHARS):start]
    after = clean_text[end:end + CONTEXT_CHARS]
    if start - CONTEXT_CHARS > 0 and " " in before:
        before = before.split(" ", 1)[1]
    if end + CONTEXT_CHARS < len(clean_text) and " " in after:
        after = after.rsplit(" ", 1)[0]
    return before.strip(), after.strip()


async def event_claim_verdicts(db: AsyncSession, event_id: uuid.UUID) -> dict[str, dict]:
    """Speaker key -> the card's verdicts (enrichment/renderings.py). Empty unless
    PRISM_QUOTE_VERDICTS on this service: the worker judges in shadow while the
    API serves nothing, until tools/gold_renderings says the verdicts are good."""
    if not get_settings().prism_quote_verdicts:
        return {}
    rows = (
        await db.execute(
            text("SELECT speaker_key, verdicts FROM claim_verdicts WHERE event_id = :e"),
            {"e": str(event_id)},
        )
    ).all()
    return {r.speaker_key: r.verdicts for r in rows if isinstance(r.verdicts, dict)}


async def event_x_posts(db: AsyncSession, event_id: uuid.UUID) -> list[XPostOut]:
    """The official accounts' posts on this story, best first. Off (empty)
    unless PRISM_X_ENABLED on this service: the worker can run in shadow while
    the API serves nothing, until tools/gold_xposts says the matches are good."""
    if not get_settings().prism_x_enabled:
        return []
    rows = (
        await db.execute(
            text(
                """
                SELECT p.post_id, p.text, p.created_at, ep.method, ep.score,
                       a.handle, a.name, a.tier, a.profile_image_url
                FROM event_x_posts ep
                JOIN x_posts p ON p.post_id = ep.post_id
                JOIN x_accounts a ON a.handle = p.handle
                WHERE ep.event_id = :id AND a.enabled AND p.deleted_at IS NULL
                ORDER BY ep.rank, ep.score DESC
                """
            ),
            {"id": event_id},
        )
    ).mappings().all()
    return [
        XPostOut(
            post_id=r["post_id"], handle=r["handle"], name=r["name"], tier=r["tier"],
            profile_image_url=r["profile_image_url"],
            url=f"https://x.com/{r['handle']}/status/{r['post_id']}",
            text=r["text"], created_at=r["created_at"].isoformat(),
            method=r["method"], score=float(r["score"]),
        )
        for r in rows
    ]


def clip_words(stored, start_s, end_s) -> list[tuple[str, float, float]]:
    """The stored [word, start_s, end_s] inside the clip, each exactly
    (str, float, float) as ClipOut types it; a word that is not is skipped."""
    out = []
    for w in stored or []:
        if not (isinstance(w, list) and len(w) == 3 and isinstance(w[0], str)):
            continue
        try:
            start, end = float(w[1]), float(w[2])
        except (TypeError, ValueError):
            continue
        if start_s <= start <= end_s:
            out.append((w[0], start, end))
    return out


async def event_clips(db: AsyncSession, event_id: uuid.UUID) -> list[ClipOut]:
    """The podcast clips on this story, best first. Off (empty) unless the
    pipeline is enabled on this service — the gate that says the matches are
    good enough to show (tools/gold_clips) is a founder decision, not a query."""
    if not get_settings().prism_podcasts_enabled:
        return []
    rows = (
        await db.execute(
            text(
                """
                SELECT ec.start_s, ec.end_s, ec.score, w.text, w.words,
                       e.title AS episode_title, e.episode_url, e.audio_url, e.audio_duration_s, e.published_at,
                       s.slug, s.name, s.publisher, s.art_url, s.site_url
                FROM event_clips ec
                JOIN podcast_windows w ON w.id = ec.window_id
                JOIN podcast_episodes e ON e.id = w.episode_id
                JOIN podcast_shows s ON s.slug = e.show_slug
                WHERE ec.event_id = :id AND s.enabled
                ORDER BY ec.rank, ec.score DESC
                """
            ),
            {"id": event_id},
        )
    ).mappings().all()
    out: list[ClipOut] = []
    for r in rows:
        # A merged clip spans several windows; the row carries the best window's
        # words, trimmed to the clip — enough for read-along on what plays first.
        words = clip_words(r["words"], r["start_s"], r["end_s"])
        out.append(
            ClipOut(
                show=ClipShow(slug=r["slug"], name=r["name"], publisher=r["publisher"], art_url=r["art_url"], site_url=r["site_url"]),
                episode_title=r["episode_title"],
                episode_url=r["episode_url"],
                audio_url=r["audio_url"],
                audio_duration_s=r["audio_duration_s"],
                published_at=r["published_at"].isoformat(),
                start_s=float(r["start_s"]),
                end_s=float(r["end_s"]),
                text=r["text"],
                words=words,
                score=float(r["score"]),
            )
        )
    return out


ENGLISH = "en"


def interleave_languages(claims: list[ClaimOut]) -> tuple[list[ClaimOut], list[str]]:
    """One quote per language before any language's second. Returns the order
    the languages were taken in.

    The card shows two quotes and the rest on request
    (`web/src/components/Said.tsx`), and this list used to be ordered by recency
    alone. So a later report in another language pushed the earlier one clean out
    of the fold: a reader saw a Kannada rendering of words spoken in English with
    the English rendering hidden behind a button, and nothing on the card said a
    language was missing. Round-robin instead — whatever the fold is, it covers
    as many languages as it has room for.

    English leads for a reader who has expressed no preference (PRODUCT.md
    "English-first display"); the client re-orders for a reader who has. Ties
    break on quote count, then first appearance, so the payload is byte-identical
    for every reader and the route stays cacheable.
    """
    buckets: dict[str, list[ClaimOut]] = {}
    # Position of each language's FIRST quote, kept as we bucket rather than
    # looked up afterwards: ClaimOut is a Pydantic model, so `list.index` would
    # compare by field values and hand back the wrong position for a speaker
    # quoted identically by two outlets.
    seen_at: dict[str, int] = {}
    for i, c in enumerate(claims):
        lang = c.lang or ""
        buckets.setdefault(lang, []).append(c)
        seen_at.setdefault(lang, i)
    order = sorted(buckets, key=lambda lang: (lang != ENGLISH, -len(buckets[lang]), seen_at[lang]))
    out: list[ClaimOut] = []
    for i in range(max((len(b) for b in buckets.values()), default=0)):
        out += [buckets[lang][i] for lang in order if i < len(buckets[lang])]
    return out, [lang for lang in order if lang]


def _with_verdicts(claims: list[ClaimOut], card: dict) -> list[ClaimOut]:
    """Mark which quotes are one statement printed twice and which are an
    outlet's translation. A quote the verdicts do not mention is returned
    unchanged — an unjudged card is exactly today's card."""
    keys = [claim_key(c.article_id, c.quote_text) for c in claims]
    utterance, translated = apply_renderings(keys, [card])
    return [
        c.model_copy(update={"utterance": utterance.get(key), "translated": key in translated})
        for c, key in zip(claims, keys, strict=True)
    ]


def quote_id(quote: str) -> str:
    """A quote's address: its words, never its position on the card."""
    return hashlib.md5(quote.encode()).hexdigest()[:12]


def _offset(v: object) -> int | None:
    return v if isinstance(v, int) and not isinstance(v, bool) else None


def _said(sources: list[dict], checked: bool) -> list[Said]:
    """Every quote on the event's articles, in article order. `checked` keeps
    only direct speech (enrichment/claims.check_quote), its span re-verified —
    or, in an Indian-language article, speech the article reports.

    Defensive on shape by design: this runs on the most-viewed route, and a row
    written by an older extractor could hold a dict or a string where a list is
    expected. Skipping it costs one article's quotes; raising costs the page.
    """
    out: list[Said] = []
    for src in sources:
        claims = src["claims"]
        if not isinstance(claims, list):
            continue
        for c in claims:
            if not isinstance(c, dict):
                continue
            # Leaf types too, not just the containers: a non-string speaker
            # would raise on .strip(), a non-int offset would fail ClaimOut
            # validation, and either is an unhandled 500 on this route.
            speaker = c.get("speaker")
            quote = c.get("quote_text")
            if not isinstance(speaker, str) or not isinstance(quote, str):
                continue
            speaker, quote = speaker.strip(), quote.strip()
            if not speaker or not quote:
                continue  # verified at write time; belt and braces
            start, end = _offset(c.get("quote_start")), _offset(c.get("quote_end"))
            speech = "direct"
            if checked:
                # Stored before the direct-speech rule, so checked here too:
                # every claim already on the record is served under it.
                why, quote, start, speech = check_quote(src.get("clean_text") or "", quote, speaker, start, src.get("lang"))
                if why:
                    continue
                end = start + len(quote)
            role = c.get("speaker_role")
            role = role.strip() if isinstance(role, str) and role.strip() else None
            out.append(Said(speaker, quote, start, end, src, role, speech=speech))
    return out


def _claim_out(s: Said) -> ClaimOut:
    src, pub = s.src, s.src["published_at"]
    before, after = quote_context(src.get("clean_text"), s.quote, s.start, s.end)
    return ClaimOut(
        id=quote_id(s.quote),
        quote_text=s.quote,
        quote_start=s.start,
        quote_end=s.end,
        context_before=before,
        context_after=after,
        article_id=str(src["article_id"]),
        source_name=src["source_name"],
        url=src["url"],
        published_at=pub.isoformat() if pub else None,
        lang=src.get("lang"),
        speech=s.speech,
        also_in=[
            QuoteSource(
                id=quote_id(a.quote), article_id=str(a.src["article_id"]), source_name=a.src["source_name"],
                url=a.src["url"], published_at=a.src["published_at"].isoformat() if a.src["published_at"] else None,
            )
            for a in s.also
        ],
    )


def group_claims(sources: list[dict], verdicts: dict[str, dict] | None = None, *, checked: bool = True) -> list[SpeakerClaims]:
    """Speaker-grouped, most-quoted first; newest article first, article order within it.

    `sources` is the event's article rows, already newest-first, each carrying
    the enrichment's `claims` JSONB (NULL for an un-enriched article) and the
    article text. Shown under the first surface form seen for a speaker key.

    `checked` applies the founder's rule (2026-09-27): direct speech only, one
    speaker per quote, one row per thing said (enrichment/claims.py). Unchecked
    is the card as served before it, kept only to resolve the share links that
    addressed it by position (quote_aliases).
    """
    said = _said(sources, checked)
    if checked:
        said = collapse_repeats(one_speaker_per_quote(fold_speakers(said)))
    by: dict[str, list[tuple[tuple, ClaimOut]]] = {}
    label: dict[str, str] = {}
    first_seen: dict[str, int] = {}
    roles: dict[str, dict[str, int]] = {}
    for s in said:
        key = _speaker_key(s.speaker)
        if key not in by:
            by[key] = []
            label[key] = s.speaker
            first_seen[key] = len(first_seen)
        for role in (m.role for m in (s, *s.also) if m.role):
            r = roles.setdefault(key, {})
            r[role] = r.get(role, 0) + 1
        # newest article first, then the order the article said them
        pub = s.src["published_at"]
        by[key].append(((-(pub.timestamp() if pub else 0.0), s.start or 0), _claim_out(s)))
    out: list[SpeakerClaims] = []
    for k in sorted(by, key=lambda k: (-len(by[k]), first_seen[k])):
        ordered, languages = interleave_languages(
            [cl for _, cl in sorted(by[k], key=lambda x: x[0])]
        )
        if verdicts and k in verdicts:
            ordered = _with_verdicts(ordered, verdicts[k])
        out.append(
            SpeakerClaims(
                speaker=label[k],
                role=max(roles[k], key=roles[k].get) if k in roles else None,
                claims=ordered,
                languages=languages,
            )
        )
    return out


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
    into = (
        await db.execute(text("SELECT merged_into FROM events WHERE id = :eid"), {"eid": str(event_id)})
    ).scalar_one_or_none()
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


# Per side, the most a record page lists: a story runs longer, and its page is
# /trending/{slug}.
FOLLOW_UPS_MAX = 5


async def follow_ups(db: AsyncSession, event_id: uuid.UUID) -> FollowUps:
    rows = (
        await db.execute(
            text(
                """
                SELECT side, e.id, e.title, e.first_seen_at,
                       COALESCE(e.first_published_at, e.first_seen_at) AS first_published_at,
                       (e.projection->>'source_count')::int AS source_count
                FROM (
                    SELECT 'earlier' AS side, from_event_id AS other FROM event_links
                    WHERE to_event_id = :eid AND relation = 'leads_to' AND method = 'verified'
                    UNION ALL
                    SELECT 'later', to_event_id FROM event_links
                    WHERE from_event_id = :eid AND relation = 'leads_to' AND method = 'verified'
                ) l
                JOIN events e ON e.id = l.other AND e.merged_into IS NULL
                -- When each was first reported. first_seen_at is when Prism
                -- processed it, and after a backlog that is the queue's order.
                ORDER BY COALESCE(e.first_published_at, e.first_seen_at), e.id
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()
    side: dict[str, list[FollowUpRef]] = {"earlier": [], "later": []}
    for r in rows:
        side[r["side"]].append(FollowUpRef(id=str(r["id"]), title=r["title"], first_seen_at=r["first_seen_at"].isoformat(),
                                           first_published_at=r["first_published_at"].isoformat(),
                                           source_count=r["source_count"]))
    # The nearest earlier ones and the latest later ones — a founding record
    # collects many follow-ups, and the newest is what a reader came for.
    return FollowUps(**{k: v[-FOLLOW_UPS_MAX:] for k, v in side.items()})

@router.get("/api/v1/events/{event_id}", response_model=EventDetail)
async def get_event(
    event_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user_id: uuid.UUID | None = Depends(get_current_user_optional),
):
    event = (
        await db.execute(
            text(
                """
                SELECT id, title, headline_by, summary, sector, subsector, subject_path, image_url, regions,
                       occurred_at, last_updated_at, projection, merged_into,
                       COALESCE(first_published_at, first_seen_at) AS first_published_at
                FROM events WHERE id = :eid
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().first()
    if event is None:
        raise HTTPException(status_code=404, detail="event not found")
    if event.get("merged_into"):
        raise _moved(request, event["merged_into"])

    source_rows = (
        await db.execute(
            text(
                """
                SELECT a.id AS article_id, s.name AS source_name, s.slug AS source_slug,
                       s.reliability ->> 'funding' AS funding,
                       ri.url, ri.url_canonical, ri.title, ri.published_at, ri.image_url, ri.image_phash,
                       ri.language AS lang,
                       e.shared_fields -> 'claims' AS claims,
                       CASE WHEN jsonb_typeof(e.shared_fields -> 'claims') = 'array'
                             AND jsonb_array_length(e.shared_fields -> 'claims') > 0
                            THEN a.clean_text END AS clean_text
                FROM event_memberships em
                JOIN articles a ON a.id = em.article_id
                JOIN raw_items ri ON ri.id = a.raw_item_id
                JOIN sources s ON s.id = ri.source_id
                LEFT JOIN enrichments e ON e.article_id = a.id
                WHERE em.event_id = :eid
                ORDER BY ri.published_at DESC NULLS LAST, a.id
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()
    sources = dedupe_sources(list(source_rows))

    perspectives = (
        await db.execute(
            text(
                """
                SELECT label, origin_country, summary, member_articles
                FROM perspectives WHERE event_id = :eid ORDER BY created_at
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()

    impacts = (
        await db.execute(
            text(
                """
                SELECT i.id, i.effect, i.direction, i.horizon, i.confidence,
                       i.parent_impact_id,
                       COALESCE(en.name, i.provenance ->> 'entity_name') AS entity_name
                FROM impacts i
                LEFT JOIN entities en ON en.id = i.entity_id
                WHERE i.event_id = :eid
                ORDER BY i.created_at
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()

    entities = (
        await db.execute(
            text(
                f"""
                SELECT en.name, en.entity_type, en.slug, ee.role, {indexable_sql("en.id")} AS indexable
                FROM event_entities ee
                JOIN entities en ON en.id = ee.entity_id
                WHERE ee.event_id = :eid
                ORDER BY (ee.role = 'affected') DESC, en.name
                LIMIT 12
                """
            ),
            {"eid": str(event_id)},
        )
    ).mappings().all()

    # No story_timeline() call here: the arc belongs to /trending/{slug}, which
    # builds it from the story's frozen member set. Serving it from here as well
    # meant two member sets for one story. Dropping it also takes a Redis lookup
    # and a timeline assembly off the most-viewed route.
    #
    # The story page still needs to FIND that owner, so this is the one thing it
    # gets: the canonical (unmerged) story whose frozen member set holds this
    # event. Newest first, because a story that was split leaves an older,
    # still-unmerged row behind whose members overlap.
    # ponytail: JSONB containment over the whole stories table — a few thousand
    # rows today. Add a GIN index on member_event_ids if this shows up in p95.
    # A judge-built story first (correlation/stories.py; a primary-key lookup), and
    # only when it holds two or more records: a story of one is the record itself,
    # and its page would print an empty "verified" section. A record placed in a
    # judge-built story never falls back to an older grouping. Unplaced (stories
    # in shadow): the anchorless story that holds it, grouped before the judge.
    story = (
        await db.execute(
            text(
                """
                WITH v3 AS (
                    SELECT st.slug, jsonb_array_length(st.member_event_ids) AS n
                    FROM story_events se JOIN stories st ON st.id = se.story_id
                    WHERE se.event_id = :eid AND st.status <> 'shadow'
                )
                SELECT CASE WHEN EXISTS (SELECT 1 FROM v3) THEN (SELECT slug FROM v3 WHERE n >= 2)
                            ELSE (SELECT slug FROM stories
                                  WHERE merged_into IS NULL AND anchor_event_id IS NULL
                                    AND member_event_ids @> CAST(:member AS jsonb)
                                  ORDER BY last_updated_at DESC
                                  LIMIT 1) END AS slug
                """
            ),
            {"eid": str(event_id), "member": json.dumps([str(event_id)])},
        )
    ).mappings().first()
    projection = event["projection"] or {}

    # THE PAYWALL'S REAL BOUNDARY. Gating /brief alone was bypassable: this
    # endpoint returns every cached lens brief as a plain field, so one request
    # here handed over exactly what /brief was refusing. Found by the outside
    # voice in review; the server-side gate has to live wherever the content
    # leaves the server, not only on the route that generates it.
    #
    # Reader lens is always included. Anything else is included for Plus, or
    # for a reader who has unlocked it on this story.
    all_briefs = projection.get("lens_briefs") or {}
    all_points = projection.get("lens_points") or {}
    allowed = {READER_LENS}
    if await _on_plus(db, user_id):
        allowed |= set(LENSES)
    elif user_id is not None:
        allowed |= await unlocked_lenses(db, user_id, event_id)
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
        image_url=event["image_url"],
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
    row = (
        await db.execute(
            text("SELECT projection FROM events WHERE id = :eid"), {"eid": str(event_id)}
        )
    ).mappings().first()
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
    row = (
        await db.execute(
            text("SELECT projection FROM events WHERE id = :eid"), {"eid": str(event_id)}
        )
    ).mappings().first()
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
    exists = (
        await db.execute(text("SELECT 1 FROM events WHERE id = :eid"), {"eid": str(event_id)})
    ).scalar_one_or_none()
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
