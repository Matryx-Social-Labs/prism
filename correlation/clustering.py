"""Candidate retrieval + match scoring for event canonicalization.

Match cascade (strongest first), all persisted in the match trail:
  1. cve_id     — shared CVE identifier (the canonical key for the cyber beachhead)
  2. url_exact  — an article for the same URL already belongs to an event
  3. title_time — trigram title similarity within a time window (pg_trgm)
  4. headline_xlang — extracted English headline vs Prism headlines (off: threshold 0)
  5. embedding  — cosine similarity to the event embedding (pgvector)
  6. entity_overlap — shared IDF-weighted actors inside a looser embedding band
  7. verified   — gist-embedding candidates judged by Jev (correlation/verify.py),
                  for an article every tier above refused; flag prism_event_verify

With prism_event_verify=confirm, tiers 3-6 only PROPOSE: their events join the
gist candidates, and Jev's answer decides every attach (_verified). Tiers 1-2 are
exact and still attach on their own.

Identity is never merged: matching links the article to the event; it never
rewrites entities or inflates impact (EduThreat canonicalization rules).
"""

import logging
import uuid
from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common.config import get_settings
from common.text import detect_script, title_share
from correlation.verify import (
    Candidate,
    Verdict,
    ann_scan,
    event_blocks,
    judge,
    judge_ledes,
    judge_story,
    lede_blocks,
    record,
    record_ledes,
)

logger = logging.getLogger(__name__)

TITLE_SIMILARITY_THRESHOLD = 0.6
TIME_WINDOW_DAYS = 4

# ── Distance scale: these MOVE WITH THE MODEL ────────────────────────────────
# Cosine distances are not comparable across embedding models, and the failure
# mode is silent in both directions. Swapping the model while keeping these
# numbers was measured through the full cascade against gold_pairs:
#
#   mpnet, its own thresholds     tp 28  fp  3  P 0.9032  R 0.4590  Cdet 0.5766
#   mE5,   MPNET's thresholds     tp 47  fp 76  P 0.3821  R 0.7705  Cdet 1.1316  <-- 25x the false merges
#   mE5,   its own thresholds     tp 31  fp  8  P 0.7949  R 0.5082  Cdet 0.5868
#
# E5 compresses the space: its same-event median distance is 0.063 and its
# different-event median 0.145, so mpnet's 0.12 sits BETWEEN them and sweeps in
# roughly a third of unrelated pairs. Nothing errors; the feed just starts fusing
# unrelated stories.
#
# Keyed by model so the two can never drift apart. Derived by matching PERCENTILES
# of the pairwise distance distribution (tools/archive/tune_embed_threshold), not by a
# constant ratio — the distributions differ in shape as well as width.
# EVERY cosine distance in the correlation layer lives here. Three of them did;
# four did not, and stayed raw mpnet numbers through a model swap:
# threads.EMBED_NEAR / EMBED_FAR / STORY_MAX_EMBED_DIST and
# partition.STORY_EMBED_EDGE_MAX_DIST. The last was added with the v2 story layer
# after tools/archive/tune_embed_threshold was written, so it was not even on that tool's
# list of what a swap invalidates.
#
# The failure would have been silent and severe: mE5's same-event median distance
# is 0.063 against mpnet's 0.195, so a 0.50 edge cutoff admits nearly every pair,
# the kNN graph goes dense, and the story layer over-merges. No error, no log.
#
# mE5 values are PERCENTILE-matched against mpnet's distribution by
# tools/archive/tune_embed_threshold, not rescaled by a constant ratio — the two
# distributions differ in shape as well as width.
#
# `story_edge_max` IS THE EXCEPTION, and its meaning changed with the mechanism.
# It used to be the primary criterion for a story edge, tuned as a threshold. It
# is now a SANITY FLOOR under mutual-kNN, so it is set to each model's
# DIFFERENT-EVENT MEDIAN (mpnet 0.656, mE5 0.145, both from
# tools/archive/tune_embed_threshold): do not link a pair that is further apart than a
# typical UNRELATED pair. That has a meaning a percentile map does not, and the
# percentile map produced 0.115, which cut 72% of the live window's edges and
# cost real recall on the labelled snapshot (F1 0.7104 -> 0.6816) for no gain
# the samples could justify.
_SCALE = {
    "sentence-transformers/paraphrase-multilingual-mpnet-base-v2": {
        "embedding": 0.12, "entity_near": 0.25, "entity_loose": 0.45,
        "embed_far": 0.45, "story_max": 0.55,
        # DIFFERENT-EVENT MEDIAN, not a tuned cutoff — see the note below.
        "story_edge_max": 0.656,
        # The verified tier's gist floor was measured on mE5 only: off here.
        "gist_candidate": None,
        # The identical-body guard was measured on mE5 only: off here.
        "identical_body": None,
    },
    "intfloat/multilingual-e5-base": {
        "embedding": 0.050, "entity_near": 0.079, "entity_loose": 0.106,
        "embed_far": 0.106, "story_max": 0.127, "story_edge_max": 0.145,
        # The same TEXT, not the same story: measured on production 2026-09-27,
        # 76 embedding-tier joins sat under this, 43 of them byline bios or site
        # navigation at exactly 0 and three more unrelated Aaj Tak pages at
        # 0.007-0.009. Far below the same-event median (0.063), so no
        # translation or retelling lands here. See _boilerplate_body.
        "identical_body": 0.01,
        # Verified tier (correlation/verify.py): gist cosine >= 0.90 held every
        # labelled same-happening pair from September (xl min 0.929, same-language
        # min 0.898). A CANDIDATE floor, not a merge threshold — Jev decides.
        "gist_candidate": 0.10,
    },
}


