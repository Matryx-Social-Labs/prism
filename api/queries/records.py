"""The records' SQL: what the record page (api/routes/events.py), the feed, the subject pages
and the corrections log read, and the quote card built from it. Moved out of the route
modules (T-031)."""

import hashlib
import json
import uuid

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.schemas import (
    ClaimOut,
    ClipOut,
    ClipShow,
    CorrectionOut,
    FeedItem,
    FollowUpRef,
    FollowUps,
    QuoteSource,
    SpeakerClaims,
    XPostOut,
)
from api.serialization import outlet_refs
from common import outlets
from common.config import get_settings
from common.images import placeholders, report_photo_join
from common.outlets import RAW_RECORD_FEEDS
from common.taxonomy import TAXONOMY
from enrichment.claims import (
    Said,
    check_quote,
    collapse_repeats,
    flat_ws,
    fold_speakers,
    one_speaker_per_quote,
)
from enrichment.claims import speaker_key as _speaker_key
from enrichment.renderings import apply as apply_renderings
from enrichment.renderings import claim_key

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


async def event_row(db: AsyncSession, event_id: uuid.UUID):
    return (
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


async def event_source_rows(db: AsyncSession, event_id: uuid.UUID):
    return (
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


async def event_perspectives(db: AsyncSession, event_id: uuid.UUID):
    return (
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


async def event_impacts(db: AsyncSession, event_id: uuid.UUID):
    return (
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


async def event_entities(db: AsyncSession, event_id: uuid.UUID):
    from api.queries.entities import indexable_sql  # entities imports LISTED from here

    return (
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


async def event_story_slug(db: AsyncSession, event_id: uuid.UUID):
    # Here, not at the top: stories imports entities, which imports LISTED from here.
    from api.queries.stories import story_members_sql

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
    return (
        await db.execute(
            text(
                f"""
                WITH v3 AS (
                    SELECT st.slug, (SELECT count(*) FROM (SELECT FROM {story_members_sql("a.id = st.id")} m LIMIT 2) two) AS n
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


async def event_projection(db: AsyncSession, event_id: uuid.UUID):
    return (
        await db.execute(
            text("SELECT projection FROM events WHERE id = :eid"), {"eid": str(event_id)}
        )
    ).mappings().first()


async def event_exists(db: AsyncSession, event_id: uuid.UUID):
    return (
        await db.execute(text("SELECT 1 FROM events WHERE id = :eid"), {"eid": str(event_id)})
    ).scalar_one_or_none()


async def event_merged_into(db: AsyncSession, event_id: uuid.UUID):
    return (
        await db.execute(text("SELECT merged_into FROM events WHERE id = :eid"), {"eid": str(event_id)})
    ).scalar_one_or_none()


_CORRECTIONS = text(
    "SELECT created_at, reason, note FROM event_corrections WHERE event_id = :e ORDER BY created_at DESC"
)


async def corrections_for(db: AsyncSession, event_id: uuid.UUID) -> list[CorrectionOut]:
    rows = (await db.execute(_CORRECTIONS, {"e": str(event_id)})).mappings().all()
    return [CorrectionOut(created_at=r["created_at"].isoformat(), reason=r["reason"], note=r["note"]) for r in rows]


# Feeds that published raw database records rather than journalism (their
# collectors are gone; see common/outlets.RAW_RECORD_FEEDS). An event sourced
# WHOLLY from these is a record and is never served, to any lens; one that also
# carries a newsroom slug is real coverage. Declared once — the SQL and the JSON
# form have to agree, and when they drifted the window quotaed one set of rows
# while the filter dropped another.
CVE_ONLY_SOURCES = RAW_RECORD_FEEDS
CVE_ONLY_JSON = json.dumps(sorted(CVE_ONLY_SOURCES))

# The served rule, once, on event_listing `l` (a record merged away has no row):
# LISTED is from one outlet or more; SERVED is LISTED and not wholly a raw-record
# feed (needs :cve_only). Read from the listing, never events.projection: 228k
# records, projection 336 MB out of line, cold reads past the 30 s timeout (T-096-b).
LISTED = "COALESCE(jsonb_array_length(l.source_slugs), 0) > 0"
_CVE_ONLY = "l.source_slugs <@ CAST(:cve_only AS jsonb)"
SERVED = f"{LISTED} AND NOT ({_CVE_ONLY})"

# The candidate window, per sector (see get_feed). Constants, never input.
_PER_SECTOR = 120
_WINDOW_COLS = ("e.id, e.title, e.summary, e.sector, e.subsector, e.regions, e.image_url, "
                "e.projection, e.last_updated_at, e.occurred_at")
# Not SERVED: the feed has always kept a record with no slugs (only the CVE-only test).
_WINDOW_FILTERS = f"""
    AND NOT ({LISTED} AND {_CVE_ONLY})
    AND (CAST(:state_only AS text) IS NULL OR :state_only = ANY(l.regions))
    AND (NOT :national OR (
        'IN' = ANY(l.regions)
        AND NOT EXISTS (SELECT 1 FROM unnest(l.regions) r WHERE r LIKE 'IN-%')
    ))
    AND (NOT :world OR NOT EXISTS (SELECT 1 FROM unnest(l.regions) r WHERE r = 'IN' OR r LIKE 'IN-%'))"""
# The window's rows on the listing, then events by key for those rows only.
_WINDOW = f"""SELECT {_WINDOW_COLS} FROM (
        SELECT l.event_id, l.last_updated_at FROM event_listing l
        WHERE {{sector}}{_WINDOW_FILTERS}
        ORDER BY l.last_updated_at DESC LIMIT {_PER_SECTOR}
    ) w JOIN events e ON e.id = w.event_id
    ORDER BY w.last_updated_at DESC"""


async def feed_window(db: AsyncSession, sectors: list[str] | None, state: str | None, scope: str | None):
    # Candidate window is per-sector so a high-churn sector (thousands of
    # CVE updates a day) can't evict everyone else's news before ranking.
    #
    # Raw records are excluded HERE rather than in Python afterwards. The
    # cybersecurity corpus is 5.6k records against ~70 real stories, so a window
    # ranked on recency alone came back 120/120 record: the general lens dropped
    # every one and showed zero cybersecurity, while the cyber lens kept them and
    # showed a changelog with no journalism in it. Filtering in the WHERE keeps
    # the news quota real while leaving PARTITION BY on the bare column, so this
    # still rides ix_events_sector_last_updated — putting the record test in the
    # PARTITION BY instead cost an index scan and spilled ~10MB of temp files per
    # request (measured: 5ms index scan → 29ms parallel seq scan + external merge).
    #
    # The window is taken per sector with an index walk, not ROW_NUMBER() over
    # the table: the window function read every event (26,727 on 2026-09-27),
    # unpacking each one's projection to test it, to keep 120 a sector — 663 ms
    # of an API call that took 1.0-1.6 s. Walking (sector, last_updated_at DESC)
    # stops at 120 per sector.
    # The walk is on event_listing (ix_event_listing_sector_updated), not events:
    # by 2026-12 the planner no longer used ix_events_sector_last_updated for a
    # state feed and walked other sectors' rows through the events heap, past the
    # 30 s timeout cold (T-096-b). events is read by key for the rows returned.
    # NULL-sector events keep their own group of 120, as PARTITION BY gave them.
    #
    # The sectors are TAXONOMY (sorted, as the DISTINCT that read them off the
    # table returned them), not `SELECT DISTINCT sector`: that cost 112 ms of a
    # 357 ms feed on prod, and every writer's sector is a TAXONOMY key
    # (classification/schemas.ClassificationResult is a Literal of them).
    return (
        await db.execute(
            text(
                f"""
                SELECT top.* FROM unnest(COALESCE(CAST(:sectors AS text[]), CAST(:taxonomy AS text[]))) AS s(sector)
                CROSS JOIN LATERAL ({_WINDOW.replace("{sector}", "l.sector = s.sector")}) top
                UNION ALL
                ({_WINDOW.replace("{sector}", "l.sector IS NULL AND CAST(:sectors AS text[]) IS NULL")})
                """
            ),
            {
                "sectors": sorted(set(sectors)) if sectors else None,
                "taxonomy": sorted(TAXONOMY),
                "cve_only": CVE_ONLY_JSON,
                "state_only": state if scope == "region" and state else None,
                "national": scope == "national",
                "world": scope == "world",
            },
        )
    ).mappings().all()


async def with_photos(db: AsyncSession, page: list[FeedItem], reg: dict[str, outlets.Outlet]) -> list[FeedItem]:
    """The page's pictures, one query for the page: the photo is chosen after
    ranking (the score never reads it), so the lateral runs per row served, not
    per candidate (1,200 loops on prod for a page of 30)."""
    if not page:
        return page
    rows = (
        await db.execute(
            text(f"SELECT e.id, img.image_url, img.slug FROM events e {report_photo_join('e')} "
                 "WHERE e.id = ANY(CAST(:ids AS uuid[]))"),
            {"ids": [i.id for i in page], "placeholders": list(await placeholders(db))},
        )
    ).mappings().all()
    photos = {str(r["id"]): r for r in rows}
    out = []
    for item in page:
        photo = photos.get(item.id) or {}
        slug = photo.get("slug")
        out.append(item.model_copy(update={
            "image_url": photo.get("image_url"),
            "image_outlet": next(iter(outlet_refs([slug], reg)), None) if slug else None,
        }))
    return out


async def attach_clip_shows(db: AsyncSession, page: list[FeedItem]) -> None:
    """"Heard on N shows" on a row: the podcast shows with a clip on the story,
    best first, at most three. One query for the page; nothing when the clips
    pipeline is off (see event_clips)."""
    if not page or not get_settings().prism_podcasts_enabled:
        return
    rows = (
        await db.execute(
            text(
                """
                SELECT ec.event_id, e.show_slug
                FROM event_clips ec
                JOIN podcast_windows w ON w.id = ec.window_id
                JOIN podcast_episodes e ON e.id = w.episode_id
                JOIN podcast_shows s ON s.slug = e.show_slug AND s.enabled
                WHERE ec.event_id = ANY(CAST(:ids AS uuid[]))
                ORDER BY ec.event_id, ec.rank
                """
            ),
            {"ids": [i.id for i in page]},
        )
    ).all()
    shows: dict[str, list[str]] = {}
    for event_id, slug in rows:
        lst = shows.setdefault(str(event_id), [])
        if slug not in lst and len(lst) < 3:
            lst.append(slug)
    for item in page:
        item.clip_shows = shows.get(item.id, [])


async def subject_counts(db: AsyncSession):
    return (
        await db.execute(
            text(
                f"""
                SELECT l.subject_path, count(*) AS n FROM event_listing l
                WHERE l.subject_path IS NOT NULL AND {LISTED}
                  AND l.last_updated_at > now() - interval '30 days'
                GROUP BY l.subject_path
                """
            )
        )
    ).all()


async def subject_records(db: AsyncSession, path: str, limit: int):
    return (
        await db.execute(
            text(
                f"""
                SELECT e.id, e.title, e.summary, e.sector, e.subsector, e.regions,
                       img.image_url AS image_url, e.projection, e.last_updated_at,
                       e.occurred_at, img.slug AS image_source_slug
                FROM (
                    -- The newest on the listing, then events and the photo for those rows.
                    -- The node AND everything under it: `civic.crime` is the violent,
                    -- the property and the ones we could not split.
                    SELECT l.event_id, l.last_updated_at FROM event_listing l
                    WHERE (l.subject_path = :path OR l.subject_path LIKE :prefix) AND {LISTED}
                    ORDER BY l.last_updated_at DESC
                    LIMIT :limit
                ) page
                JOIN events e ON e.id = page.event_id
                {report_photo_join("e")}
                ORDER BY page.last_updated_at DESC
                """
            ),
            {"path": path, "prefix": f"{path}.%", "limit": limit,
             "placeholders": list(await placeholders(db))},
        )
    ).mappings().all()


async def subject_record_count(db: AsyncSession, path: str) -> int:
    return (
        await db.execute(
            text(
                f"""
                -- No window: this counts what the page LISTS, and the page lists
                -- the archive newest first. The tree's own counts are windowed
                -- because they answer a different question (is this node alive
                -- now), and a page that said "0 stories" above two stories is
                -- the bug that taught us to keep the two apart.
                SELECT count(*) FROM event_listing l
                WHERE (l.subject_path = :path OR l.subject_path LIKE :prefix) AND {LISTED}
                """
            ),
            {"path": path, "prefix": f"{path}.%"},
        )
    ).scalar_one()
