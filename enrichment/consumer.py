"""Phase 3 — enrichment: full text, schema-constrained extraction, embeddings.

Consumes classified.items. Articles go through the LLM extractor (shared
schema + cyber lens in one call). Every value keeps field-level
provenance; the raw model output and model id are stored for
reproducibility. Article text is chunked + embedded for the agent.
"""

import uuid
from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import Row, update
from sqlalchemy import text as sa_text
from sqlalchemy.exc import StatementError

from common import stream, timings
from common.config import get_settings
from common.db import session_scope
from common.embeddings import embed_texts
from common.imagehash import fetch_dhash
from common.images import hi_res
from common.llm import REASONING_OFF, structured_chat
from common.logging import get_logger
from common.models import Article, ArticleChunk, Enrichment, RawItem, Source
from common.observability import fetch_prompt, observe
from common.schemas import EnrichedItemMessage
from common.securities import article_tickers
from common.text import chunk_text, is_model_commentary, title_share
from correlation.verify import gist_text
from enrichment.claims import verify_claims
from enrichment.facts import verify_facts
from enrichment.fulltext import HEAD_CHARS, MIN_HEAD_SHARE, retrieve_fulltext
from enrichment.origin import (
    MIN_SHINGLES,
    candidate_heads,
    coverage,
    pick_origin,
    shingled,
    shingles,
    strip_dateline,
    wire_of,
)
from enrichment.schemas import ArticleExtraction, SharedExtraction, extract_prune_fields, facts_on

logger = get_logger(__name__)

MAX_EXTRACT_CHARS = 12000
ORIGIN_STATEMENT_TIMEOUT = "3s"  # a shadow signal on the enrichment path: a bad plan must not hold the article
ORIGIN_ERROR_CHARS = 200
# A raw item's paid mark outlives any redelivery: XAUTOCLAIM, the stalled-item sweep.
PAID_MARK_TTL_S = 14 * 86400
# A claim keeps a twin from paying for the same item. 300 s = the stream's own
# redelivery idle time, so nothing legitimate asks sooner; a handler that outlives
# it degrades to the unique index. No release: the article's existence ends the work.
EXTRACT_CLAIM_LEASE_S = stream.STALE_CLAIM_IDLE_MS // 1000
# extract-shared's output cap. Production 2026-12-14: 4,970 finished outputs, max 3,773
# tokens; the 30 that hit 6,000 were runaways (T-012-b). Guarded only on PRISM_RUNAWAY_GUARD=on.
EXTRACT_MAX_TOKENS = 6000
EXTRACT_MAX_TOKENS_GUARDED = 4000
EXTRACT_MAX_RETRIES = 2
# On "on" the first length cut is retried clean; the third attempt keeps a fed-back retry
# for a double runaway instead of dead-lettering the article.
EXTRACT_MAX_RETRIES_GUARDED = 3


def extract_call_limits() -> dict:
    """Extraction's cap, retries and runaway guard (the only stage that opts in)."""
    guard = get_settings().prism_runaway_guard
    on = guard == "on"
    return {
        "max_tokens": EXTRACT_MAX_TOKENS_GUARDED if on else EXTRACT_MAX_TOKENS,
        "max_retries": EXTRACT_MAX_RETRIES_GUARDED if on else EXTRACT_MAX_RETRIES,
        "runaway_guard": guard,
    }


class ExtractionClaimHeld(TimeoutError):
    """The item's extraction lease is held (a twin, or this entry's earlier attempt).

    A TimeoutError so the stream treats it as transient and redelivers after the
    lease; returning would ack the only copy while the holder could still die."""