def _scale() -> dict:
    """Thresholds for the CONFIGURED model.

    An unknown model falls back to the incumbent's numbers and says so loudly —
    silently guessing a scale for an unmeasured model is how a swap turns into a
    quiet 25x increase in false merges.
    """
    name = get_settings().prism_embed_model
    if name not in _SCALE:
        logger.warning(
            "embedding_model_uncalibrated model=%s — using incumbent thresholds; "
            "run tools/archive/tune_embed_threshold before trusting match quality", name
        )
        return _SCALE["sentence-transformers/paraphrase-multilingual-mpnet-base-v2"]
    return _SCALE[name]


EMBEDDING_DISTANCE_THRESHOLD = _scale()["embedding"]  # cosine distance; near-duplicates only

# Scripts where cosine distance actually carries same-story signal.
#
# Measured against production, 2026-07-28. The embedding model
# (paraphrase-multilingual-mpnet-base-v2) has a COLLAPSED subspace for some
# scripts: unrelated articles land as close as genuine duplicates, so a
# nearest-neighbour query returns an arbitrary neighbour rather than the same
# story.
#
#   script      unrelated-pair floor   median NN dist   unrelated neighbours <=0.12
#   latin       0.2606                 0.2911           1.50
#   devanagari  0.1510                 0.1985           0.54
#   kannada     0.0065                 0.0338           228.4
#   tamil       0.0148                 0.0284           21.2 (of 36 peers)
#
# For Kannada the ROC against distance is the diagonal (AUC ~0.5): excluding 90%
# of unrelated pairs costs ~91% of true duplicates. There is no threshold that
# works, at 0.12 or anywhere — one event absorbed 139 unrelated articles this way.
# So this is NOT a number to tune; the embedding path is simply unusable there and
# those articles must match on shared actors instead.
#
# It is emphatically not "non-Latin is bad" — Devanagari is healthy (69% recall at
# ZERO false positives), and gating on "not English" would needlessly cripple it.
# Allow-list, not deny-list: a script nobody has measured gets the safe path.
# Measure the two columns above before adding one.
EMBEDDING_TRUSTED_SCRIPTS = frozenset({"latin", "devanagari"})
# Cross-language / same-story: shared canonical entities + a looser embedding band.
# A translated retelling scores ~0.42 distance (vs <0.12 for a near-dup) but shares
# the key actors — so require >=2 shared entities AND moderate similarity.
ENTITY_MATCH_MIN_SHARED = 2
ENTITY_MATCH_LOOSE_DISTANCE = _scale()["entity_loose"]  # outer guard against topic drift
# IDF-weight shared actors (1/df) rather than a df CUTOFF. A magnet (Modi, a major
# party, Cockroach Janta Party df82) contributes almost nothing; a specific actor
# carries the match. A cutoff deleted a trending story's OWN core (CJP/Pradhan/Wangchuk
# at df50-82), so its same-development articles — sharing only those — never merged and
# the story shattered into dozens of single-source events. Down-weight instead: require
# >= ENTITY_MATCH_MIN_SHARED actors AND IDF weight >= ENTITY_MATCH_MIN_IDF, so two
# unrelated events sharing only national magnets (low IDF) still don't merge while a
# same-development cross-language retelling that shares a specific actor (Delhi Metro
# df6 -> 0.167) does. The 0.45 embedding band is the outer guard against topic drift;
# df is window-scoped (recently ubiquitous). Weak types (place/government) still excluded.
ENTITY_MATCH_MIN_IDF = 0.15
# Near-dup band: within this distance ONE IDF-strong actor is enough (two Hindi
# retellings of "16 metro stations shut" sit at ~0.20 and share only "Delhi Metro");
# in the looser 0.25-0.45 band require >=2, since a single shared actor there is more
# likely coincidental.
ENTITY_MATCH_NEAR_DISTANCE = _scale()["entity_near"]
# At least ONE shared actor must be specific on its own, not merely specific in
# aggregate. sum(1/df) can clear MIN_IDF from a pile of half-magnets, which is how
# two unrelated blobs that both mention several national figures reach each other.
# 0.1 means df <= 10 events in the window — appearing in ten stories in four days
# is still a particular actor, not a fixture.
#
# This hardens the gate; it does not close the feedback loop the 139-article event
# exposed. That event accumulated 978 entities, and _match_by_entities compares
# against an event's WHOLE accumulated set, so each bad merge widens the opening
# for the next. Bounding it properly means knowing which entities are core to the
# event rather than inherited from something it wrongly absorbed — and
# event_entities has no per-article link, so that is a schema change, not a
# tweak. Left explicit rather than half-solved.
ENTITY_MATCH_MIN_TOP_IDF = 0.1
# ...unless the cast overlap is broad. Requiring an individually-specific actor
# turned out to reject real stories: an article sharing EIGHT actors with its
# event (Amit Shah, Rahul Gandhi, the CJP, the presiding judge) was refused
# because its most specific shared actor sat at df 12, just past the df<=10 the
# threshold implies. Eight shared actors is not a coincidence, and demanding a
# rare one on top of that is a second tax on the same evidence. Either a
# genuinely specific actor, OR a cast overlap wide enough to stand on its own.
ENTITY_MATCH_BROAD_SHARED = 4
# How many of an event's OWN articles must name an actor for it to count as that
# event's actor. event_entities is cumulative — an actor arrives when an article
# is absorbed and stays forever, even after the article is moved away — so a
# single mistaken merge permanently widens what the event can match. One event
# reached 978 actors that way, at which point the gate is open.
#
# Requiring two of the event's articles to name it means an actor inherited from
# one absorbed article contributes nothing, which is exactly the feedback loop.
# Single-article events are exempt: they have nothing to corroborate with, and
# the >=2-shared-actor rule already guards them.
ENTITY_MATCH_MIN_ARTICLES = 2
ENTITY_MATCH_TYPES = ("person", "company", "organization")


