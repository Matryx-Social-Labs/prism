"""Response/request models for the serving layer.

Split out of api/main.py so route modules (api/routes/*) share one schema
source and main.py only wires the app. Pure Pydantic — no DB or app deps.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_serializer
from pydantic.json_schema import SkipJsonSchema

# A key a Stored writer can leave out but never stores as null: optional in the schema, not nullable.
Absent = SkipJsonSchema[None]


class Stored(BaseModel):
    """A JSON object as a writer stored it: a key the writer left out stays out
    of the reply (never a null), so typing it leaves the payload as it was.
    Every field is optional; the leaves a model (LLM) wrote stay `str`. A key
    never stored as null (counted in production, T-032-c) is `| Absent`."""

    @model_serializer(mode="wrap")
    def _as_stored(self, handler):
        return {k: v for k, v in handler(self).items() if k in self.model_fields_set}


class CoverageOut(BaseModel):
    origins: dict[str, int]
    unknown: int = 0
    single_origin: bool = False


class OutletRef(BaseModel):
    """One registered source behind a story, as the reader sees it: a short code
    for the monogram and its place on the coverage bar (common/outlets.py)."""

    slug: str
    publisher: str
    name: str
    code: str
    origin: str  # national | intl | regional | wire
    language: str | None
    domain: str | None = None  # the outlet's site, for its favicon


class FeedItem(BaseModel):
    id: str
    # Asks to be indexed: two outlets or more (common/outlets.record_indexable).
    indexable: bool = True
    title: str
    headline_lang: str | None = None  # language of `title`; frontend tags non-primary
    available_languages: list[str] = []  # languages this story is covered in
    summary: str | None
    sector: str | None
    subsector: str | None
    # The subject node (`education.exams`), where the query selects it (search:
    # its Education and Civic chips filter on the root, which no sector names).
    subject_path: str | None = None
    regions: list[str]
    image_url: str | None
    # The outlet whose photograph `image_url` is, for the credit on the thumbnail.
    image_outlet: OutletRef | None = None
    is_regional: bool  # profile region appears in the event's regions
    coverage: CoverageOut | None = None
    clip_shows: list[str] = []  # podcast shows with a clip on this story (slugs), ≤ 3
    event_type: str | None
    source_count: int
    cvss_score: float | None
    cvss_severity: str | None
    kev_listed: bool
    cve_ids: list[str]
    tickers: list[str]
    catalyst: str | None
    price_impact_direction: str | None
    last_updated_at: str  # when Prism last touched it — NOT when the news happened
    # The newest member article's publication time. The dateline must print
    # this, not last_updated_at, which is set to now() on every projection
    # rebuild and so showed one identical batch timestamp against every story.
    latest_published_at: str | None = None
    # When the record was first reported (events.first_published_at): what a
    # search group orders its records by. Only search selects it; None elsewhere.
    first_published_at: str | None = None
    score: float
    # Every registered source behind the story (one per feed slug in the
    # projection); the row's coverage bar and monogram stack are drawn from it.
    outlets: list[OutletRef] = []


class FeedResponse(BaseModel):
    items: list[FeedItem]
    lens: str


class SearchStoryOut(BaseModel):
    """Matching records that belong to one story, collapsed under it: a search
    for "pilot" listed 20 sibling records of one story, four of them one award.
    Only where two or more matches share the story; a lone match stays a row."""

    slug: str
    label: str
    developments: int  # every record in the story, matched or not
    latest_published_at: str | None = None  # its newest record, by first report
    # The matching records (all in `items`), in the order they were first reported.
    event_ids: list[str]
    # Provisional until the story evaluation passes (common/stories.py): the
    # group then says so and counts records, not developments.
    boundary_status: str = "provisional"


class SearchResponse(FeedResponse):
    # `items` stays every match in the search's own order, so a client that
    # predates the groups keeps working; the ungrouped records are the items
    # no group names.
    stories: list[SearchStoryOut] = []
    # The cursor for the next page (`?before=`), None on the last: `tier~iso~uuid` over the
    # list's own order, tier then last_updated_at DESC then id (api/routes/search.py).
    next_before: str | None = None
    # First page only, never filtered: the people and organisations whose name holds the
    # phrase, and the stories whose own label does (no `event_ids`).
    # Not one in this page's `stories`; a later page may still group a story listed here.
    people: list["EntityRef"] = []
    story_matches: list[SearchStoryOut] = []
    # With `?partial=true`: the records on this page that hold most of the words, not every one.
    partial_ids: list[str] = []
    # With `?partial=true`: the partial lookup ran out of time, so this page holds the every-word records only.
    partial_timed_out: bool = False


class CheckResponse(BaseModel):
    # The record a pasted forward points at, or None: this exact link, or these words, are in no report we hold
    # (an AMP, mobile or shortened copy of a link is not matched). Never a verdict.
    item: FeedItem | None = None


class LensOut(BaseModel):
    slug: str
    name: str
    tagline: str


class LensesResponse(BaseModel):
    lenses: list[LensOut]
    default: str


class Features(BaseModel):
    """Only switches that change what a reader is shown; named, never the settings object."""
    podcasts: bool
    x_posts: bool
    weekly_digest: bool


class ConfigResponse(BaseModel):
    """What a client reads at start."""
    lenses: list[LensOut]
    default_lens: str
    features: Features
    min_app_version: str | None  # an app older than this asks the reader to update
    kill_switch_message: str | None  # plain text; set = clients show this and nothing else


class SubsectorOut(BaseModel):
    slug: str
    name: str


class SectorOut(BaseModel):
    slug: str
    name: str
    subsectors: list[SubsectorOut]


class TaxonomyResponse(BaseModel):
    sectors: list[SectorOut]


class ClipShow(BaseModel):
    slug: str
    name: str
    publisher: str
    art_url: str | None
    site_url: str | None


class ClipOut(BaseModel):
    """A stretch of a news podcast that discussed this story: the publisher's own
    audio (never ours), the transcript of just that stretch, and what the
    player needs to seek there — including the duration WE transcribed, so it
    can reconcile a file the host served with different ads stitched in."""

    show: ClipShow
    episode_title: str
    episode_url: str | None
    audio_url: str
    audio_duration_s: float | None
    published_at: str
    start_s: float
    end_s: float
    text: str
    words: list[tuple[str, float, float]] = []  # [word, start_s, end_s]
    score: float


class XPostOut(BaseModel):
    """A post from an official account on X about this story, as written. The
    X display rules and the product's verbatim rule agree: the text is never
    altered, the author links to the profile, the time links to the post.
    Signal, never coverage: it is not in `sources` and counts toward nothing."""

    post_id: str
    handle: str
    name: str
    tier: str
    profile_image_url: str | None
    url: str  # the permalink
    text: str
    created_at: str
    method: str  # url: the post links a report we hold | judge: a model read both
    score: float


class SourceRef(BaseModel):
    article_id: str
    source_name: str
    source_slug: str
    url: str | None
    title: str
    published_at: str | None
    # No `stance`: the extraction's tone label (critical/neutral/supportive) never
    # reaches a reader. It had no published definition, and on a row it read as the
    # outlet rating Prism says it does not make (DESIGN.md D4; founder D-a 2026-09-24).
    funding: str | None  # "state" | "public" | None — outlet transparency chip
    code: str | None = None  # monogram, from common/outlets.py
    origin: str | None = None  # national | intl | regional | wire
    language: str | None = None
    publisher: str | None = None  # the masthead: The Hindu's state feeds share one
    domain: str | None = None
    # The report's own lead image, as the outlet published it. Shown only as a
    # credited link preview to that article (DESIGN.md § Images), never as ours.
    image_url: str | None = None
    image_phash: str | None = None  # 64-bit dHash of the photo, hex; the rail drops near-identical ones


class FeedOut(BaseModel):
    """One monitored feed on the public source list (/sources)."""

    slug: str
    name: str
    publisher: str
    code: str
    origin: str  # national | intl | regional | wire
    language: str | None
    state: str | None
    sector: str | None
    domain: str | None
    official: bool
    checked_at: str | None
    ok_at: str | None
    reachable: bool


class SourcesResponse(BaseModel):
    outlets: int  # distinct publishers: the denominator a story's count is out of
    checked_at: str | None
    feeds: list[FeedOut]


class CorrectionOut(BaseModel):
    created_at: str
    reason: Literal["source_correction", "prism_error"]
    note: str
    event_id: str | None = None  # on the public log only
    title: str | None = None


class RecordVersion(BaseModel):
    replaced_at: str
    title: str | None
    summary: str | None
    brief: str | None  # the free reader brief only; a paid lens stays paid in its history


class VersionsResponse(BaseModel):
    versions: list[RecordVersion]
    corrections: list[CorrectionOut]


class CorrectionsResponse(BaseModel):
    corrections: list[CorrectionOut]


class PerspectiveOut(BaseModel):
    label: str
    origin_country: str | None
    summary: str | None
    article_ids: list[str]


class ImpactOut(BaseModel):
    id: str
    entity_name: str | None
    effect: str
    direction: str | None
    horizon: str | None
    confidence: float | None
    parent_impact_id: str | None


class EntityOut(BaseModel):
    name: str
    entity_type: str
    role: str
    # The actor's own address. The server owns identity — `common.text.slugify`
    # is Unicode-aware precisely so an Indic name does not fold to nothing — so
    # the slug travels with the name instead of being re-derived in the browser.
    slug: str | None = None
    # Whether that page asks to be indexed (api/queries/entities.indexable_sql); a
    # link to a stub is nofollow, so crawlers stop spending on noindex pages.
    indexable: bool


class SubjectNode(BaseModel):
    path: str
    slug: str
    label: str
    depth: int
    # Served stories under this node in the live window; None when not counted.
    # A node below the floor is still returned — with the number that says so.
    story_count: int | None = None


class SubjectTree(BaseModel):
    roots: list[SubjectNode]
    nodes: list[SubjectNode]


class SubjectPage(BaseModel):
    node: SubjectNode
    ancestors: list[SubjectNode]
    children: list[SubjectNode]
    story_count: int
    stories: list[FeedItem]


class EntityRef(BaseModel):
    """An actor as its own page addresses it. `schema_type` is the schema.org
    type the extractor's loose vocabulary maps to (api/routes/entity.py)."""

    slug: str
    name: str
    entity_type: str
    schema_type: str
    qid: str | None = None
    aliases: list[str] = []


