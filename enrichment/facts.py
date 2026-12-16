"""Hard facts are the article's or they are not stored (T-012).

The extractor is asked to COPY identifiers, figure spans and place names. Whether
it did is checked here against the slice of article it saw, the way
verify_claims checks quotes: matching runs on normalised copies of both sides
(script digits, joiners, curly quotes, dashes, whitespace), while the stored
string is the model's, unchanged. This result is what becomes shared_fields;
raw_model_output is the post-validation dump, so it keeps every well-formed item
the model sent, including the ones dropped here. A malformed item is dropped at
validation (enrichment/schemas.py::_items) and logged. With PRISM_EXTRACT_FACTS
off nothing of the four is stored, whatever an article talked the model into.
"""

import re
import unicodedata
from collections import Counter
from decimal import Decimal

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
    facts_on,
)

MAX_IDENTIFIERS = 10
MAX_FIGURES = 8
MAX_SPAN_CHARS = 200
MAX_IDENTIFIER_CHARS = 80
# A bare number is a code only at train or release-id length; shorter is a
# section or a year, longer a landline, phone, Aadhaar or bank account. A PAN, or
# nine digits in a row, is refused wherever it sits ("Aadhaar 1234 5678 9012"):
# spaces group a personal number, a code's own separators (CVE-2026-12345) stay.
BARE_CODE_DIGITS = (5, 7)
_CODE_PUNCT = re.compile(r"[\s\-.()]")
_PAN = re.compile(r"(?<![0-9a-z])[a-z]{5}\d{4}[a-z](?![0-9a-z])")
_LONG_DIGITS = re.compile(r"\d{9,}")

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
    # Cut at "(": a model echoing the gloss ("court (a ruling…)") meant the value.
    return _norm((s or "").split("(", 1)[0]).lower().replace(" ", "_").replace("-", "_")


def _in(needle: str, haystacks: tuple[str, ...]) -> bool:
    return bool(needle) and any(needle in h for h in haystacks)


def _place_in(value: str | None, folded: tuple[str, ...]) -> bool:
    """Casefolded, starting at a word edge; an ASCII name must also end at one
    ("Goa" is not in "Goalpara"). Indic names carry attached case suffixes
    (சென்னையில்), so no right edge for them."""
    name = _norm(value).casefold()
    tail = r"(?!\w)" if name.isascii() else ""
    return bool(name) and any(re.search(rf"(?<!\w){re.escape(name)}{tail}", h) for h in folded)


def _significant_digits(quantity: float) -> str:
    # Decimal(repr()) is exact: 1.23456789 and 1e-9 keep every digit, sign ignored.
    return re.sub(r"\D", "", format(Decimal(repr(quantity)), "f")).strip("0")


# Scale words of an Indian amount, matched at the word's start so an attached
# suffix passes (லட்சம், కోట్ల); an English word takes only a plural s, then
# punctuation ("lakhs." is a scale, "hundredth" is not). English plus the bench's 13 languages.
_SCALES = {
    10**7: "crore करोड़ करोड कोटि कोटी কোটি କୋଟି કરોડ ਕਰੋੜ ಕೋಟಿ కోట கோடி കോടി کروڑ",
    10**5: "lakh लाख লাখ লক্ষ ଲକ୍ଷ લાખ ਲੱਖ ಲಕ್ಷ లక్ష லட்ச ലക്ഷ لاکھ",
    10**3: "thousand हज़ार हजार হাজার হাজাৰ ହଜାର હજાર ਹਜ਼ਾਰ ਹਜਾਰ ಸಾವಿರ వేల వెయ్య ஆயிர ആയിര ہزار",
    10**2: "hundred",
}
_SCALE = {_norm(w).casefold(): scale for scale, words in _SCALES.items() for w in words.split()}
_BARE_BELOW = 10**3  # the only scale whose remainder is written as a bare number
_SCALED_PART = re.compile(
    rf"(\d[\d,]*(?:\.\d+)?)\s*(?:({'|'.join(sorted(map(re.escape, _SCALE), key=len, reverse=True))})([^\s,]*))?"
)