async def _claim(session, raw_item_id: uuid.UUID) -> Row | None:
    """Take the extraction lease on a relevant item with no article, returning
    the fields enrichment needs, or None when it is not ours to extract. Raw SQL
    on purpose: updated_at is not bumped, ingestion/runner._stalled reads it."""
    return (
        await session.execute(
            sa_text(
                """
                UPDATE raw_items SET extract_claimed_at = now()
                WHERE id = :id AND relevance = 'relevant'
                  AND (extract_claimed_at IS NULL OR extract_claimed_at < now() - make_interval(secs => :lease))
                  AND NOT EXISTS (SELECT 1 FROM articles a WHERE a.raw_item_id = raw_items.id)
                RETURNING source_id, title, body, url, url_canonical, published_at, language,
                          classification, image_url
                """
            ),
            {"id": raw_item_id, "lease": EXTRACT_CLAIM_LEASE_S},
        )
    ).first()


async def _refuse_if_held(raw_item_id: uuid.UUID) -> None:
    """After a refused claim: return when there is nothing to extract; raise
    ExtractionClaimHeld when a live twin holds the lease."""
    async with session_scope() as session:
        row = (
            await session.execute(
                sa_text(
                    "SELECT relevance, extract_claimed_at, "
                    "EXISTS (SELECT 1 FROM articles a WHERE a.raw_item_id = ri.id) AS enriched "
                    "FROM raw_items ri WHERE ri.id = :id"
                ),
                {"id": raw_item_id},
            )
        ).first()
    if row is None or row.relevance != "relevant" or row.enriched:
        return
    await timings.count("extract.claim_refused")
    logger.info("extraction_claim_held", raw_item_id=str(raw_item_id), claimed_at=str(row.extract_claimed_at))
    raise ExtractionClaimHeld(
        f"raw item {raw_item_id}: the extraction lease is held by another delivery or an earlier attempt of this one"
    )