class EntityPage(BaseModel):
    entity: EntityRef
    record_count: int
    # Below the floor the page renders but asks not to be indexed: a stub is a
    # liability to the crawl budget, not an asset.
    indexable: bool
    records: list[FeedItem]
    # The cursor for the next page (`?before=`), None on the last: the list's own
    # order, last_updated_at DESC then id (api/queries/stories._parse_cursor).
    next_before: str | None = None
    # Who they are, as the articles put it: the role their quoted records repeat
    # most (enrichment/claims.faithful_role), null when none. Never a title we supply.
    role: str | None = None
    # "What <name> said" (api/routes/entity.py): newest first, capped, each passed
    # by the story page's own checks. The counts are of everything that passed in
    # the `quotes_window` newest records, not only the rows sent, so the page can
    # print "k of n", and quotes apart from reported speech, honestly.
    quote_count: int = 0
    reported_count: int = 0
    quoted_records: int = 0
    quotes_window: int = 0
    quotes: list["EntityQuote"] = []


class QuoteSource(BaseModel):
    """Another report that printed the same words (enrichment/claims.collapse_repeats)."""

    id: str
    article_id: str
    source_name: str
    url: str | None
    published_at: str | None


class ClaimOut(BaseModel):
    """One thing somebody said, as the article said it.

    VERIFIED FIELDS ONLY. quote_text is checked verbatim against the article at
    write time (enrichment/claims.py); the offsets are repaired from it rather
    than trusted; source and published_at come from raw_items. The extractor
    also emits `stance` and `said_at`, and they are NOT here: they are model
    opinions verify_claims never checks, and putting a guess on the same line as
    a verified quote lends the guess the quote's credibility. That credibility
    is the whole point of the section.
    """

    # The quote's address, /story/<event>/quote/<id>: a hash of its words, so a
    # newer report cannot renumber a link someone already shared.
    id: str
    quote_text: str
    quote_start: int | None
    quote_end: int | None
    # The words around the quote in the article's own text, so a reader can see
    # it in place without leaving; empty when the span could not be re-verified.
    context_before: str = ""
    context_after: str = ""
    article_id: str
    source_name: str
    url: str | None
    published_at: str | None
    # THE LANGUAGE THE ARTICLE PRINTED THESE WORDS IN (`raw_items.language`).
    # It is NOT a claim about the language they were SPOKEN in, and the
    # difference is the whole point: an outlet's own translation passes the
    # verbatim check in enrichment/claims.py perfectly, because that check asks
    # whether the words are in THIS ARTICLE, not whether they are the speaker's.
    # Printing the language is what stops a Kannada rendering of an Italian
    # sentence from reading as Giorgia Meloni's exact words. Null for a row
    # whose source never carried one.
    lang: str | None = None
    # Two quotes with the same `utterance` are ONE statement printed in two
    # languages (enrichment/renderings.py) — at most one of them can be the words
    # as spoken, which is arithmetic and not a model's opinion. Null when the
    # quote is alone or its card has not been judged.
    utterance: str | None = None
    # A confident NO to "were these words spoken in the language printed?": the
    # outlet's translation, labelled as one. One-sided by founder decision
    # D-quote-4 — a model may downgrade a claim, never assert which language was
    # spoken — so false means "not shown to be a translation", never "original".
    translated: bool = False
    # The other reports that printed these words, earliest first. This row's
    # own report is the earliest of all of them.
    also_in: list[QuoteSource] = []
    # How the article gives the words. "direct": inside its quotation marks, the
    # only kind an English article is shown. "reported": an Indian-language
    # article's "X said that…" (founder decision 28 Sep), the article's report of
    # what was said — the web never prints it inside quotation marks.
    speech: Literal["direct", "reported"] = "direct"