def _scaled_amounts(span: str) -> set[Decimal]:
    """Amounts written in scale-word parts ("2 crore 75 lakh"): consecutive
    number+scale parts with only spaces between them, each scale below the last.
    A larger scale multiplies the parts before it only when they end in a number
    written below a thousand ("২ হাজার ৯৯২ কোটি" is 2,992 crore); otherwise it starts
    a new amount ("2 lakh 5 crore" is two). A bare number ends the amount, added
    only below a thousand ("৭ হাজার ৬৭" is 7,067; "5 lakh 20 people" is not 500,020):
    above it, Indian numbers give every part its own scale word."""
    span = _norm(span).casefold()  # as the _SCALE keys are built
    amounts, total, scale, end = set(), Decimal(0), 0, 0
    for m in _SCALED_PART.finditer(span):
        if span[end:m.start()].strip():
            total, scale = Decimal(0), 0
        n = Decimal(m[1].replace(",", ""))  # never raises: \d matches only Unicode decimal digits
        end = m.end()
        below = total and n < scale <= _BARE_BELOW
        if m[2] is None or (m[2].isascii() and not re.match(r"s?(?![a-z])", m[3])):
            if below:
                amounts.add(total + n)
            total, scale = Decimal(0), 0
            continue
        s = _SCALE[m[2]]
        if total and s < scale:
            total += n * s  # the next part down
        else:
            total = (total + n) * s if below else n * s
        scale = s
        amounts.add(total)
    return amounts


def _identifier_reject(value: str, folded: tuple[str, ...]) -> str | None:
    if not re.search(r"\d", value):
        return "identifier_no_digit"
    bare = _CODE_PUNCT.sub("", value).removeprefix("+")
    low, high = BARE_CODE_DIGITS
    if bare.isascii() and bare.isdigit() and len(bare) < low:
        return "identifier_not_a_code"  # a section of law, a year
    bare_number = bare.isascii() and bare.isdigit() and len(bare) > high
    if bare_number or _PAN.search(value) or _PAN.search(bare) or _LONG_DIGITS.search(value.replace(" ", "")):
        return "identifier_sensitive"
    # ASCII-only edges: FZ1073ನಲ್ಲಿ (attached Indic suffix) keeps FZ1073, while 73
    # inside FZ1073 is refused. Separators stay strict (FZ1073 is not "FZ 1073");
    # phase 2's drop reasons decide whether to loosen.
    pattern = rf"(?<![0-9a-z]){re.escape(value)}(?![0-9a-z])"
    if len(value) > MAX_IDENTIFIER_CHARS or not any(re.search(pattern, h) for h in folded):
        return "identifier_not_verbatim"
    return None


def _identifiers(items: list[Identifier], folded: tuple[str, ...], rejects: Counter) -> list[Identifier]:
    kept, seen = [], set()
    for ident in items:
        value = _norm(ident.value).casefold()
        if not value or value in seen:
            continue
        if reason := _identifier_reject(value, folded):
            rejects[reason] += 1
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
    # The quantity must BE one of the span's numbers, not a piece of one (7 is
    # not in "174"). Magnitude and relevance (2024 in "In 2024, 174 died") are
    # labelled in phase 2, not checked here. Or it is one amount written in
    # scale-word parts ("2 crore 75 lakh"); separate counts never add up.
    tokens = {re.sub(r"\D", "", t).strip("0") for t in re.findall(r"\d[\d,.]*", span)}
    digits_match = _significant_digits(fig.quantity) in tokens
    if tokens and not digits_match and Decimal(repr(fig.quantity)) not in _scaled_amounts(span):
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


def _place(shared: SharedExtraction, folded: tuple[str, ...], rejects: Counter):
    place = shared.place
    if place is None:
        return None
    if not _place_in(place.name, folded):
        rejects["place_not_verbatim"] += 1
        return None
    # name_en rides along unchecked: provisional, never shown as fact nor a ledger value until checked (T-016/T-017).
    return place.model_copy(update={
        "level": place.level if place.level in PLACE_LEVELS else None,
        "district": place.district if _place_in(place.district, folded) else None,
        "state": place.state if _place_in(place.state, folded) else None,
    })


def _facts(shared: SharedExtraction, hay: tuple[str, ...], rejects: Counter) -> dict:
    """The four fact fields, verified — or all empty when the flag is off."""
    if not facts_on():
        return {"identifiers": [], "figures": [], "place": None, "form": None}
    folded = tuple(h.casefold() for h in hay)
    form = _token(shared.form)
    return {
        "identifiers": _identifiers(shared.identifiers, folded, rejects),
        "figures": _figures(shared.figures, hay, rejects),
        "place": _place(shared, folded, rejects),
        "form": form if form in ARTICLE_FORMS else None,
    }


def verify_facts(shared: SharedExtraction, title: str, text: str) -> tuple[SharedExtraction, dict[str, int]]:
    """A new SharedExtraction holding only the facts the article carries, and
    reject counts by reason. `text` is exactly the slice the model saw."""
    hay = (_norm(title), _norm(text))
    rejects: Counter = Counter()
    event_type = _token(shared.event_type)
    if event_type not in EVENT_TYPES:
        rejects["event_type_off_list"] += 1
        event_type = "other"
    facts = _facts(shared, hay, rejects)
    return shared.model_copy(update={**facts, "event_type": event_type}), dict(rejects)