@dataclass
class Match:
    event_id: uuid.UUID
    match_type: str
    match_score: float


async def find_event(
    session: AsyncSession,
    *,
    cve_ids: list[str],
    url: str | None,
    title: str,
    published_at,
    embedding: list[float] | None,
    entity_slugs: list[str] | None = None,
    english_title: str | None = None,
    gist: list[float] | None = None,
    verify_block: str | None = None,
    article_id: uuid.UUID | None = None,
) -> Match | None:
    if cve_ids:
        match = await _match_by_cve(session, cve_ids)
        if match:
            return match

    if url:
        match = await _match_by_url(session, url)
        if match:
            return match

    # Under `confirm` a fuzzy tier's match is a proposal, not an attach: every
    # tier runs and the verifier reads them all. Otherwise the first one wins.
    confirm = get_settings().prism_event_verify == "confirm"
    proposals: list[Match] = []

    match = await _match_by_title(session, title, published_at)
    if match and not confirm:
        return match
    proposals += [match] if match else []

    # Cross-language, on the one field every article now carries in one
    # voice: the extractor's English headline against the events' Prism
    # headlines. Off until its threshold is set from labels.
    if english_title and get_settings().prism_headline_tier_threshold > 0:
        match = await _match_by_headline(session, english_title, published_at)
        if match and not confirm:
            return match
        proposals += [match] if match else []

    # Distance alone is only evidence where the model's subspace for this script
    # isn't collapsed (see EMBEDDING_TRUSTED_SCRIPTS). Where it is, skipping
    # straight to the actor path is the whole fix: of the 139 articles that piled
    # into one Kannada event, 120 arrived here, and not one of them shared two
    # actors with the founding article.
    trusted = detect_script(title) in EMBEDDING_TRUSTED_SCRIPTS

    # A body identical to an event's under an unrelated headline is boilerplate
    # (a byline bio, a site's navigation), and it carries no evidence to EITHER
    # body-vector tier: the embedding tier would take it at 1.000, and the entity
    # tier at the same distance plus the actors extracted from that same text.
    if embedding is not None and await _boilerplate_body(session, embedding, title, published_at):
        embedding = None

    if embedding is not None and trusted:
        match = await _match_by_embedding(session, embedding, published_at)
        if match and not confirm:
            return match
        proposals += [match] if match else []

    # Cross-language / same-story: same key actors + a looser embedding band.
    if entity_slugs and embedding is not None:
        match = await _match_by_entities(
            session,
            entity_slugs,
            embedding,
            published_at,
            # The one-strong-actor shortcut leans on the near-dup band being
            # meaningful. For a collapsed script it isn't: 0.25 spans 54% of all
            # unrelated Kannada pairs, which is how 18 more articles reached that
            # same event down this path. Two actors, always.
            allow_single_actor=trusted,
            title=title,
        )
        if match and not confirm:
            return match
        proposals += [match] if match else []

    if confirm:
        return await _verified(session, proposals, gist, verify_block, published_at, article_id)

    # Last: the verified tier, for an article every tier above refused. Nearest
    # member articles by gist, then Jev decides (correlation/verify.py).
    if gist is not None and verify_block and article_id is not None:
        match = await _match_by_gist_verified(session, gist, verify_block, published_at, article_id)
        if match:
            return match

    return None


async def _match_by_cve(session: AsyncSession, cve_ids: list[str]) -> Match | None:
    result = await session.execute(
        text(
            """
            SELECT e.id
            FROM events e
            WHERE jsonb_exists_any(e.projection -> 'cyber' -> 'cve_ids',
                                   CAST(:cve_ids AS text[]))
              AND e.merged_into IS NULL
            ORDER BY e.last_updated_at DESC
            LIMIT 1
            """
        ),
        {"cve_ids": cve_ids},
    )
    event_id = result.scalar_one_or_none()
    if event_id:
        return Match(event_id=event_id, match_type="cve_id", match_score=1.0)
    return None


async def _match_by_url(session: AsyncSession, url: str) -> Match | None:
    result = await session.execute(
        text(
            """
            SELECT em.event_id
            FROM event_memberships em
            JOIN articles a ON a.id = em.article_id
            JOIN raw_items ri ON ri.id = a.raw_item_id
            WHERE coalesce(ri.url_canonical, ri.url) = :url
            LIMIT 1
            """
        ),
        {"url": url},
    )
    event_id = result.scalar_one_or_none()
    if event_id:
        return Match(event_id=event_id, match_type="url_exact", match_score=1.0)
    return None