class EntityQuote(ClaimOut):
    """A quote on an actor's page: the story page's row for it, unchanged, plus
    the record it is on and its `[n]` there (the index the record's own
    Coverage list and quotes print)."""

    event_id: str
    event_title: str
    source_index: int | None = None


class SpeakerClaims(BaseModel):
    speaker: str
    # Who they are, as the articles put it ("Vice President of the United
    # States"): the most-repeated non-empty role across the speaker's claims.
    role: str | None = None
    claims: list[ClaimOut]
    # Every language this speaker is quoted in here, English first then by how
    # many quotes each carries — the same order `claims` is interleaved in. One
    # entry is the ordinary case and the card says nothing; two or more is the
    # case that needs labelling.
    languages: list[str] = []


class FollowUpRef(BaseModel):
    id: str
    title: str
    first_seen_at: str  # when Prism processed it; kept for older clients
    first_published_at: str | None = None  # when it was first reported, the order the lists use
    source_count: int | None


class FollowUps(BaseModel):
    """Records the verifier judged to be earlier or later developments of this
    one (correlation/consumer._link_follow_up; event_links method 'verified'),
    in the order they were first reported. Never the LLM thread-linker's links,
    never shared actors alone."""
    earlier: list[FollowUpRef] = []
    later: list[FollowUpRef] = []


