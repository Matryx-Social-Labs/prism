"""The verified matching tier's judge: does this article report the same happening
as one of these events? One Jev call reads the article and up to five candidate
events; its answers are kept in event_match_verdicts.

WHY A JUDGE AND NOT A THRESHOLD. Measured 2026-09-25 on three labelled sets
(tools/audit_event_dups, docs/CANONICALIZATION.md): similarity finds the
duplicates but cannot be trusted to merge them. Templated local news — two
cooperative societies' annual results, two districts' Lok Adalats, "rain in
Karnataka" and "rain in Kerala" — sits at cosine 0.93–0.97 on every signal, and
no cut clears those without discarding most true duplicates. Jev reads both texts:

    same-happening AUC      hard same-language   cross-language   July gold
    gist embedding alone         0.913               0.992          0.940
    Jev on headline+summary      0.993               0.985          0.964
    Jev + brief / + body         no gain (0.990/0.993, 0.985/0.983, 0.964/0.952)

At 0.85 Jev held precision 1.00 on the hard set and 20 of 20 on a random sample
of a week of production pairs. Batched (one call, several candidates) scored the
same as pairwise (AUC 0.988 vs 0.987), so an article costs one call: about
$0.00005 and 250 ms.

WHAT IT IS ASKED AGAINST. The event's founding headline and summary, which never
change (correlation/consumer.canonical_title) — so an article is judged against
the happening the event was founded on, not against whatever it has since
absorbed. Linking pairs transitively instead chained a week of Trump–Xi coverage
into one 46-event group; judged against a fixed founder, there is no chain.

The question names the traps literally because Jev is literal: a different
figure is still the same happening (the reports gave Mushtaq Khan's age as 56,
67, 75 and 76), a reaction or a follow-up is not (it joins at the story layer).
"""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from common import timings
from common.config import get_settings
from common.decisions import Choice, ChoiceAnswer, Noul, NoulAnswer, decide
from common.logging import get_logger

logger = get_logger(__name__)

# Jev runs under correlation's match-or-create lock, so it gets a hard ceiling:
# decide() retries and waits out quota pauses, and none of that may hold ingest.
# A timeout is a "no" — the article founds its own event, as it does today.
VERIFY_TIMEOUT_S = 6.0

SAME_HAPPENING = (
    "{a} and {b} report the same real-world happening: the same incident, death, match or race, ruling, "
    "announcement, deal, statement or protest, even when one adds details, gives different figures, is written later "
    "or in another language. They do NOT if one is a follow-up or reaction to the other, an earlier or later stage of "
    "it (a forecast and the storm's aftermath, a semifinal and the final), a different person's statement on the same "
    "issue, or another instance of a recurring kind (another cooperative society's results, another district's Lok "
    "Adalat, another day's prices or weather)"
)

# Asked beside SAME_HAPPENING when the other tiers only propose (mode "confirm"):
# an article that is not the same happening but a later development of it founds
# its own record, linked to this one as a follow-up. Measured 2026-09-29 on 60
# production attaches judged not-the-same-happening: every pair at >= 0.85 read
# as a real follow-up (a Supreme Court ruling upholding a High Court's, a player
# declared fit after the injury, the accused produced in court); below 0.5 they
# were different matters (another meeting, another semifinal).
SAME_STORY = (
    "{a} reports a later development of the specific happening in {b}: a follow-up, consequence, official "
    "response or reaction to it, or a later stage of the same case, dispute, investigation, contest or disaster (the "
    "probe after a death, the verdict after a trial, the final after the semifinal, protests over a decision). Not when "
    "they only share a topic, a place, a person or an organisation in different matters"
)


# The story layer (correlation/stories.py): is a record part of a story? Asked
# against the story's founding report (or a running story's scope), its latest
# report and its two members nearest the record. "Another event in the same
# ongoing war ... tournament" is what holds a running story together; the
# exclusions are the same-topic-different-event merges measured 2026-09-09
# (two CVEs, two diseases, two seizures). Prototype 2026-10-01: attach precision
# 0.92-0.97 at 0.70 on 60 read.
PART_OF_STORY = (
    "{a} reports a development in the same specific developing news story as {b}: the same happening, or a "
    "follow-up, consequence, official response, reaction, investigation, court stage or later stage of it, or another "
    "event in the same specific ongoing war, conflict, crisis, dispute, case, campaign, tournament or disaster. Not when "
    "they only share a country, region, party, person, organisation, sector or topic in different matters (two "
    "different crimes, two different court cases, two different bills, another company's results, another day's prices "
    "or weather)"
)