# Which similarity the title tier uses. pg_trgm compares CHARACTER trigrams, so
# it scores shared boilerplate and a shared rare name the same way; the cosine
# variant weights words by IDF, so a distinctive name carries the match. Measured
# on gold_pairs BATCH 2 (held out) as a standalone signal:
#
#     production cascade            P 0.629  R 0.667  F1 0.647  Cdet 0.260
#     title IDF cosine >= 0.39      P 0.944  R 0.515  F1 0.667  Cdet 0.083
#
# That is a pairwise number, and pairwise numbers have over-promised three times
# in this file (see TITLE_COSINE_GATE below, which looked excellent and lost).
# So this is a switch scored through the real cascade by tools/score_cascade,
# not a default flipped on the table above.
#
# MEASURED 2026-09-04, and the answer is DO NOT SHIP — but not for the usual
# reason. Full cascade replay, 328 events, both tiers, gold_pairs split into the
# fold its threshold was fitted on and the fold held out:
#
#                     all 398        batch1 (fitted)   batch2 (HELD OUT)
#     trigram >=0.6   Cdet 0.5930    Cdet 0.5268       Cdet 0.6555
#     cosine  >=0.39  Cdet 0.5658    Cdet 0.7143       Cdet 0.4737
#
# On the combined set cosine wins by 0.027 and looks shippable. Split, the two
# folds disagree violently AND IN THE WRONG DIRECTION: cosine is far WORSE on the
# fold its threshold was fitted to and far better on the held-out one. Overfitting
# produces the opposite shape, so this is not a tuned-threshold story — the two
# "independent samples of the same distribution" are not behaving like one
# distribution.
#
# The mechanism is 7 events. Cosine makes 9 false merges in total, 8 of them in
# batch 1 (8/128 negatives) against 1 in batch 2 (1/209). Cdet weights a false
# alarm 4x, so that single cluster of 8 swings batch 1 by 0.25 on its own. With 28
# and 33 positive pairs per fold, a seven-event difference is not a finding.
#
# So the honest reading is that GOLD_PAIRS IS TOO SMALL TO DECIDE THIS, and the
# combined number hides that rather than resolving it. The fix is a bigger gold
# set, which is what the labelling rounds are for — not a different threshold.
# Re-run `tools/score_cascade --title-tier cosine` when gold_pairs grows; the
# placement maps are cached under .cache/cascade_placements_*.json so re-scoring
# a past run is free.
#
# Fifth time a pairwise number has over-promised here: the plan's table records
# this signal at Cdet 0.083.
TITLE_TIER = "trigram"
TITLE_COSINE_THRESHOLD = 0.39


async def _match_by_title(session: AsyncSession, title: str, published_at) -> Match | None:
    if TITLE_TIER == "cosine":
        return await _match_by_title_cosine(session, title, published_at)
    result = await session.execute(
        text(
            f"""
            SELECT e.id, similarity(e.title, :title) AS sim
            FROM events e
            WHERE similarity(e.title, :title) >= :threshold
              AND e.merged_into IS NULL
              AND (CAST(:published_at AS timestamptz) IS NULL
                   OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
            ORDER BY sim DESC
            LIMIT 1
            """
        ),
        {"title": title, "threshold": TITLE_SIMILARITY_THRESHOLD, "published_at": published_at},
    )
    row = result.first()
    if row:
        return Match(event_id=row.id, match_type="title_time", match_score=float(row.sim))
    return None


async def _match_by_title_cosine(
    session: AsyncSession, title: str, published_at
) -> Match | None:
    """Best in-window event by IDF-weighted word cosine over titles.

    No trigram prefilter. One would be cheap, but every prefilter is a ceiling on
    recall, and the pairs this tier exists to catch are exactly the ones trigram
    scores low — a prefilter would silently cap the thing being measured. The
    scan it replaces was a full scan anyway: `similarity(e.title, :title) >= 0.6`
    is a function call per row, not an index probe, so this moves the same work
    into Python and does less of it in the database.
    """
    from tools.title_cosine import cosine, load_idf

    rows = (await session.execute(
        text(
            f"""
            SELECT e.id, e.title
            FROM events e
            WHERE e.title IS NOT NULL AND e.title <> '' AND e.merged_into IS NULL
              AND (CAST(:published_at AS timestamptz) IS NULL
                   OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
            -- Ordered so a tie between two equally-scoring events resolves the
            -- same way every run. Leiden's order-sensitivity already cost this
            -- repo a silently-varying boundary on identical data.
            ORDER BY e.id
            """
        ),
        {"published_at": published_at},
    )).all()
    if not rows:
        return None
    idf = load_idf()
    best, best_score = None, 0.0
    for row in rows:
        score = cosine(title, row.title, idf)
        if score > best_score:
            best, best_score = row.id, score
    if best is None or best_score < TITLE_COSINE_THRESHOLD:
        return None
    return Match(event_id=best, match_type="title_time", match_score=best_score)