@observe(name="enrichment-stage")
async def handle_classified_item(payload: dict) -> None:
    raw_item_id = uuid.UUID(payload["raw_item_id"])

    async with session_scope() as session:
        item = await _claim(session, raw_item_id)
        source = await session.get(Source, item.source_id) if item else None
    if item is None:
        await _refuse_if_held(raw_item_id)
        return  # missing, not relevant, or already enriched (a replay, a twin that finished first)
    source_slug = source.slug if source else "unknown"
    source_id = item.source_id
    title = item.title
    body = item.body
    url = item.url
    url_canonical = item.url_canonical or item.url
    published_at = item.published_at
    language = item.language  # an Indian language admits reported speech (enrichment/claims.py)
    sector = (item.classification or {}).get("sector")
    cyber_ok = cyber_classified(item.classification or {})
    has_image = item.image_url is not None
    image_url = item.image_url

    meta = {"stage": "enrichment", "source_slug": source_slug, "raw_item_id": str(raw_item_id)}
    settings = get_settings()

    # Pay for one extraction per URL, not one per feed that carried it.
    reused = await _extraction_for_same_url(url_canonical)

    # 1. Full text
    og_image: str | None = None
    article_meta: dict | None = None  # what the fetched page says about itself; direct tier only
    if reused:
        clean_text, raw_model_output, model_used = reused[0], reused[1], reused[2]
        extraction = ArticleExtraction.model_validate(raw_model_output)
        tier = "duplicate_url"
        logger.info("enrichment_reused_for_duplicate_url", raw_item_id=str(raw_item_id), url=url)
    else:
        clean_text, tier, og_image, article_meta = await retrieve_fulltext(url, body, title)
        if tier == "direct" and await _repeats_on_site(source_id, url_canonical, title, clean_text):
            # The meta described the boilerplate page, not this article.
            clean_text, tier, article_meta = body or "", "body", None
        if not clean_text:
            clean_text, tier = title, "title"

    # 2. Extraction
    model_used: str
    if not reused:
        raw_model_output = None
    if reused:
        # extraction / model_used / raw_model_output were all set above. Falling
        # through here would reset raw_model_output to None and re-run the model,
        # which is the exact spend this branch exists to avoid.
        pass
    else:
        extract_model = (
            settings.prism_model_extract_light
            if sector in ("sports", "entertainment", "health", "science")
            else settings.prism_model_extract
        )
        prompt = fetch_prompt("extract-shared")
        messages = prompt.compile(
            title=title,
            source=source_slug,
            published_at=str(published_at or "unknown"),
            text=clean_text[:MAX_EXTRACT_CHARS],
        )
        # Counted before the call, so an attempt that never returns (a kill
        # mid-call, a timeout, two invalid answers) is seen too: the upper bound
        # on paying twice. extract.rebill below is the lower one.
        if await timings.seen_before(f"extract:tried:{raw_item_id}", PAID_MARK_TTL_S):
            await timings.count("extract.reattempt")
        extraction = await structured_chat(
            model=extract_model,
            messages=messages,
            output_model=ArticleExtraction,
            trace_name="extract-shared",
            **extract_call_limits(),
            reasoning=REASONING_OFF,
            metadata=meta,
            langfuse_prompt=prompt if prompt.version else None,
            providers=[p.strip() for p in settings.prism_extract_providers.split(",") if p.strip()] or None,
            prune_fields=extract_prune_fields(),
        )
        # Paid. A second paid extraction of this item (a redelivery after a crash
        # or deploy found no article and paid again) is a re-bill.
        if await timings.seen_before(f"extract:paid:{raw_item_id}", PAID_MARK_TTL_S):
            await timings.count("extract.rebill")
        # The ACTUAL provider, not a hardcoded one. This read "ollama:" while
        # llm_provider defaulted to openrouter and the OpenRouter key was set, so
        # every row claimed a provider that had not been called. The prefix is
        # the first thing anyone reads when attributing spend, which is exactly
        # how it misled a spend investigation on 2026-08-03.
        model_used = f"{settings.llm_provider}:{extract_model}"
        raw_model_output = extraction.model_dump()

    # The model describing its input ("The provided text contains the biography
    # of a journalist…") is not news, whatever the gate thought of the headline:
    # rejected the way the gate rejects, so nothing downstream ever publishes it
    # and the stalled-item sweep does not re-drive it.
    if is_model_commentary(extraction.shared.headline_summary) or is_model_commentary(extraction.shared.headline):
        logger.info("extraction_not_news", raw_item_id=str(raw_item_id), reason="model_commentary",
                    summary=extraction.shared.headline_summary[:160])
        async with session_scope() as session:
            await session.execute(
                update(RawItem)
                .where(RawItem.id == raw_item_id)
                .values(relevance="rejected", rejection_reason="extraction: model commentary about the text, not news")
            )
        return

    # 3. Chunk + embed. The gist — the extractor's English headline + summary —
    # rides the same call: it is what the verified matching tier retrieves on
    # (correlation/verify.py), because the body's first chunk separates
    # same-happening pairs at AUC 0.46 where the gist reaches 0.91–0.99.
    # Chunk 0 only (T-091): correlation's fresh path reads it; Ask embeds the text per question.
    chunks = chunk_text(clean_text)[:1]
    gist = gist_text(extraction.shared.model_dump(), title)
    vectors = await embed_texts(chunks + ([gist] if gist else []))
    embeddings, gist_vector = (vectors[:-1], vectors[-1]) if gist else (vectors, None)

    # 4. Persist article, chunks, enrichment
    article_id = uuid.uuid4()
    enrichment_id = uuid.uuid4()
    shared = extraction.shared
    # The photo's fingerprint, once, so the rail can drop a second upload of
    # the same picture. Fetched small and discarded; never stored or served.
    image_for_hash = og_image if (og_image and not has_image) else image_url
    image_phash = await fetch_dhash(hi_res(image_for_hash)) if image_for_hash else None
    # Shadow (T-014): which root this text copies. Changes no spend and nothing a reader sees.
    # Just before the insert, so a copy read during this one's extraction is seen and a
    # root has almost no time to be deleted.
    origin_id = None
    if settings.prism_origin != "off" and reused:
        origin_id = reused[3]
        await timings.count("origin.same_url")
    elif settings.prism_origin != "off":
        origin_id = await _origin_of(raw_item_id, title, clean_text, article_meta)
    async with session_scope() as session:
        if origin_id and not await _root_kept(session, origin_id, raw_item_id):
            origin_id = None
        if (og_image and not has_image) or image_phash:
            item = await session.get(RawItem, raw_item_id)
            if item is not None:
                if og_image and not has_image:
                    item.image_url = og_image
                if image_phash:
                    item.image_phash = image_phash
        session.add(
            Article(
                id=article_id,
                raw_item_id=raw_item_id,
                clean_text=clean_text,
                retrieval_tier=tier,
                word_count=len(clean_text.split()),
                gist_embedding=gist_vector,
                meta=article_meta,
                origin_id=origin_id,
            )
        )
        for idx, (text, vector) in enumerate(zip(chunks, embeddings, strict=True)):
            session.add(
                ArticleChunk(article_id=article_id, chunk_index=idx, text=text, embedding=vector)
            )
        # VERBATIM OR NOT STORED. The model is asked for a quote; whether it
        # actually copied one is checked here against the article, because a
        # fabricated quote renders exactly like a real one and no reader can tell.
        verified, claim_rejects = verify_claims(shared.claims, clean_text, language)
        shared = shared.model_copy(update={"claims": verified})
        if any(claim_rejects.values()):
            logger.info("claims_rejected", raw_item_id=str(raw_item_id), **claim_rejects)
        # The same rule for hard facts: a code, figure or place the article does
        # not carry is not stored, checked against the slice the model saw.
        shared, fact_rejects = verify_facts(shared, title, clean_text[:MAX_EXTRACT_CHARS])
        if any(fact_rejects.values()):
            logger.info("facts_rejected", raw_item_id=str(raw_item_id), **fact_rejects)

        lens_fields = {}
        if extraction.cyber and cyber_ok:
            lens_fields["cyber"] = extraction.cyber.model_dump()
        fin = extraction.finance.model_dump() if extraction.finance else {}
        # The one place a ticker enters the database. Everything downstream —
        # the event projection, the watchlist join, Market Pulse — reads what
        # is written here, so a symbol that is not a listed security the
        # article names is refused at this line rather than filtered at each
        # of the places it would later be shown, and a listed company the
        # article names is linked here even when the extractor gave no finance
        # read. `raw_model_output` above keeps the extractor's original list.
        fin["tickers"] = await article_tickers(
            session, fin.get("tickers") or [], title, clean_text, [e.model_dump() for e in shared.entities], sector
        )
        if extraction.finance or fin["tickers"]:
            lens_fields["finance"] = fin
        session.add(
            Enrichment(
                id=enrichment_id,
                article_id=article_id,
                event_type=shared.event_type,
                summary=shared.headline_summary,
                occurred_at=occurred_on(shared.occurred_at, published_at),
                shared_fields=shared.model_dump(),
                lens_fields=lens_fields or None,
                raw_model_output=raw_model_output,
                model=model_used,
            )
        )

    # Redis, so outside the transaction above.
    await _count_facts(shared, fact_rejects, language)
    await stream.publish(
        stream.ENRICHED_ITEMS,
        EnrichedItemMessage(
            raw_item_id=str(raw_item_id),
            article_id=str(article_id),
            enrichment_id=str(enrichment_id),
        ).model_dump(),
    )