class CyberCvss(Stored):
    score: float | None = None
    vector: str | None = None
    severity: str | None = None


class CyberAffected(Stored):
    vendor: str | None = None
    product: str | None = None
    versions: str | None = None


class CyberExploitation(Stored):
    known_exploited: bool | None = None
    kev_listed: bool | None = None
    poc_public: bool | None = None


class CyberRemediation(Stored):
    fix_available: bool | None = None
    action: str | None = None
    workaround: str | None = None


class CyberControl(BaseModel):
    """Not `Stored`: every reply carries all three keys (a stored item missing one, never
    seen in production, reads as "" instead of failing the record), so the schema says required."""

    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    framework: str = ""
    control: str = ""
    relevance: str = ""


class CyberFacts(Stored):
    """projection.cyber: the cyber lens's extracted facts, folded over the
    members (correlation/consumer.py; enrichment/schemas.CyberLens)."""

    cve_ids: list[str] | Absent = None
    cvss: CyberCvss | Absent = None
    affected: list[CyberAffected] | Absent = None
    exploitation: CyberExploitation | Absent = None
    weakness: list[str] | Absent = None
    remediation: CyberRemediation | Absent = None
    control_mapping: list[CyberControl] | Absent = None


class FinancePriceImpact(Stored):
    direction: str | None = None
    magnitude: str | None = None
    confidence: float | None = None