# Optional confirming gate on the entity path: require the candidate event's
# title to agree with this article's, by IDF-weighted word cosine.
#
# OFF BY DEFAULT AND NOT YET SHIPPED. The attribution that motivates it is sound
# — entity_overlap made 22 of 25 wrong merges at precision 0.353 while the other
# tiers were near-perfect — but a headline-agreement gate on this exact path was
# already built on this exact data and LOST at replay:
#
#                             without gate      with gate
#     clusters (41 gold)           40               80
#     B-cubed recall             0.8227           0.5178
#
# Predicted recall cost 9%, actual 37%. The cause is compounding, which pairwise
# scoring cannot see: every rejected merge starts a NEW event, that event becomes
# a smaller wrong candidate for the next article, and the story shatters. So this
# is wired as a measurable switch, not a default — flip it only on cascade-replay
# evidence (tools/score_cascade), never on a pairwise number.
#
# MEASURED 2026-08-28, and it LOSES — the third time this shape has been tried
# here and the third time the cascade contradicted the pairwise number:
#
#     pairwise, threshold 0.45      P 0.9706  fp 1     (looks excellent)
#     cascade, no gate              tp 28  fp 3  P 0.9032  R 0.4590  Cdet 0.5766
#     cascade, gate at 0.45         tp 24  fp 0  P 1.0000  R 0.3934  Cdet 0.6066
#
# The gate does exactly what it promised — it eliminates EVERY false merge, P 1.0 —
# and still loses, because it costs 4 true merges to save 3 false ones. Cdet
# already weights a false alarm 4x a miss, so this is not a weighting artefact:
# perfect precision is not worth having when recall pays for it.
#
# The mechanism is compounding, which no pairwise measurement can see: a rejected
# merge does not merely fail to merge, it CREATES a new event, and that event is
# then a smaller, wronger candidate for the next article. Leave this off.
# IDF over the in-window English event headlines, rebuilt every ten minutes in
# process. No file, no table: the window is ~2k titles and the whole point is
# that a deploy carries nothing but code.
_HEADLINE_IDF: tuple[float, dict[str, float]] = (0.0, {})
HEADLINE_IDF_TTL_S = 600


def headline_best(english_title: str, rows: list[tuple[object, str]], idf: dict[str, float]) -> tuple[object | None, float]:
    """The in-window event whose Prism headline is nearest to the article's
    extracted English headline, by IDF word-cosine; deterministic on ties."""
    from tools.title_cosine import cosine

    best, best_score = None, 0.0
    for eid, ev_title in rows:
        score = cosine(english_title, ev_title, idf)
        if score > best_score:
            best, best_score = eid, score
    return best, best_score


async def _match_by_headline(session: AsyncSession, english_title: str, published_at) -> Match | None:
    """The cross-language tier. Measured 2026-09-17: 19% of the non-English
    articles that founded an event had an English twin at >= 0.39 on this
    score; above 0.55 every pair read was the same happening, in 0.39-0.50
    about half were not. The threshold comes from labels (gold_crosslingual)."""
    global _HEADLINE_IDF
    import time

    from tools.title_cosine import build_idf

    rows = (await session.execute(
        text(
            f"""
            SELECT e.id, e.title
            FROM events e
            WHERE e.headline_by = 'prism' AND e.title <> '' AND e.merged_into IS NULL
              AND (CAST(:published_at AS timestamptz) IS NULL
                   OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
            ORDER BY e.id
            """
        ),
        {"published_at": published_at},
    )).all()
    if not rows:
        return None
    built_at, idf = _HEADLINE_IDF
    if not idf or time.monotonic() - built_at > HEADLINE_IDF_TTL_S:
        idf = build_idf([r.title for r in rows])
        _HEADLINE_IDF = (time.monotonic(), idf)
    best, score = headline_best(english_title, [(r.id, r.title) for r in rows], idf)
    if best is None or score < get_settings().prism_headline_tier_threshold:
        return None
    return Match(event_id=best, match_type="headline_xlang", match_score=score)


TITLE_COSINE_GATE: float | None = None