async def _count_facts(shared: SharedExtraction, rejects: dict[str, int], language: str | None) -> None:
    """Per-language kept/rejected fact counts, so a language losing all its facts
    shows on the timings page rather than only in per-article logs."""
    if rejects.get("event_type_off_list"):
        await timings.count("extract.event_type_off_list")
    if not facts_on():
        return
    lang = language or "und"
    kept = len(shared.identifiers) + len(shared.figures) + (1 if shared.place else 0)
    rejected = sum(n for reason, n in rejects.items() if reason != "event_type_off_list")
    if kept:
        await timings.count(f"extract.facts.kept.{lang}", kept)
    if rejected:
        await timings.count(f"extract.facts.rejected.{lang}", rejected)


def cyber_classified(classification: dict) -> bool:
    """Whether an article's cyber lens facts are worth storing: the classifier
    filed it under tech or cyber (the sector is the subject path's), or said it
    matters to a security professional. The extractor fills the cyber lens on
    anything — a child's burn death carried CWE-284 and a pooja NIST AC-6, 260
    events in 7 days (audit, 2026-09-27). `raw_model_output` still keeps what
    it said."""
    return (
        classification.get("sector") in ("cybersecurity", "technology")
        or "cyber" in (classification.get("role_interests") or [])
    )


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