class FinanceFacts(Stored):
    """projection.finance: the markets lens's extracted facts (enrichment/schemas.FinanceLens)."""

    tickers: list[str] | Absent = None
    sector: str | Absent = None
    catalyst: str | Absent = None
    price_impact: FinancePriceImpact | Absent = None


class ProjectionCoverage(Stored):
    origins: dict[str, int] | None = None
    unknown: int | None = None
    single_origin: bool | None = None


class Headline(Stored):
    """The newest member's headline in one language."""

    lang: str | None = None
    title: str | None = None
    source_slug: str | None = None
    published_at: str | None = None


class LensCite(Stored):
    """One line of a lens brief and the reports it came from (correlation/cites.py)."""

    text: str | None = None
    cites: list[str] | None = None
    method: str | None = None
    supported: bool | None = None


# Projection keys the writers store but no reader gets, the record's API or Ask: the account
# count waits for its held-out read (T-014 phase 3). Not fields of EventProjection.
PROJECTION_NOT_SERVED = frozenset({"independent_count"})


class EventProjection(Stored):
    """events.projection as stored. Written by correlation/consumer.py (the
    computed keys, and analysed_members after an analysis) and
    correlation/briefs.py (lens_briefs, lens_points, lens_cites)."""

    coverage: ProjectionCoverage | None = None
    source_count: int | Absent = None
    role_interests: list[str] | None = None
    event_type: str | None = None
    cyber: CyberFacts | None = None
    source_slugs: list[str] | None = None
    finance: FinanceFacts | None = None
    lens_briefs: dict[str, str] | None = None
    lens_points: dict[str, list[str]] | None = None
    headlines: list[Headline] | None = None
    languages: list[str] | None = None
    latest_published_at: str | None = None
    lens_cites: dict[str, list[LensCite]] | None = None
    # The members the last analysis that wrote something ran over; absent until then
    # (correlation/consumer._analyze_event; tools/repair_attaches removes it).
    analysed_members: int | None = None


class EventDetail(BaseModel):
    id: str
    # Asks to be indexed: two outlets or more (common/outlets.record_indexable).
    indexable: bool
    title: str
    # Whose words the title holds: "prism" when written from the reports,
    # None when it is the first report's own headline.
    headline_by: str | None = None
    summary: str | None
    sector: str | None
    subsector: str | None
    # The subject node (`politics.elections`): the record links it and its trail
    # follows it, so the subject pages under the six groups are reachable.
    subject_path: str | None = None
    image_url: str | None
    regions: list[str]
    occurred_at: str | None
    # When it was first reported: the earliest report's own time inside the
    # record's window (correlation/chronology.py), else when Prism first saw it.
    first_published_at: str | None = None
    last_updated_at: str
    projection: EventProjection | None
    lens_briefs: dict[str, str]
    lens_points: dict[str, list[str]]
    available_lenses: list[str]
    coverage: CoverageOut | None
    entities: list[EntityOut]
    # No story timeline here. GET /trending/{slug} owns the arc and builds it from
    # the story's FROZEN member_event_ids; this route would have built the same arc
    # from a second member set, so the two could disagree about which developments
    # exist. One owner, no divergence. thread/related went with it — the timeline
    # superseded them and nothing ever read them.
    #
    # What the ticket DOES carry is the way to that owner: the slug of the
    # canonical story this event belongs to, so the story page can fetch the
    # route from /trending/{slug} — the same arc the share page shows. None when
    # no story holds the event.
    story_slug: str | None = None
    # "Earlier / Later in this story": follow-ups on the verifier's word, until
    # the story layer itself is verified (common/stories.STORY_BOUNDARY_STATUS).
    follow_ups: FollowUps = FollowUps()
    # The denominator: how many outlets Prism monitors, so "2 outlets" reads as
    # "2 of 27 monitored" and never as everyone who covered it. The collector's
    # last poll is NOT here: it moves every five minutes and would change the
    # record's ETag with it (T-033-b); the web reads it from /sources.
    monitored_outlets: int | None = None
    # Editorial corrections, newest first (api/routes/corrections.py).
    corrections: list[CorrectionOut] = []
    sources: list[SourceRef]
    perspectives: list[PerspectiveOut]
    impacts: list[ImpactOut]
    # READER-TIER. Claims are evidence, not lens depth: the paid tier is the
    # reading of the story, the verbatim record of who said what is free. Grouped
    # by speaker STRING because within one event the name is consistent enough
    # (measured: 3% of events carry one person under two strings, all
    # punctuation variants); folding across a story is the QID ledger's job.
    claims: list[SpeakerClaims]
    # Quote links shared before 2026-09-27 addressed a quote by its position,
    # `<speaker>-<quote>`, in the unchecked card; each maps to the id of the row
    # now holding its words. A withdrawn quote has no entry.
    quote_aliases: dict[str, str] = {}
    # READER-TIER too, for the same reason: what the news podcasts said about
    # this story, in their own words, is evidence. Empty unless the pipeline is
    # on and the gold_clips gate has been passed.
    clips: list[ClipOut] = []
    # READER-TIER, same footing as clips: what the official accounts said on X,
    # as written. Empty unless PRISM_X_ENABLED on this service and the
    # gold_xposts gate has been passed.
    x_posts: list[XPostOut] = []