async def _match_by_entities(
    session: AsyncSession,
    entity_slugs: list[str],
    embedding: list[float],
    published_at,
    allow_single_actor: bool = True,
    title: str = "",
) -> Match | None:
    """Recent event within the looser embedding band that shares enough IDF-weighted
    canonical actors with this article — merges cross-language / translated retellings
    the near-dup threshold misses. Actors are weighted 1/df, so a shared national magnet
    counts for almost nothing (two unrelated events sharing only Modi/Congress won't
    merge) while a specific actor carries a same-development retelling. Requires >=2
    shared actors in the loose band, but only 1 when the embedding is itself near-dup
    (<=0.25) — two Hindi retellings of the same event that share only "Delhi Metro".
    Weak types (place/government) don't count."""
    vector_literal = "[" + ",".join(f"{v:.6f}" for v in embedding) + "]"
    result = await session.execute(
        text(
            f"""
            -- A folded spelling counts as its canonical actor: the fold moved
            -- every mention to the canonical and left the variant pointing at it.
            WITH named AS (
                SELECT DISTINCT COALESCE(v.merged_into, v.id) AS id FROM entities v WHERE v.slug = ANY(:slugs)
            ),
            ent_df AS (
                SELECT ent.id, count(DISTINCT ee.event_id)::float AS df
                FROM named n
                JOIN entities ent ON ent.id = n.id
                JOIN event_entities ee ON ee.entity_id = ent.id
                JOIN events ev ON ev.id = ee.event_id
                WHERE ent.entity_type = ANY(:types)
                  AND (CAST(:published_at AS timestamptz) IS NULL
                       OR ev.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
                GROUP BY ent.id
            )
            SELECT e.id,
                   sum(1.0 / d.df) AS idf,
                   (e.embedding <=> CAST(:vec AS vector)) AS dist
            FROM ent_df d
            -- The event's OWN cast: actors named by at least :min_articles of the
            -- articles it currently holds, rather than every actor it has ever
            -- absorbed. This is what stops a bad merge from widening the gate.
            JOIN (
                SELECT em.event_id, ae.entity_id
                FROM event_memberships em
                JOIN article_entities ae ON ae.article_id = em.article_id
                -- Only THIS article's actors can survive the join below
                -- (ee.entity_id = d.id), so restricting here is exactly
                -- equivalent: the aggregate is already grouped BY entity_id, and
                -- filtering rows by entity_id cannot change a count within a
                -- group keyed on it.
                --
                -- Without it Postgres has no parameterised path into the
                -- aggregate, so it materialises (event, entity) over the WHOLE
                -- corpus on every article that reaches this path — measured on
                -- production at 51,840 rows sorted with a 2,952 kB external merge
                -- to disk. 273.7ms -> 5.9ms, identical output.
                WHERE ae.entity_id IN (SELECT id FROM ent_df)
                GROUP BY em.event_id, ae.entity_id
                HAVING count(DISTINCT em.article_id) >= :min_articles
                    OR (SELECT count(*) FROM event_memberships m2
                        WHERE m2.event_id = em.event_id) < :min_articles
            ) ee ON ee.entity_id = d.id
            JOIN events e ON e.id = ee.event_id
            WHERE e.embedding IS NOT NULL
              AND (e.embedding <=> CAST(:vec AS vector)) <= :dist_threshold
              AND (CAST(:published_at AS timestamptz) IS NULL
                   OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
            GROUP BY e.id, e.embedding
            HAVING (
                       count(DISTINCT d.id) >= :min_shared
                       OR (count(DISTINCT d.id) >= 1
                           AND min(e.embedding <=> CAST(:vec AS vector)) <= :near_dist)
                   )
                   AND sum(1.0 / d.df) >= :min_idf
                   AND (max(1.0 / d.df) >= :min_top_idf
                        OR count(DISTINCT d.id) >= :broad_shared)
            ORDER BY idf DESC, dist ASC
            LIMIT 1
            """
        ),
        {
            "vec": vector_literal,
            "slugs": entity_slugs,
            "types": list(ENTITY_MATCH_TYPES),
            "min_articles": ENTITY_MATCH_MIN_ARTICLES,
            "min_idf": ENTITY_MATCH_MIN_IDF,
            "min_top_idf": ENTITY_MATCH_MIN_TOP_IDF,
            "broad_shared": ENTITY_MATCH_BROAD_SHARED,
            "dist_threshold": ENTITY_MATCH_LOOSE_DISTANCE,
            "min_shared": ENTITY_MATCH_MIN_SHARED,
            # -1 is unreachable for a cosine distance, so the single-actor
            # branch of the HAVING can never fire — >=2 shared actors becomes
            # the only way in.
            "near_dist": ENTITY_MATCH_NEAR_DISTANCE if allow_single_actor else -1.0,
            "published_at": published_at,
        },
    )
    row = result.first()
    if not row:
        return None
    if TITLE_COSINE_GATE is not None and title:
        from tools.title_cosine import cosine, load_idf

        cand = (await session.execute(
            text("SELECT title FROM events WHERE id = :i"), {"i": str(row.id)}
        )).scalar_one_or_none()
        if cand and cosine(title, cand, load_idf()) < TITLE_COSINE_GATE:
            return None
    return Match(event_id=row.id, match_type="entity_overlap", match_score=1.0 - float(row.dist))


# Headlines "agree" when this share of the article's title words appear in the
# founder's title. Measured on the 76 near-identical joins above: the same story
# re-filed or syndicated shares >= 0.3 (one Hindi pair at 0.22 is the exception
# and goes on down the cascade); all but 3 of 46 bio/navigation joins share less.
RELATED_TITLE_SHARE = 0.3


async def _boilerplate_body(session: AsyncSession, embedding: list[float], title: str, published_at) -> bool:
    """Whether the nearest in-window event has this article's body, word for
    word, under a headline this one does not share.

    The founder's own title, not the event's: the event title is Prism's English
    headline, and a Hindi article re-filed by its own site shares nothing with it.
    """
    max_dist = _scale().get("identical_body")
    if max_dist is None:
        return False
    vector_literal = "[" + ",".join(f"{v:.6f}" for v in embedding) + "]"
    row = (
        await session.execute(
            text(
                f"""
                SELECT e.id, (e.embedding <=> CAST(:vec AS vector)) AS dist,
                       (SELECT ri.title FROM event_memberships em
                        JOIN articles a ON a.id = em.article_id
                        JOIN raw_items ri ON ri.id = a.raw_item_id
                        WHERE em.event_id = e.id
                        ORDER BY (em.match_type = 'new_event') DESC, em.created_at, em.id
                        LIMIT 1) AS founder_title
                FROM events e
                WHERE e.embedding IS NOT NULL AND e.merged_into IS NULL
                  AND (e.embedding <=> CAST(:vec AS vector)) <= :identical
                  AND (CAST(:published_at AS timestamptz) IS NULL
                       OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
                ORDER BY dist ASC
                LIMIT 1
                """
            ),
            {"vec": vector_literal, "identical": max_dist, "published_at": published_at},
        )
    ).first()
    if row is None or not row.founder_title:
        return False
    share = title_share(title, row.founder_title)
    if share is None or share >= RELATED_TITLE_SHARE:
        return False
    logger.info("identical_body_refused event=%s dist=%.4f title_share=%.2f", row.id, row.dist, share)
    return True


