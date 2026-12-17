"""One text, many outlets (T-014): is this article another outlet's copy of a text Prism already read?

Pure functions, and `candidate_heads`, the one query. The caller strips the dateline,
shingles the text, and hands `pick_origin` the roots (articles with no origin of their
own) the query found, shingled by `shingled` once its session is closed.
"""

import asyncio
import re
import uuid
from datetime import datetime
from typing import NamedTuple

from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from common.text import _words

MIN_SHINGLES = 40  # both sides, after stripping: shorter texts are never compared
# On cont_dup, the share of the NEW text found in the root. Set by the labelled draw of 2026-12-16
# (docs/ML-EVALUATION.md, "Origin detection"): English only; a held-out read of shadow detections must confirm it before any count uses an origin.
ORIGIN_MIN_CONTAINMENT = 0.7
# The languages whose copies fold into their root's account. The copy bar is labelled for English only; a language
# joins only when its own held-out read has passed (orchestrator's ruling 2026-12-17). Any other, or NULL, counts itself.
ORIGIN_COUNT_LANGUAGES = frozenset({"en"})
SHINGLE_WORDS = 5
DATELINE_MAX_CHARS = 120
CANDIDATE_WINDOW_HOURS = 48
CANDIDATE_MIN_TITLE_SIMILARITY = 0.3  # pg_trgm similarity()
CANDIDATE_LIMIT = 50

# A wire's tag as printed, casefolded, to its canonical name. भाषा is PTI's Hindi
# service, वार्ता UNI's.
_WIRES = {
    "pti": "PTI",
    "ani": "ANI",
    "ians": "IANS",
    "uni": "UNI",
    "reuters": "Reuters",
    "afp": "AFP",
    "भाषा": "PTI",
    "आईएएनएस": "IANS",
    "वार्ता": "UNI",
}
_AUTHORS = {
    **_WIRES,
    "press trust of india": "PTI",
    "asian news international": "ANI",
    "indo asian news service": "IANS",
    "united news of india": "UNI",
    "agence france presse": "AFP",
}
_TAG = "|".join(map(re.escape, _WIRES))
# A dateline's shape: a place, a comma and a date with a digit ("NEW DELHI, Dec 15 (PTI)"),
# or any short lead whose tag a separator follows ("Chennai (PTI):"). A sentence that
# names the wire ("The Press Trust of India (PTI) said") is neither.
_DATELINE = re.compile(
    rf"^\s*(?:[^\n,]{{1,60}},[^\n,(]{{0,30}}\d[^\n,(]{{0,30}}?"
    rf"|[^\n]{{0,{DATELINE_MAX_CHARS}}}?(?=\((?:{_TAG})\)\s*[-–—:।]))"
    rf"\s*\(({_TAG})\)\s*[-–—:।]?\s*",
    re.I,
)
_INITIALS = re.compile(r"\s(?:PTI|ANI|IANS|UNI)(?:\s+[A-Z]{2,4}){1,4}\s*$")


class Candidate(NamedTuple):
    id: uuid.UUID
    fetched_at: datetime
    shingles: set[str]


def strip_dateline(text: str) -> str:
    """The text less a leading wire dateline ("NEW DELHI, Dec 15 (PTI)") and a trailing
    editor-initials line ("PTI ABC XYZ")."""
    return _INITIALS.sub("", _DATELINE.sub("", text, count=1)).strip()


def wire_of(text: str, author: object = None) -> str | None:
    """The wire's canonical name from the text's dateline, else from the page author
    (page meta: not always a string)."""
    if m := _DATELINE.match(text):
        return _WIRES[m.group(1).casefold()]
    padded = f" {' '.join(_words(author if isinstance(author, str) else ''))} "
    return next((wire for name, wire in _AUTHORS.items() if f" {name} " in padded), None)


def shingles(text: str) -> set[str]:
    """Word 5-grams. Digits stay, so two market tables with different numbers differ."""
    words = _words(text)
    return {" ".join(words[i : i + SHINGLE_WORDS]) for i in range(len(words) - SHINGLE_WORDS + 1)}


def coverage(a: set[str], b: set[str]) -> tuple[float, float]:
    """(share of a found in b, share of b found in a)."""
    shared = len(a & b)
    return (shared / len(a) if a else 0.0, shared / len(b) if b else 0.0)


