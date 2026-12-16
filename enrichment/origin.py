"""One text, many outlets (T-014): is this article another outlet's copy of a text Prism already read?

Pure functions, and `find_candidates`, the one query. The caller strips the dateline,
shingles the text, and hands `pick_origin` the roots (articles with no origin of their
own) the query found.
"""

import re
import uuid
from datetime import datetime
from typing import NamedTuple

from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from common.text import _words

MIN_SHINGLES = 40  # both sides, after stripping: shorter texts are never compared
# On cont_dup, the share of the NEW text found in the root. A starting value: the labelled set fixes it.
ORIGIN_MIN_CONTAINMENT = 0.8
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
_DATELINE = re.compile(rf"^\s*[^\n]{{0,{DATELINE_MAX_CHARS}}}?\(({_TAG})\)\s*[-–—:।]?\s*", re.I)
_INITIALS = re.compile(r"\s(?:PTI|ANI|IANS|UNI)(?:\s+[A-Z]{2,4}){1,4}\s*$")


class Candidate(NamedTuple):
    id: uuid.UUID
    fetched_at: datetime
    shingles: set[str]


def strip_dateline(text: str) -> str:
    """The text less a leading wire dateline ("NEW DELHI, Dec 15 (PTI)") and a trailing
    editor-initials line ("PTI ABC XYZ")."""
    return _INITIALS.sub("", _DATELINE.sub("", text, count=1)).strip()


def wire_of(text: str, author: str | None = None) -> str | None:
    """The wire's canonical name from the text's dateline, else from the page author."""
    if m := _DATELINE.match(text):
        return _WIRES[m.group(1).casefold()]
    padded = f" {' '.join(_words(author or ''))} "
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


async def find_candidates(
    session: AsyncSession,
    raw_item_id: uuid.UUID,
    title: str,
    wire: str | None,
    chars: int,
    as_of: datetime | None = None,
) -> list[Candidate]:
    """Roots read in the last 48 h whose title is like this one, or, when this article
    carries a wire, whose text opens on that same wire's dateline. Best title first, so
    the closest match survives the limit. `chars` bounds the text the way the caller
    bounds its own. A scan of ~48 h of articles: no index on article titles or time.

    `as_of` (tools/gold_origin): the 48 h read before that time instead, roots or not —
    which were roots then is unknown, and no origin_id need exist where it samples."""
    tags = "|".join(tag for tag, name in _WIRES.items() if name == wire)
    window = (
        "a.fetched_at >= now() - make_interval(hours => :hours) AND a.origin_id IS NULL"
        if as_of is None
        else "a.fetched_at >= CAST(:as_of AS timestamptz) - make_interval(hours => :hours) AND a.fetched_at < :as_of"
    )
    rows = await session.execute(
        sa_text(
            f"""
            SELECT a.id, a.fetched_at, left(a.clean_text, :chars) AS head,
                   similarity(ri.title, :title) AS sim
            FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id
            WHERE {window}
              AND a.raw_item_id <> :rid
              AND a.word_count >= :min_words
              AND (similarity(ri.title, :title) >= :min_sim OR a.clean_text ~* :wire_head)
            ORDER BY sim DESC, a.fetched_at, a.id
            LIMIT :limit
            """
        ),
        {
            "chars": chars,
            "title": title,
            "hours": CANDIDATE_WINDOW_HOURS,
            "rid": raw_item_id,
            # A lower bound: 40 shingles need 44 words, and split() can count fewer words than _words.
            "min_words": MIN_SHINGLES,
            "min_sim": CANDIDATE_MIN_TITLE_SIMILARITY,
            # NULL when this article carries no wire: the OR is then never true on the head.
            "wire_head": rf"^\s*[^\n]{{0,{DATELINE_MAX_CHARS}}}\((?:{tags})\)" if tags else None,
            "limit": CANDIDATE_LIMIT,
            **({} if as_of is None else {"as_of": as_of}),
        },
    )
    return [Candidate(r.id, r.fetched_at, shingles(strip_dateline(r.head))) for r in rows]