async def _match_by_embedding(
    session: AsyncSession, embedding: list[float], published_at
) -> Match | None:
    vector_literal = "[" + ",".join(f"{v:.6f}" for v in embedding) + "]"
    result = await session.execute(
        text(
            f"""
            SELECT e.id, (e.embedding <=> CAST(:vec AS vector)) AS dist
            FROM events e
            WHERE e.embedding IS NOT NULL AND e.merged_into IS NULL
              AND (e.embedding <=> CAST(:vec AS vector)) <= :threshold
              AND (CAST(:published_at AS timestamptz) IS NULL
                   OR e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days')
            ORDER BY dist ASC
            LIMIT 1
            """
        ),
        {"vec": vector_literal, "threshold": EMBEDDING_DISTANCE_THRESHOLD, "published_at": published_at},
    )
    row = result.first()
    if row:
        return Match(
            event_id=row.id, match_type="embedding", match_score=1.0 - float(row.dist)
        )
    return None


GIST_CANDIDATES = 5
GIST_ANN = 200  # nearest in-window articles the index scan returns before grouping by record


async def _gist_candidates(
    session: AsyncSession, gist: list[float], published_at, *, among: list[uuid.UUID] | None = None,
) -> list[Candidate]:
    """In-window events by their nearest member article's gist: the nearest
    GIST_CANDIDATES inside the candidate floor or, given `among`, those events'
    own distances whatever they are.

    Candidates come from MEMBER articles, not a per-event average: an average
    drifts toward whatever a wrong merge brought in and then draws more of it —
    the feedback loop that grew one Kannada event to 139 articles."""
    params: dict = {"vec": "[" + ",".join(f"{v:.6f}" for v in gist) + "]"}
    if among is not None:
        rows = (
            await session.execute(
                text(
                    """
                    SELECT m.event_id, min(a.gist_embedding <=> CAST(:vec AS vector)) AS dist
                    FROM event_memberships m
                    JOIN articles a ON a.id = m.article_id
                    WHERE a.gist_embedding IS NOT NULL AND m.event_id = ANY(CAST(:among AS uuid[]))
                    GROUP BY m.event_id
                    ORDER BY dist, m.event_id
                    """
                ),
                params | {"among": [str(i) for i in among]},
            )
        ).all()
        return [Candidate(event_id=r.event_id, distance=float(r.dist)) for r in rows]
    max_dist = _scale().get("gist_candidate")
    if max_dist is None:
        return []
    # The nearest GIST_ANN articles in the window, by the HNSW index (iterative
    # scan: the window is applied inside the scan), then their records.
    await ann_scan(session)
    window = (f"AND a.created_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days'"
              if published_at is not None else "")
    event_window = (f"AND e.last_updated_at >= CAST(:published_at AS timestamptz) - interval '{TIME_WINDOW_DAYS} days'"
                    if published_at is not None else "")
    rows = (
        await session.execute(
            text(
                f"""
                WITH near AS MATERIALIZED (
                    SELECT a.id, a.gist_embedding <=> CAST(:vec AS vector) AS dist
                    FROM articles a
                    WHERE a.gist_embedding IS NOT NULL {window}
                    ORDER BY a.gist_embedding <=> CAST(:vec AS vector)
                    LIMIT :ann
                )
                SELECT m.event_id, min(near.dist) AS dist
                FROM near
                JOIN event_memberships m ON m.article_id = near.id
                JOIN events e ON e.id = m.event_id
                WHERE near.dist <= :max_dist {event_window}
                GROUP BY m.event_id
                ORDER BY dist, m.event_id
                LIMIT :k
                """
            ),
            params | {"published_at": published_at, "max_dist": max_dist, "k": GIST_CANDIDATES, "ann": GIST_ANN},
        )
    ).all()
    return [Candidate(event_id=r.event_id, distance=float(r.dist)) for r in rows]


# The proposals that still attach when Jev cannot answer.
UNJUDGED_FALLBACK = frozenset({"title_time", "headline_xlang"})


def _attaches(v: Verdict, proposed: set[uuid.UUID]) -> bool:
    """Jev's word on one candidate. A record a fuzzy tier proposed attaches from
    prism_proposal_verify_min, unless — under the gist floor — Jev also calls the
    article a later development of it: then it founds its own record, linked
    back. A record only the gist found needs prism_event_verify_min."""
    settings = get_settings()
    if v.same >= settings.prism_event_verify_min:
        return True
    if v.candidate.event_id not in proposed:
        return False
    return v.same >= settings.prism_proposal_verify_min and (v.follows or 0.0) < settings.prism_follow_up_min