class BriefResponse(BaseModel):
    lens: str
    brief: str | None
    points: list[str] = []
    cached: bool
    # The lens's extracted facts (tickers, catalyst, CVSS, KEV, affected
    # products): projection.finance / projection.cyber, which the record strips
    # for anyone who has not opened the lens. Served here, behind the same gate.
    facts: CyberFacts | FinanceFacts | None = None  # chosen by the lens (events._brief_of)
    # Asked with generate=false and nothing written yet: the facts are here,
    # the prose comes from a second request that writes it.
    pending: bool = False


class QuestionsResponse(BaseModel):
    questions: list[str]


class PulseRow(BaseModel):
    """A record on Market Pulse: what happened, how corroborated, and Prism's
    reading of it — a word and the model's confidence, never a price."""

    id: str
    headline: str
    catalyst: str | None = None  # in words ("Regulatory action")
    reading: str | None = None  # positive | negative | mixed
    confidence: float | None = None
    why: str | None = None
    outlets: int  # distinct mastheads
    single_source: bool
    published_at: str | None = None


class PulseCompany(PulseRow):
    symbol: str
    exchange: str
    company: str


class PulseWindow(BaseModel):
    start: str
    end: str


class PulseCounts(BaseModel):
    companies: int
    stories: int
    outlets: int


class DigestResponse(BaseModel):
    """Market Pulse: the last 24 hours of business and finance reporting as a
    ticker board, most-corroborated first, and at most three lines read from it."""

    window: PulseWindow
    counts: PulseCounts
    companies: list[PulseCompany] = []
    market_wide: list[PulseRow] = []
    read: list[str] = []
    generated_at: str | None = None


class AskRequest(BaseModel):
    question: str = Field(max_length=500)  # bounds the input tokens; a real question fits
    session_id: str | None = None


# --- trending -----------------------------------------------------------------
# These two routes served bare dicts until now: the only description of their
# shape lived in web/src/lib/api.ts, so the client and the server could disagree
# and nothing would say so. StoryTimeline and BranchTree — the two most
# structural screens — are the consumers.
#
# A response_model DROPS any field it does not declare, silently. That makes an
# incomplete model here worse than no model at all, so every field below is
# matched against both the producer (correlation/threads.py) and the TypeScript
# interface, and test_trending_contract.py asserts the served key sets exactly.


class RouteNodeOut(BaseModel):
    """One member of a story's route, enough to draw its glyph: the branch tree's
    node plus the day it happened, so the client reads it with the same routeShape
    the route page uses and the glyph is the map in miniature."""

    id: str
    parent_id: str | None
    off_spine: bool
    occurred_at: str | None