IST = ZoneInfo("Asia/Kolkata")


def occurred_on(value: str | None, published_at) -> date | None:
    """The day the event happened, or None — never a day after the report.

    Asked for "the ISO date the event occurred", the extractor answers with
    the date the article is ABOUT when that is a date: "SBI ATM rules change
    from October 1" came back as occurred_at 2026-10-01 on a report filed on
    16 September, and 202 of 13,870 events (2026-09-21) sat in the future —
    on the feed's dateline, in the story timeline's order, in JSON-LD's
    datePublished, and under the labellers' eyes. What happened on the 16th
    was the announcement; when the extractor names a later day, the honest
    value is "not stated", and every reader of the column falls back to when
    the story was first seen. The report's day is read on the Indian clock —
    the day the article's own words mean — so no slack is needed and
    "launching tomorrow" does not slip through."""
    d = _parse_date(value)
    if d is None or published_at is None:
        return d
    if isinstance(published_at, datetime):
        pub = (published_at if published_at.tzinfo else published_at.replace(tzinfo=UTC)).astimezone(IST).date()
    else:
        pub = published_at
    return None if d > pub else d


async def _repeats_on_site(source_id, url: str | None, title: str, clean_text: str) -> bool:
    """Whether this page opens exactly as another URL's on the same site does
    while not opening on its own headline: a byline bio or the site's navigation,
    not an article (enrichment/fulltext.py MIN_HEAD_SHARE).

    The share is checked first, in Python, so the query — a scan of one site's
    articles — runs only for the ~3% of pages that do not open on their headline.
    Measured 2026-09-27: 50 Indian Express articles in 11 bio groups (one of 14)
    and 11 RBI releases that were all the same page of navigation.
    ponytail: unindexed prefix compare, fine while it runs this rarely; index
    md5(left(clean_text, HEAD_CHARS)) if it ever shows in the enrichment timings.
    """
    head = clean_text[:HEAD_CHARS]
    share = title_share(title, head)
    if share is None or share >= MIN_HEAD_SHARE:
        return False
    async with session_scope() as session:
        same_as = (
            await session.execute(
                sa_text(
                    """
                    SELECT coalesce(ri.url_canonical, ri.url)
                    FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id
                    WHERE ri.source_id = :sid AND left(a.clean_text, :n) = :head
                      AND coalesce(ri.url_canonical, ri.url) IS DISTINCT FROM :url
                    LIMIT 1
                    """
                ),
                {"sid": source_id, "n": HEAD_CHARS, "head": head, "url": url},
            )
        ).scalar_one_or_none()
    if same_as is None:
        return False
    logger.info("fulltext_rejected", reason="repeated_on_site", url=url, same_as=same_as, head_share=round(share, 2))
    return True