# What kind of development a record is within its story — a fixed list, so a
# story's facets are counted and named the same way on every story. Read on the
# Flydubai story (103 records): event 13, investigation 12, response 9, people 19,
# reactions 42, politics 7.
FACETS = {
    "event": "the main happening itself: what took place (the incident, attack, match, ruling, announcement, deal) "
             "and its immediate facts",
    "investigation": "investigation, arrest, charges, court proceedings or official findings about it",
    "response": "an official or institutional action in response: a government, regulator, company or army decides, "
                "suspends, orders, reviews or retaliates",
    "diplomacy": "talks, proposals, negotiations, warnings or statements between countries or parties",
    "people": "the people involved: victims, survivors, heroes, families, their condition, recovery or life story",
    "reactions": "praise, condemnation, tributes, honours, prayers or other reactions by leaders, public figures or "
                 "the public",
    "politics": "political attacks, blame or use of it by parties and politicians",
    "impact": "consequences for markets, prices, travel, business, supply or daily life",
    "explainer": "background, analysis, explainer or profile, no new development",
}


@dataclass(frozen=True)
class Candidate:
    event_id: uuid.UUID
    distance: float | None  # nearest member article's gist, cosine distance; None when proposed without one


@dataclass(frozen=True)
class Verdict:
    candidate: Candidate
    same: float  # the same happening
    follows: float | None = None  # a later development of it (SAME_STORY); None when not asked


def gist_text(shared: dict, raw_title: str) -> str | None:
    """What the gist embeds: the extractor's headline and one-line summary, in
    English whatever the article's language. None when the extractor wrote
    neither — a raw title alone is not a gist."""
    headline = (shared.get("headline") or "").strip()
    summary = (shared.get("headline_summary") or "").strip()
    if not summary:
        return None
    return f"{headline or raw_title}. {summary}"


def article_block(*, source: str, published_at, headline: str, summary: str) -> str:
    when = published_at.strftime("%Y-%m-%d %H:%M") if published_at else "unknown"
    return f"Published {when} by {source}.\nHeadline: {headline}\nSummary: {summary}"


def event_block(title: str, summary: str | None, first_seen_at) -> str:
    return f"First reported {first_seen_at:%Y-%m-%d %H:%M}.\nHeadline: {title}\nSummary: {summary or ''}"


# With `near`, a record is read as it stands, not only as founded: its founding
# headline and summary, then up to this many CONFIRMED members' headlines — the
# ones nearest the incoming article's gist. On the 292 labelled attach pairs
# (2026-10-01) recall at the 0.65 proposal floor rose 0.727 -> 0.770 at the same
# precision (0.975 -> 0.976); one Gujarat award in five records scored 0.70-0.79
# against founders that each told a different facet of the story.
MEMBER_LINES = 2


def _with_members(block: str, headlines: list[str] | None) -> str:
    return block + "".join(f"\nAlso reported as: {h}" for h in headlines or [])


async def event_blocks(
    session: AsyncSession, ids: list[uuid.UUID], *, near: list[float] | None = None
) -> dict[uuid.UUID, str]:
    """Each candidate's FOUNDING headline and summary — what the judge reads —
    and, given the article's gist, the headlines of its confirmed members nearest
    it. Confirmed: the exact tiers and the verified tier, or a verdict at the
    proposal floor; an unjudged fuzzy attach (before confirm mode) is never shown,
    so a member swept in by shared names cannot pull the next one in."""
    if near is None:
        rows = (
            await session.execute(
                text("SELECT id, title, summary, first_seen_at FROM events WHERE id = ANY(CAST(:ids AS uuid[]))"),
                {"ids": [str(i) for i in ids]},
            )
        ).all()
        return {r.id: event_block(r.title, r.summary, r.first_seen_at) for r in rows}
    rows = (
        await session.execute(
            text(
                """
                SELECT e.id, e.title, e.summary, e.first_seen_at, mates.headlines
                FROM events e
                LEFT JOIN LATERAL (
                    SELECT array_agg(t.hl) AS headlines FROM (
                        SELECT coalesce(en.shared_fields->>'headline', ri.title) AS hl
                        FROM event_memberships m
                        JOIN articles x ON x.id = m.article_id
                        JOIN raw_items ri ON ri.id = x.raw_item_id
                        JOIN enrichments en ON en.article_id = x.id
                        WHERE m.event_id = e.id AND m.match_type <> 'new_event' AND x.gist_embedding IS NOT NULL
                          AND (m.match_type IN ('verified', 'cve_id', 'url_exact') OR EXISTS (
                               SELECT 1 FROM event_match_verdicts v
                               WHERE v.article_id = m.article_id AND v.event_id = m.event_id AND v.noul >= :floor))
                        ORDER BY x.gist_embedding <=> CAST(:near AS vector)
                        LIMIT :n
                    ) t
                ) mates ON true
                WHERE e.id = ANY(CAST(:ids AS uuid[]))
                """
            ),
            {"ids": [str(i) for i in ids], "near": "[" + ",".join(f"{x:.7f}" for x in near) + "]",
             "floor": get_settings().prism_proposal_verify_min, "n": MEMBER_LINES},
        )
    ).all()
    return {r.id: _with_members(event_block(r.title, r.summary, r.first_seen_at), r.headlines) for r in rows}


