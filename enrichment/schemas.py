"""Enrichment extraction schemas — shared fields + cyber lens.

Schema-constrained per ENRICHMENT-SCHEMA.md: fields the article does not
evidence are explicit nulls/empty, so unknown and absent are never conflated.

Validators coerce the shape-slips cloud models actually produce (schema in
prompt, not enforced server-side — see common/llm.py): flattened nesting,
strings where objects belong, nulls where lists belong. Load-bearing content
still fails loudly; only recoverable shape drift is repaired.
"""

import math

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

from common.config import get_settings
from common.logging import get_logger

logger = get_logger(__name__)

# A general happening type (T-012). The gloss rides into the schema the model is
# shown; verify_facts (enrichment/facts.py) folds anything off this list to "other".
EVENT_TYPES = (
    "accident", "disaster", "weather", "crime", "court", "government_action", "civic", "election",
    "politics", "protest", "conflict", "death", "health", "business", "sports", "cyber", "ceremony",
    "statement", "other",
)
_EVENT_TYPE_GLOSS = {
    "court": "a ruling, hearing or order",
    "government_action": "a decision, order, scheme or notification by a government body",
    "civic": "a public-service notice or disruption: power, water, transport, exams, results, recruitment",
    "politics": "party or political manoeuvre that is not an election or a government decision",
    "death": "a notable person's death",
    "ceremony": "a festival, inauguration or commemoration",
    "statement": "the news is that someone said something",
}
IDENTIFIER_KINDS = ("flight", "train", "vehicle", "cve", "case", "fir", "order", "bill", "tender", "other")
FIGURE_BOUNDS = ("at_least", "at_most", "about")  # null means stated plainly
_BOUND_GLOSS = {"at_least": "at least, over", "at_most": "up to", "about": "nearly, around"}
PLACE_LEVELS = ("country", "state", "district", "subdistrict", "city", "town", "village", "locality")
ARTICLE_FORMS = ("report", "roundup", "live_blog", "opinion", "explainer", "other")
_FORM_GLOSS = {
    "report": "one happening, however many people are quoted",
    "roundup": "several unrelated happenings in one article",
    "live_blog": "timestamped running updates",
    "opinion": "a column, editorial or analysis arguing a view",
    "explainer": "background on a topic, no single new happening",
}
FACT_FIELDS = frozenset({"identifiers", "figures", "place", "form"})


def _one_of(values: tuple[str, ...], gloss: dict[str, str] | None = None) -> str:
    gloss = gloss or {}
    return " | ".join(f"{v} ({gloss[v]})" if v in gloss else v for v in values)


def extract_prune_fields() -> set[str]:
    """Properties hidden from the extraction model's schema.

    `impacts` stays pruned: correlation re-derives them in event-analysis and
    nothing reads the extracted ones, so asking for them costs output tokens on
    the highest-volume stage for nothing.

    `claims` is BACK. It was pruned on the same "nothing reads it" reasoning,
    which was true and is the reason the perspectives layer did not exist — the
    tagline promises every perspective and the pipeline was told not to collect
    any.

    The hard facts are asked for only when PRISM_EXTRACT_FACTS=on (common/config.py).
    """
    return {"impacts"} if facts_on() else {"impacts", *FACT_FIELDS}


def facts_on() -> bool:
    return get_settings().prism_extract_facts == "on"


def _default(default: str):
    """A before-validator: null means "not given", so the default, not a dropped item."""
    return lambda v: default if v is None else v


def _strip(v):
    # A train number sent as a JSON number is still the code (12951.0 -> "12951");
    # verify_facts checks it. A bool is left to fail validation.
    if isinstance(v, bool):
        return v
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip() if isinstance(v, str | int | float) else v


class ExtractedEntity(BaseModel):
    name: str
    type: str = Field(default="organization", description="person|company|organization|government|place|product|ticker")
    role: str = Field(default="affected", description="subject|affected|actor|source_cited")