async def _verified(
    session: AsyncSession, proposals: list[Match], gist: list[float] | None, block: str | None,
    published_at, article_id: uuid.UUID | None,
) -> Match | None:
    """Mode `confirm`: the fuzzy tiers' proposals and the gist candidates, judged
    in one Jev call on the same happening AND on being a later development
    (correlation/verify.SAME_STORY). An attach needs Jev's word; a proposal it
    refuses leaves the article to found its own record, and the follow-up answer
    stays in event_match_verdicts for the consumer to link (_link_follow_up).

    When Jev cannot answer (an outage, a timeout, no text to judge), a title
    proposal attaches as it did before this mode (92% the same happening) — a
    missed judgement must not turn every retelling into a duplicate record —
    but the embedding and entity tiers' (76%, 44%) do not: a new record is the
    cheaper mistake, and the record merge folds it later."""
    first = next((p for p in proposals if p.match_type in UNJUDGED_FALLBACK), None)
    if not block or article_id is None:
        return first
    proposed = list(dict.fromkeys(p.event_id for p in proposals))
    near = await _gist_candidates(session, gist, published_at) if gist is not None else []
    known = {c.event_id: c for c in near}
    if gist is not None and proposed:
        known |= {c.event_id: c for c in await _gist_candidates(session, gist, published_at, among=proposed)}
    candidates = [known.get(e, Candidate(event_id=e, distance=None)) for e in proposed]
    candidates += [c for c in near if c.event_id not in set(proposed)]
    if not candidates:
        return None
    blocks = await event_blocks(session, [c.event_id for c in candidates], near=gist)
    try:
        verdicts, model, _ = await judge_story(article_id=article_id, block=block, candidates=candidates, blocks=blocks)
    except Exception as exc:  # noqa: BLE001 — see the docstring: the old tiers' answer stands
        logger.warning("event_confirm_failed article=%s error=%s", article_id, str(exc)[:160])
        return first
    await record(session, article_id=article_id, scored=verdicts, model=model, mode="confirm")
    if not verdicts:
        return first
    passing = [v for v in verdicts if _attaches(v, set(proposed))]
    if not passing:
        return await _escalated(session, max(verdicts, key=lambda v: v.same), block, article_id)
    best = max(passing, key=lambda v: v.same)
    tier = next((p.match_type for p in proposals if p.event_id == best.candidate.event_id), "verified")
    return Match(event_id=best.candidate.event_id, match_type=tier, match_score=best.same)


async def _escalated(session: AsyncSession, best: Verdict, block: str, article_id: uuid.UUID) -> Match | None:
    """The best refused candidate, read again on both opening texts when its
    first reading reached the escalate floor (prism_event_escalate, see config).
    A failure or a missing text founds the article's own record, as before."""
    settings = get_settings()
    mode = settings.prism_event_escalate
    if mode not in ("shadow", "live") or best.same < settings.prism_event_escalate_floor:
        return None
    event_id = best.candidate.event_id
    blocks = await lede_blocks(session, block, article_id, event_id)
    if blocks is None:
        return None
    try:
        same, follows, _, _ = await judge_ledes(article_id=article_id, report=blocks[0], record=blocks[1])
    except Exception as exc:  # noqa: BLE001 — an unread second reading leaves the article its own record
        logger.warning("event_escalate_failed article=%s error=%s", article_id, str(exc)[:160])
        return None
    await record_ledes(session, article_id=article_id, event_id=event_id, same=same, follows=follows)
    if same < settings.prism_event_escalate_min:  # the lower of two readings, one in each order
        return None
    if mode == "shadow":
        logger.info("event_escalate_shadow article=%s would_match=%s lede_noul=%.3f", article_id, event_id, same)
        return None
    return Match(event_id=event_id, match_type="escalated", match_score=same)


async def _match_by_gist_verified(
    session: AsyncSession, gist: list[float], block: str, published_at, article_id: uuid.UUID
) -> Match | None:
    """The in-window events whose nearest member article's gist is within the
    candidate floor, up to five, judged in one Jev call against each event's
    founding headline and summary. `shadow` asks and records but never attaches.
    The judge reads the founder's text, which never moves."""
    settings = get_settings()
    mode = settings.prism_event_verify
    if mode not in ("shadow", "live"):
        return None
    candidates = await _gist_candidates(session, gist, published_at)
    if not candidates:
        return None
    blocks = await event_blocks(session, [c.event_id for c in candidates])
    # Only the network call falls back. A database error inside this try would
    # be swallowed as "no match" with the transaction already aborted, and the
    # attach that follows would fail on it — so reads and writes stay outside.
    try:
        scored, model, _ = await judge(article_id=article_id, block=block, candidates=candidates, blocks=blocks)
    except Exception as exc:  # noqa: BLE001 — an unjudged article founds its own event, as it did before this tier
        logger.warning("event_verify_failed article=%s error=%s", article_id, str(exc)[:160])
        return None
    await record(session, article_id=article_id, scored=scored, model=model, mode=mode)
    if not scored:
        return None
    best, p = max(scored, key=lambda s: s[1])
    if p < settings.prism_event_verify_min:
        return None
    if mode == "shadow":
        logger.info("event_verify_shadow article=%s would_match=%s noul=%.3f dist=%.4f",
                    article_id, best.event_id, p, best.distance)
        return None
    return Match(event_id=best.event_id, match_type="verified", match_score=p)