async def judge(
    *, article_id: uuid.UUID, block: str, candidates: list[Candidate], blocks: dict[uuid.UUID, str]
) -> tuple[list[tuple[Candidate, float]], str, float]:
    """Jev's probability, per candidate, that the article reports the event's
    happening, the model that answered, and what the call cost (USD). The network
    call only — no database: a Jev failure or timeout raises, and the caller
    treats that as no match, which is only safe because nothing here can leave
    the transaction aborted."""
    verdicts, model, cost = await judge_story(
        article_id=article_id, block=block, candidates=candidates, blocks=blocks, follows=False
    )
    return [(v.candidate, v.same) for v in verdicts], model, cost


async def judge_story(
    *, article_id: uuid.UUID, block: str, candidates: list[Candidate], blocks: dict[uuid.UUID, str],
    follows: bool = True,
) -> tuple[list[Verdict], str, float]:
    """judge(), asking also whether the article is a later development of each
    event (SAME_STORY) — one call either way. Network only, as judge()."""
    asked = [c for c in candidates if c.event_id in blocks]
    if not asked:
        return [], "", 0.0
    state = {"ARTICLE": block, **{f"EVENT_{k}": blocks[c.event_id] for k, c in enumerate(asked, 1)}}
    questions = {f"same_{k}": Noul(instructions=SAME_HAPPENING.format(a="ARTICLE", b=f"EVENT_{k}"))
                 for k in range(1, len(asked) + 1)}
    if follows:
        questions |= {f"story_{k}": Noul(instructions=SAME_STORY.format(a="ARTICLE", b=f"EVENT_{k}"))
                      for k in range(1, len(asked) + 1)}
    # Wall time, quota waits and the timeout included: it is what the match lock holds.
    async with timings.timed("jev.story-verify" if follows else "jev.event-verify"):
        d = await asyncio.wait_for(
            decide(state, questions, trace_name="event-verify",
                   metadata={"stage": "correlation", "article_id": str(article_id)}),
            VERIFY_TIMEOUT_S,
        )
    verdicts = []
    for k, c in enumerate(asked, 1):
        same = d.answers[f"same_{k}"]
        assert isinstance(same, NoulAnswer)
        story = d.answers.get(f"story_{k}") if follows else None
        verdicts.append(Verdict(c, same.noul, story.noul if isinstance(story, NoulAnswer) else None))
    return verdicts, d.model or get_settings().prism_model_decide, d.usage.cost


# Filtered nearest-neighbour search over articles.gist_embedding (HNSW). pgvector
# applies a WHERE after the index scan unless iterative scanning is on: a 14-day
# window would otherwise cut the scan's quota down to whatever happened to be in
# it. relaxed_order lets the index keep going until LIMIT rows pass the filter;
# callers re-sort by distance. For the rest of the caller's transaction.
async def ann_scan(session: AsyncSession) -> None:
    await session.execute(text("SET LOCAL hnsw.iterative_scan = relaxed_order"))
    await session.execute(text("SET LOCAL hnsw.ef_search = 100"))


# The second reading (2026-10-01): the band's paraphrases are told apart on the
# reports' own opening text, which the headline-and-summary reading never sees.
LEDE_CHARS = 600


async def lede_blocks(session: AsyncSession, block: str, article_id: uuid.UUID,
                      event_id: uuid.UUID) -> tuple[str, str] | None:
    """The article's block and the record's founding block, each with its
    report's opening text. None when either article has no text."""
    row = (
        await session.execute(
            text(
                """
                SELECT e.title, e.summary, coalesce(e.first_published_at, e.first_seen_at) AS first_at,
                       (SELECT left(a.clean_text, :n) FROM articles a WHERE a.id = :a) AS a_lede,
                       (SELECT left(x.clean_text, :n) FROM event_memberships m JOIN articles x ON x.id = m.article_id
                        WHERE m.event_id = e.id AND m.match_type = 'new_event' LIMIT 1) AS e_lede
                FROM events e WHERE e.id = :e
                """
            ),
            {"a": str(article_id), "e": str(event_id), "n": LEDE_CHARS},
        )
    ).one_or_none()
    if row is None or not row.a_lede or not row.e_lede:
        return None
    opening = lambda t: "\nOpening text: " + " ".join(t.split())  # noqa: E731
    return block + opening(row.a_lede), event_block(row.title, row.summary, row.first_at) + opening(row.e_lede)