class Claim(BaseModel):
    """One thing somebody SAID, attributed and quotable.

    The previous shape was `{text, contested}` — a free-text assertion with no
    speaker, no quote and no span. That cannot carry a perspectives layer: "what
    has this person said across this story" is unanswerable when the speaker is
    not a field, and a claim with no verbatim quote is a summary a reader cannot
    check.

    MISATTRIBUTION IS THE WORST FAILURE THIS PRODUCT CAN HAVE. A wrong story
    boundary shows someone an unrelated card; a wrong attribution puts words in a
    named person's mouth. So the quote is verbatim or the claim is not stored —
    enforced in enrichment/claims.py against the article text, because the model
    cannot be trusted to mark its own homework.
    """

    speaker: str = Field(description="Who said it, as named in the article")
    speaker_role: str | None = Field(
        default=None,
        description=(
            "The speaker's title, office or standing in this article's own words, in English, spelled out and "
            "placed: the office in full with the state, body or party the article names for it ('former Karnataka "
            "Chief Minister', not 'Former CM'; 'BJP MLA for Shivamogga', not 'MLA'; 'Vice President of the United "
            "States'; 'MEA spokesperson'; 'senior police officer'). Never add a place or body the article does not "
            "name; null if the article does not say who they are"
        ),
    )
    speaker_role_native: str | None = Field(
        default=None,
        description=(
            "Only when the article is not in English: the words the article uses for that title, copied exactly "
            "in the article's own script and covering every part of speaker_role (place and body included); "
            "null for an English article"
        ),
    )
    quote_text: str = Field(description="Their words VERBATIM from the article, not paraphrased")
    claim_text: str = Field(default="", description="One neutral sentence: what they claimed")
    target: str | None = Field(default=None, description="Who or what the claim is about")
    stance: str | None = Field(default=None, description="critical|neutral|supportive|defensive")
    said_at: str | None = Field(default=None, description="ISO date if the article states one")
    # Character offsets into articles.clean_text. The model is poor at these and
    # they are REPAIRED from quote_text rather than trusted; see verify_claims.
    quote_start: int | None = None
    quote_end: int | None = None

    @field_validator("speaker", "quote_text", mode="before")
    @classmethod
    def _clean(cls, v):
        return (v or "").strip()


class ExtractedImpact(BaseModel):
    entity: str
    effect: str = Field(default="affected", description="e.g. service_outage, data_exposed, patch_required, stock_drop")
    direction: str = Field(default="mixed", description="positive|negative|mixed")
    horizon: str = Field(default="days", description="immediate|days|weeks|longer")
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)

    @model_validator(mode="before")
    @classmethod
    def _synonym_keys(cls, data):
        # Models drift to who/what phrasing for the affected-party fields.
        if isinstance(data, dict):
            if "entity" not in data and "who" in data:
                data["entity"] = data.pop("who")
            if "effect" not in data and "what" in data:
                data["effect"] = data.pop("what")
        return data


class Identifier(BaseModel):
    kind: str = Field(default="other", description=f"One of: {_one_of(IDENTIFIER_KINDS)}")
    value: str = Field(
        description=(
            "The code character for character as the article writes it, in its own script and digits — never "
            "reformatted, translated or transliterated"
        )
    )

    _strip_value = field_validator("value", mode="before")(_strip)
    _kind_given = field_validator("kind", mode="before")(_default("other"))


def _quantity(v):
    """A finite number, or None: "1,74,000" parses; "5 lakh", "many", NaN and inf
    do not (Postgres JSONB refuses non-finite numbers, losing the paid call)."""
    if v is None or isinstance(v, bool):
        return None
    try:
        number = float(v if isinstance(v, int | float) else str(v).replace(",", ""))
    except (ValueError, OverflowError):
        return None
    return number if math.isfinite(number) else None