class RouteOut(BaseModel):
    root_id: str
    nodes: list[RouteNodeOut]


class StoryPhoto(BaseModel):
    """One outlet's photograph of one development, credited, for the stack on a story row."""

    url: str
    article_url: str | None = None
    outlet: OutletRef | None = None


class TrendingStoryOut(BaseModel):
    slug: str
    label: str
    # Up to four distinct photographs across the story's developments (one per
    # publisher first, placeholders out): the row's stack (DESIGN.md § Images).
    photos: list[StoryPhoto] = []
    cast: list[str] = []
    # Mastheads that reported it (api/queries/stories.story_counts), else the stored count.
    source_count: int
    velocity: int  # distinct new outlets in the last 6h
    developments: int
    # First report to latest, inclusive: the same figure as the story page's counts.days.
    days: int | None = None
    sector: str | None
    hero_title: str | None
    hero_image: str | None
    hero_event_id: str | None = None
    first_seen_at: str | None = None
    last_updated_at: str | None = None
    # Always None: no route is served; kept in the contract.
    route: RouteOut | None = None
    # Story boundaries remain provisional until the recent two-labeller set
    # passes its precision gate. Clients must not render chronology otherwise.
    boundary_status: str = "provisional"
    # A founder's pin (api/routes/admin_stories.py): it leads the list while the pin holds.
    pinned: bool = False
    # Asks to be indexed: common/stories.story_indexable.
    indexable: bool = False


class TrendingResponse(BaseModel):
    stories: list[TrendingStoryOut]


class StoryDevelopmentOut(BaseModel):
    id: str
    title: str
    sector: str | None
    occurred_at: str | None
    # When it was first reported; the developments are in this order.
    first_published_at: str | None = None
    image_url: str | None
    is_current: bool
    # The causal note from event_links, rendered as "↳ {why}" under the
    # development it explains. 563 usable notes in production.
    why: str | None = None
    # How many outlets filed this development: the station's weight on the route map.
    source_count: int = 1
    # What kind of development it is in its story: event, investigation, response,
    # diplomacy, people, reactions, politics, impact or explainer (correlation/verify.FACETS).
    facet: str | None = None


class StoryDevelopmentsPage(BaseModel):
    """GET /api/v1/trending/{slug}/developments: one page, newest first, and the cursor
    for the next (None on the last). No header: the story page already has it."""

    developments: list[StoryDevelopmentOut]
    next_before: str | None = None


class BranchNodeOut(BaseModel):
    id: str
    parent_id: str | None
    off_spine: bool
    depth: int


class BranchShapeOut(BaseModel):
    """Counted, never summarised — the readout prints these verbatim."""

    developments: int
    branches: int
    satellites: int
    max_depth: int


class BranchTreeOut(BaseModel):
    root_id: str
    nodes: list[BranchNodeOut]
    shape: BranchShapeOut


class RelatedStoryOut(BaseModel):
    """A different story that touches this one: by a causal note the thread
    linker wrote across the boundary, or by cast the two share. Never drawn on
    the route; said beside it."""

    slug: str
    label: str
    developments: int
    source_count: int
    velocity: int
    last_updated_at: str | None
    shared_cast: list[str] = []
    causal: bool = False


class StoryOutlet(BaseModel):
    """One outlet's share of a story: who it is and how many of its reports are in it."""

    outlet: OutletRef
    reports: int


class StoryCountsOut(BaseModel):
    """The whole story's counts, whatever page is served (api/queries/stories.story_counts)."""

    days: int | None  # first report to latest, inclusive; None with no developments
    developments: int
    outlets: int  # distinct mastheads (publishers) among `outlets`
    languages: int


class FacetCountOut(BaseModel):
    facet: str
    n: int


class StoryEndOut(StoryDevelopmentOut):
    """The story's newest or oldest record, with its own counts."""

    headline_by: str | None = None  # 'prism' when written from the reports, else the first report's own
    lead_outlet: str | None = None  # the outlet whose own headline the title is; None when no report carries it
    headline_lang: str | None = None  # the title's language: 'en' for Prism's, the report's for an outlet's own
    reports: int
    outlets: int
    languages: int