async def _origin_of(raw_item_id: uuid.UUID, title: str, clean_text: str, article_meta: dict | None) -> uuid.UUID | None:
    """The root whose text this article copies (enrichment/origin.py), or None. Any
    failure is logged and costs only the origin, never the article: its own session,
    so the insert's transaction is untouched. One counter per outcome, so the shadow
    read can tell "no copy" from "not compared" and "failed"."""
    try:
        text = clean_text[:MAX_EXTRACT_CHARS]
        own = shingles(strip_dateline(text))  # ~1.3 ms at 12,000 chars: left on the loop
        if len(own) < MIN_SHINGLES or not title:
            await timings.count("origin.short")
            return None
        async with timings.timed("origin.detect"):
            async with session_scope(statement_timeout=ORIGIN_STATEMENT_TIMEOUT) as session:
                heads = await candidate_heads(session, raw_item_id, title, MAX_EXTRACT_CHARS)
            candidates = await shingled(heads)  # the pooled connection is back before the CPU work
        origin = pick_origin(own, candidates)
        if origin is None:
            await timings.count("origin.none")
            return None
        own_in_origin, origin_in_own = coverage(own, origin.shingles)
        logger.info(
            "origin_detected", raw_item_id=str(raw_item_id), origin_id=str(origin.id),
            cont_dup=round(own_in_origin, 3), coverage_origin=round(origin_in_own, 3),
            shingles_own=len(own), shingles_origin=len(origin.shingles),
            wire=wire_of(text, (article_meta or {}).get("author")),
        )
        await timings.count("origin.detected")
        return origin.id
    except Exception as exc:  # noqa: BLE001 — a shadow signal never costs the article; CancelledError still propagates
        # A SQLAlchemy error's text carries the SQL and its parameters (titles, ids): the driver's own message only.
        cause = exc.orig if isinstance(exc, StatementError) else exc
        logger.warning("origin_detection_failed", raw_item_id=str(raw_item_id), error_type=type(exc).__name__,
                       error=str(cause).split("\n", 1)[0][:ORIGIN_ERROR_CHARS])
        await timings.count("origin.failed")
        return None


async def _root_kept(session, root_id: uuid.UUID, raw_item_id: uuid.UUID) -> bool:
    """Lock the root against deletion until the insert commits. A root deleted since detection
    (a repair, a merge) costs the origin, never the article: its FK would fail the insert."""
    if (await session.execute(
        sa_text("SELECT 1 FROM articles WHERE id = :id FOR KEY SHARE"), {"id": root_id}
    )).first():
        return True
    logger.info("origin_root_gone", raw_item_id=str(raw_item_id), origin_id=str(root_id))
    await timings.count("origin.root_gone")
    return False


async def _extraction_for_same_url(url: str | None) -> tuple[str, dict, str, uuid.UUID] | None:
    """An enrichment already produced for this canonical URL, if there is one.

    534 URL groups in production arrive more than once — 533 of them CROSS-source,
    the same article reaching us through a national feed and a regional one under
    different external_ids. The comparison key removes tracking parameters while
    the original URL remains untouched for provenance. Both observations remain,
    but only one is fetched and sent to the model.

    Reused rather than skipped. Skipping the second article would drop the record
    that a second feed carried it, and event membership is what corroboration and
    the match trail are built from. This keeps both articles and pays for one
    extraction — the embedding pass still runs locally, which is cheap.

    Also the reused article's root (its origin, else itself): a same-URL copy points
    at that root, never at a copy (T-014's star).
    """
    if not url:
        return None
    async with session_scope() as session:
        row = (
            await session.execute(
                sa_text(
                    """
                    SELECT a.clean_text, e.raw_model_output, e.model, coalesce(a.origin_id, a.id) AS root_id
                    FROM enrichments e
                    JOIN articles a ON a.id = e.article_id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    WHERE coalesce(ri.url_canonical, ri.url) = :url
                      AND e.raw_model_output IS NOT NULL
                    ORDER BY e.created_at ASC
                    LIMIT 1
                    """
                ),
                {"url": url},
            )
        ).first()
    if row and row.raw_model_output:
        return row.clean_text, row.raw_model_output, row.model, row.root_id
    return None