class Figure(BaseModel):
    quantity: float | None = Field(
        default=None,
        description=(
            'Plain number, multiplier applied ("₹2,500 crore" -> 25000000000, "1.5 lakh" -> 150000); a percentage '
            "as written (7.5); a range: the lower number, bound at_least"
        ),
    )
    unit: str | None = Field(
        default=None,
        description="people | INR (₹, Rs, rupees) | USD | percent | km | another English singular unit; null for a count of things",
    )
    counts: str = Field(
        default="",
        description=(
            "What it counts, in plain English. Prefer: deaths, injured, missing, arrested, evacuated, affected, "
            "aboard, amount, votes, seats; else a short noun phrase"
        ),
    )
    bound: str | None = Field(
        default=None, description=f"{_one_of(FIGURE_BOUNDS, _BOUND_GLOSS)}; null when stated plainly"
    )
    span: str = Field(
        default="",
        description=(
            "The shortest run of the article's own words that states the figure, at most about twelve words, "
            "copied character for character in the article's script — never translated"
        ),
    )

    _parse_quantity = field_validator("quantity", mode="before")(_quantity)
    _strip_span = field_validator("span", mode="before")(_strip)
    _counts_given = field_validator("counts", mode="before")(_default(""))


_PARENT = "Copied like name; null when the article does not name it — never from general knowledge"


class Place(BaseModel):
    # Before `name`: the model writes properties in schema order, so the English form is out before the copy.
    name_en: str | None = Field(default=None, description="The most specific place of the happening, in English")
    name: str = Field(
        description="That place copied exactly as the article writes it, in its own script, suffix included, never romanised"
    )
    level: str | None = Field(default=None, description=_one_of(PLACE_LEVELS))
    district: str | None = Field(default=None, description=_PARENT)
    state: str | None = Field(default=None, description=_PARENT)

    _strip_name = field_validator("name", mode="before")(_strip)


def _items(v, model: type[BaseModel], coerce_str) -> list:
    """The items that validate, whatever else the model sent: one malformed item
    must never fail the whole paid extraction. A lone object is a one-item list;
    a bare string or number is the item's value."""
    out = []
    for item in [v] if isinstance(v, dict) else v if isinstance(v, list) else []:
        try:
            bare = isinstance(item, str | int | float) and not isinstance(item, bool)
            out.append(model.model_validate(coerce_str(item) if bare else item))
        except ValidationError:
            logger.info("extraction_item_malformed", model=model.__name__)
    return out


