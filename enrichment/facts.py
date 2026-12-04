"""Hard facts are the article's or they are not stored (T-012).

The extractor is asked to COPY identifiers, figure spans and place names. Whether
it did is checked here against the slice of article it saw, the way
verify_claims checks quotes: matching runs on normalised copies of both sides
(script digits, joiners, curly quotes, dashes, whitespace), while the stored
string is the model's, unchanged. raw_model_output keeps what the model said;
this result is what becomes shared_fields.
"""

import re
import unicodedata
from collections import Counter

from enrichment.claims import flat_ws
from enrichment.schemas import (
    ARTICLE_FORMS,
    EVENT_TYPES,
    FIGURE_BOUNDS,
    IDENTIFIER_KINDS,
    PLACE_LEVELS,
    Figure,
    Identifier,
    SharedExtraction,
)

MAX_IDENTIFIERS = 10
MAX_FIGURES = 8
MAX_SPAN_CHARS = 200

_INVISIBLE = dict.fromkeys(map(ord, "\u200d\u200c\u200b\ufeff\u00ad"))  # ZWJ, ZWNJ, ZWSP, BOM, soft hyphen
_FOLD = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-", "\u2011": "-", "\u2212": "-"})  # curly quotes; en, em, non-breaking hyphen, minus


def _norm(s: str | None) -> str:
    """NFC, joiners and soft hyphens out, every script's digits to ASCII, quotes
    and dashes straightened, whitespace collapsed. Never NFKC: it rewrites ½ and ²."""
    s = unicodedata.normalize("NFC", s or "").translate(_INVISIBLE).translate(_FOLD)
    s = "".join(str(unicodedata.decimal(c)) if not c.isascii() and unicodedata.decimal(c, None) is not None else c
                for c in s)
    return flat_ws(s)


def _token(s: str | None) -> str:
    return _norm(s).lower().replace(" ", "_").replace("-", "_")


def _in(needle: str, haystacks: tuple[str, ...]) -> bool:
    return bool(needle) and any(needle in h for h in haystacks)


def _significant_digits(quantity: float) -> str:
    return re.sub(r"\D", "", f"{quantity:f}").strip("0")


def _identifiers(items: list[Identifier], hay: tuple[str, ...], rejects: Counter) -> list[Identifier]:
    folded = tuple(h.casefold() for h in hay)
    kept, seen = [], set()
    for ident in items:
        value = _norm(ident.value).casefold()
        if not value or value in seen:
            continue
        if not any(re.search(rf"(?<!\w){re.escape(value)}(?!\w)", h) for h in folded):
            rejects["identifier_not_verbatim"] += 1
            continue
        seen.add(value)
        kept.append(ident if ident.kind in IDENTIFIER_KINDS else ident.model_copy(update={"kind": "other"}))
    return kept[:MAX_IDENTIFIERS]


def _figure_reject(fig: Figure, hay: tuple[str, ...]) -> str | None:
    span = _norm(fig.span)
    if fig.quantity is None:
        return "figure_no_quantity"
    if len(span) > MAX_SPAN_CHARS:
        return "figure_span_long"
    if not _in(span, hay):
        return "figure_not_verbatim"
    span_digits = re.sub(r"\D", "", span)
    if span_digits and _significant_digits(fig.quantity) not in span_digits:
        return "figure_quantity_mismatch"
    return None


def _figures(items: list[Figure], hay: tuple[str, ...], rejects: Counter) -> list[Figure]:
    kept = []
    for fig in items:
        if reason := _figure_reject(fig, hay):
            rejects[reason] += 1
            continue
        kept.append(fig if fig.bound in FIGURE_BOUNDS else fig.model_copy(update={"bound": None}))
    return kept[:MAX_FIGURES]


def verify_facts(shared: SharedExtraction, title: str, text: str) -> tuple[SharedExtraction, dict[str, int]]:
    """A new SharedExtraction holding only the facts the article carries, and
    reject counts by reason. `text` is exactly the slice the model saw."""
    hay = (_norm(title), _norm(text))
    rejects: Counter = Counter()
    place = shared.place
    if place and not _in(_norm(place.name), hay):
        rejects["place_not_verbatim"] += 1
        place = None
    elif place:
        place = place.model_copy(update={
            "level": place.level if place.level in PLACE_LEVELS else None,
            "district": place.district if _in(_norm(place.district), hay) else None,
            "state": place.state if _in(_norm(place.state), hay) else None,
        })
    event_type = _token(shared.event_type)
    if event_type not in EVENT_TYPES:
        rejects["event_type_off_list"] += 1
        event_type = "other"
    form = _token(shared.form)
    return shared.model_copy(update={
        "identifiers": _identifiers(shared.identifiers, hay, rejects),
        "figures": _figures(shared.figures, hay, rejects),
        "place": place,
        "form": form if form in ARTICLE_FORMS else None,
        "event_type": event_type,
    }), dict(rejects)