# Which of three the two reports are, asked once in each order (ComEM, COLING'25:
# the answer depends on which text the judge reads first). On 160 band pairs
# labelled by a model session (2026-10-01; SILVER, 147 decided), p(same) >= 0.80
# in both orders took 62% of the duplicates at 65/67; two yes/no questions in one
# order, 49% at 0.98. Silver labels, so not a measured precision: the band row of
# `make eval` replays it.
RELATION = {
    "same": "both report the same real-world happening: the same incident, death, match, ruling, announcement, deal, "
            "statement, protest or release, even with different details, figures, wording, language or a later write-up",
    "follow_up": "one is a later development of the other: a reaction, praise or condemnation by someone, an "
                 "investigation, arrest, charge or court step, a later stage (preview vs the event, semifinal vs final), "
                 "or an analysis or profile written about it",
    "different": "different happenings: another instance of a recurring kind (another day's prices or weather, another "
                 "district's or company's similar news), a different person's statement on the same issue, a different case",
}


async def _relation(report_a: str, report_b: str, article_id: uuid.UUID) -> tuple[float, float, str, float]:
    d = await decide({"REPORT_A": report_a, "REPORT_B": report_b},
                     {"relation": Choice(instructions="How are REPORT_A and REPORT_B related?", criteria=RELATION)},
                     trace_name="event-escalate", metadata={"stage": "correlation", "article_id": str(article_id)})
    a = d.answers["relation"]
    assert isinstance(a, ChoiceAnswer)
    probs = a.probabilities or {a.choice: a.confidence}
    return probs.get("same", 0.0), probs.get("follow_up", 0.0), d.model or get_settings().prism_model_decide, d.usage.cost


async def judge_ledes(*, article_id: uuid.UUID, report: str, record: str) -> tuple[float, float, str, float]:
    """(p same, p later development) on the opening texts: the lower "same" and
    the higher "later development" of two readings, one in each order. Network
    only, as judge(); a failure in either raises for the caller."""
    async with timings.timed("jev.event-escalate"):
        (s1, f1, model, c1), (s2, f2, _, c2) = await asyncio.wait_for(
            asyncio.gather(_relation(report, record, article_id), _relation(record, report, article_id)),
            VERIFY_TIMEOUT_S,
        )
    await timings.count("escalate.read")  # both orders answered: a failed reading raised above
    attach = get_settings().prism_event_escalate_min
    if (s1 >= attach) != (s2 >= attach):  # the orders fall either side of the attach line
        await timings.count("escalate.order_split")
    return min(s1, s2), max(f1, f2), model, c1 + c2


async def record_ledes(session: AsyncSession, *, article_id: uuid.UUID, event_id: uuid.UUID,
                       same: float, follows: float) -> None:
    await session.execute(
        text("UPDATE event_match_verdicts SET lede_noul = :n, lede_story_noul = :s "
             "WHERE article_id = :a AND event_id = :e"),
        {"n": same, "s": follows, "a": str(article_id), "e": str(event_id)},
    )


async def record(
    session: AsyncSession, *, article_id: uuid.UUID, scored: list[tuple[Candidate, float]] | list[Verdict],
    model: str, mode: str,
) -> None:
    """Every answer, matched or not, into event_match_verdicts — the audit trail
    and the replay cache. A failure here is a database failure and propagates."""
    if not scored:
        return
    verdicts = [v if isinstance(v, Verdict) else Verdict(v[0], v[1]) for v in scored]
    rows = [{"a": str(article_id), "e": str(v.candidate.event_id), "n": v.same, "s": v.follows,
             "d": v.candidate.distance, "m": model, "mode": mode} for v in verdicts]
    if all(v.follows is None for v in verdicts):
        # The pre-0.0.118 shape: a worker on this code must not need story_noul
        # until the API has migrated (review, 2026-09-29).
        sql = ("INSERT INTO event_match_verdicts (article_id, event_id, noul, gist_distance, model, mode) "
               "VALUES (:a, :e, :n, :d, :m, :mode) "
               "ON CONFLICT (article_id, event_id) DO UPDATE SET noul = EXCLUDED.noul, model = EXCLUDED.model, "
               "mode = EXCLUDED.mode")
    else:
        sql = ("INSERT INTO event_match_verdicts (article_id, event_id, noul, story_noul, gist_distance, model, mode) "
               "VALUES (:a, :e, :n, :s, :d, :m, :mode) "
               "ON CONFLICT (article_id, event_id) DO UPDATE SET noul = EXCLUDED.noul, story_noul = EXCLUDED.story_noul, "
               "model = EXCLUDED.model, mode = EXCLUDED.mode")
    await session.execute(text(sql), rows)  # executemany — one round trip