class SharedExtraction(BaseModel):
    event_type: str = Field(
        default="other",
        description=(
            f"The kind of happening, one of: {_one_of(EVENT_TYPES, _EVENT_TYPE_GLOSS)}; pick what happened, not who "
            "announced it; statement only when nothing else happened"
        ),
    )
    headline_summary: str = Field(description="One neutral sentence")
    headline: str | None = Field(
        default=None,
        description="A news headline for the event in English: at most twelve words, present tense, neutral, no quotation marks, only what the article states",
    )
    # The Reader brief, written here rather than on first view: 78% of events
    # are single-source and were skipping the analysis pass, so the first reader
    # of most tickets paid for a live generation (27s measured). One extraction
    # call already reads the article; this is ~250 more output tokens on it.
    reader_brief: str | None = Field(
        default=None,
        description=(
            "In English, three to five plain sentences for a general reader, each ONE fact that stands on its own "
            "(the page prints them as separate points): no 'however', 'meanwhile' or 'this' carrying over from the "
            "sentence before, no pronoun for something named in an earlier sentence; the first says what happened, "
            "the last why it matters; only what the article states, no opinion"
        ),
    )
    watch_points: list[str] = Field(
        default_factory=list,
        description="Up to three short things to watch next, each one line, only what the article points to",
    )
    occurred_at: str | None = Field(default=None, description="ISO date the event occurred, null if not stated")
    entities: list[ExtractedEntity] = Field(default_factory=list)
    regions: list[str] = Field(default_factory=list, description="ISO country codes involved")
    claims: list[Claim] = Field(default_factory=list)
    impacts: list[ExtractedImpact] = Field(default_factory=list)
    # The facts come LAST: the model emits properties in schema order, so the
    # served fields are written before them.
    identifiers: list[Identifier] = Field(
        default_factory=list,
        description=(
            "Codes that name one specific thing in this happening (flight or train number, vehicle registration, "
            "CVE id, court case or FIR number, government order/circular/notification number, bill, act or tender "
            "number), copied from the article; at most ten; NEVER a phone number, "
            "Aadhaar, PAN, bank account, price, date, age, count, section of law, product model, highway number, "
            "PIN code or year; [] when the article has none — [] is a correct answer"
        ),
    )
    figures: list[Figure] = Field(
        default_factory=list,
        description=(
            "The numbers central to the happening (dead, injured, people affected, amounts of money, sizes, votes, "
            "scores), at most eight; not dates, times, ages, phone numbers, section numbers, years or percentages of "
            "change; in a roundup only the main happening's; [] when none"
        ),
    )
    place: Place | None = Field(
        default=None,
        description=(
            "Where the happening took place, in addition to entities, which still list every place; a dateline "
            "(the city the report was filed from) is NOT the place unless the happening was there; null when the "
            "article names no place for it or it has no single place"
        ),
    )
    form: str | None = Field(
        default=None, description=f"What kind of article this is: {_one_of(ARTICLE_FORMS, _FORM_GLOSS)}"
    )

    @field_validator("entities", "regions", "claims", "impacts", "watch_points", mode="before")
    @classmethod
    def _none_to_list(cls, v):
        return v or []

    @field_validator("form", "event_type", mode="before")
    @classmethod
    def _a_word_or_nothing(cls, v, info):
        # A list or an object where a word belongs must not fail the paid extraction.
        return v if isinstance(v, str) else ("other" if info.field_name == "event_type" else None)

    @field_validator("entities", mode="before")
    @classmethod
    def _coerce_entities(cls, v):
        if not v:
            return []
        return [{"name": e, "type": "organization", "role": "affected"} if isinstance(e, str) else e for e in v]

    @field_validator("claims", mode="before")
    @classmethod
    def _coerce_claims(cls, v):
        if not v:
            return []
        return [{"text": c} if isinstance(c, str) else c for c in v]

    @field_validator("identifiers", mode="before")
    @classmethod
    def _coerce_identifiers(cls, v):
        return _items(v, Identifier, lambda s: {"kind": "other", "value": s})

    @field_validator("figures", mode="before")
    @classmethod
    def _coerce_figures(cls, v):
        return _items(v, Figure, lambda s: None)

    @field_validator("place", mode="before")
    @classmethod
    def _coerce_place(cls, v):
        if isinstance(v, Place):
            return v
        if isinstance(v, str):
            v = {"name": v}
        try:
            place = Place.model_validate(v) if isinstance(v, dict) else None
        except ValidationError:
            return None
        return place if place and place.name else None

    @field_validator("occurred_at", mode="before")
    @classmethod
    def _date_only(cls, v):
        return v[:10] if isinstance(v, str) and len(v) >= 10 else v


class Cvss(BaseModel):
    score: float | None = None
    vector: str | None = None
    severity: str | None = None


class AffectedProduct(BaseModel):
    vendor: str | None = None
    product: str | None = None
    versions: str | None = None


class Exploitation(BaseModel):
    known_exploited: bool | None = None
    kev_listed: bool | None = None
    poc_public: bool | None = None


class Remediation(BaseModel):
    fix_available: bool | None = None
    action: str | None = None
    workaround: str | None = None

    @field_validator("action", "workaround", mode="before")
    @classmethod
    def _join_lists(cls, v):
        if isinstance(v, list):
            return "; ".join(str(item) for item in v)
        return v


class ControlMapping(BaseModel):
    framework: str = Field(default="", description="NIST_800-53|CIS|ISO_27001")
    control: str = ""
    relevance: str = ""

    @model_validator(mode="before")
    @classmethod
    def _split_framework_from_control(cls, data):
        # Models sometimes pack "NIST_800-53 AC-3" into control with no framework.
        if isinstance(data, dict) and not data.get("framework"):
            control = str(data.get("control", ""))
            for fw in ("NIST_800-53", "CIS", "ISO_27001"):
                if control.startswith(fw):
                    data["framework"] = fw
                    data["control"] = control[len(fw):].strip(" :-")
                    break
        return data