class CastRef(BaseModel):
    name: str
    slug: str | None = None  # the actor's page, where an entity row matches the name
    indexable: bool  # that page asks to be indexed; a link to a stub is nofollow


class TrendingStoryDetail(BaseModel):
    id: str  # the served story's id, the same for every reader (POST /me/reads takes it)
    slug: str
    canonical_slug: str  # if != the requested slug, the client should redirect
    label: str
    cast: list[str] = []
    cast_refs: list[CastRef] = []
    # The story's photographs (up to eight, credited, placeholders out) and
    # who reported it, one entry per masthead and language, most reports first —
    # the header's deck and the rail.
    photos: list[StoryPhoto] = []
    outlets: list[StoryOutlet] = []
    sector: str | None
    source_count: int
    velocity: int
    status: str
    # One page, newest first; `next_before` is the cursor for the next, None on the last.
    developments: list[StoryDevelopmentOut] = []
    next_before: str | None = None
    counts: StoryCountsOut
    facets: list[FacetCountOut] = []  # the whole story's, most first
    latest: StoryEndOut | None = None
    first: StoryEndOut | None = None
    timeline_cast: list[str] = []
    # Always None: no branch tree is served. The client prints the flat
    # timeline, so null is a real value, not an error.
    branches: BranchTreeOut | None = None
    related: list[RelatedStoryOut] = []
    boundary_status: str = "provisional"
    # Asks to be indexed: common/stories.story_indexable.
    indexable: bool = False


# ── State hubs and the day archive (api/routes/hubs.py) ──────────────────────
# Every key is always sent; a count Prism did not take is null, never 0.


class StateHubCount(BaseModel):
    code: str
    name: str
    slug: str
    multi_outlet: int
    indexable: bool  # at or over `floor`


class StateHubs(BaseModel):
    floor: int
    window_days: int
    states: list[StateHubCount]


class SubjectCount(BaseModel):
    root: str
    count: int


class HubDesk(BaseModel):
    publisher: str
    name: str
    language: str | None


class HubSpeaker(BaseModel):
    slug: str
    name: str
    records: int
    indexable: bool


class StateHubPage(StateHubCount):
    qid: str | None
    window_days: int
    floor: int
    records: int  # placed in the state in the window, one outlet or more
    subjects: list[SubjectCount]
    languages: list[str]
    desks: list[HubDesk]
    speakers: list[HubSpeaker]
    speakers_window: int
    items: list[FeedItem]


class ArchiveReading(BaseModel):
    date: str
    read: bool
    whole_day: bool
    read_from: str | None
    read_to: str | None
    settled: bool
    records: int | None
    multi_outlet: int | None
    indexable: bool


class ArchiveIndex(BaseModel):
    first_day: str | None
    today: str
    floor: int
    days: list[ArchiveReading]


class ArchiveDay(ArchiveReading):
    floor: int
    prev: str | None
    next: str | None
    next_is_today: bool
    single_source: int | None
    languages: int | None
    items: list[FeedItem]


class EditionHeadline(BaseModel):
    text: str
    lang: str | None
    outlet: str


class EditionQuote(BaseModel):
    text: str
    lang: str | None
    speaker: str
    role: str | None
    outlet: str
    published_at: str | None


class EditionStory(BaseModel):
    slug: str
    name: str
    developments: int


class EditionPhoto(BaseModel):
    url: str
    credit: str  # the outlet that took it; a photograph is never printed without it


class EditionItem(BaseModel):
    id: str
    subject: str | None
    outlets: int
    languages: int
    latest_published_at: str | None
    headline: EditionHeadline | None
    quote: EditionQuote | None
    story: EditionStory | None
    photo: EditionPhoto | None = None  # the lead only; absent from documents written before it existed


class EditionOut(BaseModel):
    """The day's edition in one language (correlation/edition.py, T-038), as stored."""

    date: str
    lang: str
    version: int
    updated_at: str
    outlets_read: int
    items: list[EditionItem]
