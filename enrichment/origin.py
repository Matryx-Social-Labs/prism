"""One text, many outlets (T-014): is this article another outlet's copy of a text Prism already read?

Pure functions, no database. The caller strips the dateline, shingles the text, and
hands `pick_origin` the roots (articles with no origin of their own) it found.
"""

import re
import uuid
from datetime import datetime
from typing import NamedTuple

from common.text import _words

MIN_SHINGLES = 40  # both sides, after stripping: shorter texts are never compared
# A starting value (the prior in docs/CANONICALIZATION.md); a labelled set will confirm or move it.
ORIGIN_MIN_CONTAINMENT = 0.6
SHINGLE_WORDS = 5
DATELINE_MAX_CHARS = 120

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


def containment(a: set[str], b: set[str]) -> float:
    """|A∩B| / min(|A|, |B|)."""
    return max(coverage(a, b))


def pick_origin(own: set[str], candidates: list[Candidate]) -> Candidate | None:
    """The first-read root (fetched_at, then id) at or above the bar, or None.
    Not published time: that is what the publisher claims, not what Prism saw."""
    if len(own) < MIN_SHINGLES:
        return None
    matches = [
        c
        for c in candidates
        if len(c.shingles) >= MIN_SHINGLES
        and containment(own, c.shingles) >= ORIGIN_MIN_CONTAINMENT
    ]
    return min(matches, key=lambda c: (c.fetched_at, c.id), default=None)