def pick_origin(own: set[str], candidates: list[Candidate]) -> Candidate | None:
    """The first-read root (fetched_at, then id) whose text holds this one (cont_dup:
    |own ∩ root| / |own|) at or above the bar, or None. Over the shorter text instead,
    a long story that quotes a short flash would count as the flash's copy.
    Not published time: that is what the publisher claims, not what Prism saw."""
    if len(own) < MIN_SHINGLES:
        return None
    matches = [
        c
        for c in candidates
        if len(c.shingles) >= MIN_SHINGLES
        and coverage(own, c.shingles)[0] >= ORIGIN_MIN_CONTAINMENT
    ]
    return min(matches, key=lambda c: (c.fetched_at, c.id), default=None)


def independent_count(members: list[tuple[uuid.UUID, uuid.UUID | None, str | None, str]]) -> int:
    """A record's accounts, from its members' (article id, origin id, language, masthead).
    A trusted-language copy and its root are one account, keyed by the root ARTICLE: keyed by
    the root's masthead, a masthead that ran the wire first and its own story would be one.
    Every other member is its masthead. Capped at the outlets: a root need not be a member."""
    folded = [(art, origin if language in ORIGIN_COUNT_LANGUAGES else None, masthead)
              for art, origin, language, masthead in members]
    copied = {origin for _, origin, _ in folded if origin}
    accounts = {origin or (art if art in copied else masthead) for art, origin, masthead in folded}
    return min(len(accounts), len({masthead for *_, masthead in folded}))


# The window is joined first and MATERIALIZED: similarity() is priced like `=` with a
# 1/3 default selectivity, so a flat join let the planner score every raw_item ever
# ingested. The text is read only for the rows that survive the limit.
# A same-publisher root is allowed on purpose: a refile is one text, and the count keys a copy by its root article,
# not its masthead (independent_count). Labels are drawn cross-publisher only.
_CANDIDATES = """
WITH w AS MATERIALIZED (
    SELECT a.id, a.fetched_at, ri.title
    FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id
    WHERE {window}
      AND a.raw_item_id <> :rid
      AND a.word_count >= :min_words
), top AS (
    SELECT id, fetched_at, similarity(title, :title) AS sim
    FROM w
    WHERE similarity(title, :title) >= :min_sim
    ORDER BY sim DESC, fetched_at, id
    LIMIT :limit
)
SELECT top.id, top.fetched_at, left(a.clean_text, :chars) AS head, top.sim
FROM top JOIN articles a ON a.id = top.id
ORDER BY top.sim DESC, top.fetched_at, top.id
"""
_WINDOW_NOW = "a.fetched_at >= now() - make_interval(hours => :hours) AND a.origin_id IS NULL"
_WINDOW_AS_OF = "a.fetched_at >= CAST(:as_of AS timestamptz) - make_interval(hours => :hours) AND a.fetched_at < :as_of"


async def candidate_heads(
    session: AsyncSession,
    raw_item_id: uuid.UUID,
    title: str,
    chars: int,
    as_of: datetime | None = None,
) -> list:
    """Roots read in the last 48 h whose title is like this one. Best title first, so
    the closest match survives the limit. `chars` bounds the text the way the caller
    bounds its own. ix_articles_fetched_at serves the window; its titles are compared row by row.

    `as_of` (tools/gold_origin): the 48 h read before that time instead, roots or not —
    which were roots then is unknown, and no origin_id need exist where it samples."""
    rows = await session.execute(
        sa_text(_CANDIDATES.format(window=_WINDOW_NOW if as_of is None else _WINDOW_AS_OF)),
        {
            "chars": chars,
            "title": title,
            "hours": CANDIDATE_WINDOW_HOURS,
            "rid": raw_item_id,
            # A lower bound: 40 shingles need 44 words, and split() can count fewer words than _words.
            "min_words": MIN_SHINGLES,
            "min_sim": CANDIDATE_MIN_TITLE_SIMILARITY,
            "limit": CANDIDATE_LIMIT,
            **({} if as_of is None else {"as_of": as_of}),
        },
    )
    return rows.all()


async def shingled(heads: list) -> list[Candidate]:
    """Off the event loop, and outside the session: 50 texts of 12,000 chars measured ~67 ms."""
    return await asyncio.to_thread(
        lambda: [Candidate(r.id, r.fetched_at, shingles(strip_dateline(r.head))) for r in heads]
    )


async def find_candidates(
    session: AsyncSession, raw_item_id: uuid.UUID, title: str, chars: int, as_of: datetime | None = None
) -> list[Candidate]:
    """candidate_heads, shingled (tools/gold_origin, tests: no pooled session to free)."""
    return await shingled(await candidate_heads(session, raw_item_id, title, chars, as_of))