class CyberLens(BaseModel):
    cve_ids: list[str] = Field(default_factory=list)
    cvss: Cvss | None = None
    affected: list[AffectedProduct] = Field(default_factory=list)
    exploitation: Exploitation | None = None
    weakness: list[str] = Field(default_factory=list, description="CWE ids")
    remediation: Remediation | None = None
    control_mapping: list[ControlMapping] = Field(default_factory=list)

    @field_validator("cve_ids", "weakness", "affected", "control_mapping", mode="before")
    @classmethod
    def _none_to_list(cls, v):
        return v or []

    @field_validator("affected", mode="before")
    @classmethod
    def _coerce_affected(cls, v):
        if not v:
            return []
        return [{"product": a} if isinstance(a, str) else a for a in v]

    @field_validator("exploitation", mode="before")
    @classmethod
    def _coerce_exploitation(cls, v):
        # Models sometimes return a bare status string instead of the object.
        if isinstance(v, str):
            s = v.lower()
            return {
                "known_exploited": True if ("exploit" in s or "known" in s or "active" in s) else None,
                "kev_listed": True if "kev" in s else None,
                "poc_public": True if ("poc" in s or "proof" in s) else None,
            }
        return v

    @field_validator("cvss", mode="before")
    @classmethod
    def _coerce_cvss(cls, v):
        if isinstance(v, int | float):
            return {"score": float(v)}
        return v

    @field_validator("remediation", mode="before")
    @classmethod
    def _coerce_remediation(cls, v):
        if isinstance(v, str):
            return {"action": v}
        if isinstance(v, list):
            return {"action": "; ".join(str(item) for item in v)}
        return v


class PriceImpact(BaseModel):
    direction: str | None = Field(default=None, description="up|down|mixed")
    magnitude: str | None = Field(default=None, description="minor|moderate|major")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)


class FinanceLens(BaseModel):
    # The description travels into the JSON schema the model is given, so it is
    # the last place to say this before the output exists. Measured in production:
    # this field collected the lens's own FIELD NAMES (`PRICE_IMPACT`, `SECTOR`,
    # `CATALYST`), values belonging to its neighbours (`MIXED`, `0.5`), company
    # nicknames (`HUL`, `BOB`, `CITI`) and three entire refusal sentences.
    tickers: list[str] = Field(
        default_factory=list,
        description=(
            "Exchange ticker symbols exactly as listed, e.g. NVDA or HINDUNILVR. "
            "Not nicknames, not indices, not field names, not explanations. "
            "Return [] when the exact symbol is unknown — [] is a correct answer."
        ),
    )
    sector: str | None = Field(default=None, description="e.g. semiconductors, banking")
    catalyst: str | None = Field(
        default=None,
        description="snake_case driver, e.g. earnings_beat, guidance_raise, rate_decision, merger, lawsuit",
    )
    price_impact: PriceImpact | None = None

    @field_validator("tickers", mode="before")
    @classmethod
    def _none_to_list(cls, v):
        return v or []

    @field_validator("price_impact", mode="before")
    @classmethod
    def _coerce_price_impact(cls, v):
        if isinstance(v, str):
            return {"direction": v}
        return v


class ArticleExtraction(BaseModel):
    """One extraction call returns shared fields plus any active lens fields."""

    shared: SharedExtraction
    cyber: CyberLens | None = None
    finance: FinanceLens | None = None

    @model_validator(mode="before")
    @classmethod
    def _hoist_flat_shape(cls, data):
        # Models often flatten the nesting, returning shared fields at top
        # level with optional lens keys. Hoist that back into shape.
        if isinstance(data, dict) and "shared" not in data and "headline_summary" in data:
            cyber = data.pop("cyber", None)
            finance = data.pop("finance", None)
            return {"shared": data, "cyber": cyber, "finance": finance}
        return data
