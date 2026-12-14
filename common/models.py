"""SQLAlchemy ORM models — prototype subset of docs/DB-SCHEMA.md.

Deferred tables (users, plans, alerts, subscriptions, user_event_scores,
feed_items, role_lenses) bolt on later; the schema is additive by design.
"""

import uuid
from datetime import date, datetime, time

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Text,
    Time,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from common.config import get_settings

EMBED_DIM = get_settings().prism_embed_dim


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


def uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


# ── Ingestion layer ──────────────────────────────────────────────────


class Source(TimestampMixin, Base):
    __tablename__ = "sources"
    __table_args__ = (CheckConstraint("NOT enabled OR url IS NOT NULL", name="ck_sources_enabled_has_url"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    slug: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(Text, nullable=False)  # rss (cve_feed: rows of the removed NVD/KEV collectors)
    # The masthead behind the feed. The Hindu ships six regional feeds that
    # republish one another, so corroboration counts publishers, not feeds.
    # Defaults to the slug, so an unrelated source counts for itself.
    publisher: Mapped[str | None] = mapped_column(Text)
    country: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str | None] = mapped_column(Text)
    reliability: Mapped[dict | None] = mapped_column(JSONB)
    watermark: Mapped[dict | None] = mapped_column(JSONB)  # per-source incremental cursor
    # The registry (T-015): the row is the feed. Off by default, so a row with no
    # url (the CVE rows) is never collected; a set sector skips the LLM gate.
    url: Mapped[str | None] = mapped_column(Text)
    sector: Mapped[str | None] = mapped_column(Text)
    subsector: Mapped[str | None] = mapped_column(Text)
    state: Mapped[str | None] = mapped_column(Text)  # ISO 3166-2, the feed's desk
    enabled: Mapped[bool] = mapped_column(Boolean, server_default="false", nullable=False)
    paused_reason: Mapped[str | None] = mapped_column(Text)


class RawItem(TimestampMixin, Base):
    __tablename__ = "raw_items"
    __table_args__ = (UniqueConstraint("source_id", "external_id", name="uq_raw_items_source_external"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    source_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sources.id"), nullable=False)
    external_id: Mapped[str] = mapped_column(Text, nullable=False)
    url: Mapped[str | None] = mapped_column(Text)
    # Comparison key only; `url` remains the exact publisher observation.
    url_canonical: Mapped[str | None] = mapped_column(Text)
    url_canonical_version: Mapped[int | None] = mapped_column(Integer)
    image_phash: Mapped[str | None] = mapped_column(Text)  # 64-bit dHash of image_url, hex; common/imagehash.py
    title: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str | None] = mapped_column(Text)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    observed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    raw: Mapped[dict] = mapped_column(JSONB, nullable=False)  # untouched source payload
    image_url: Mapped[str | None] = mapped_column(Text)
    relevance: Mapped[str] = mapped_column(Text, default="pending", nullable=False)  # pending|relevant|rejected|duplicate|failed (failed: given up, ingestion/runner._given_up)
    # A dedicated stage clock. ``updated_at`` is not classification time: later
    # enrichment can update this row when it discovers an image.
    classified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    classification: Mapped[dict | None] = mapped_column(JSONB)
    # When an enrichment delivery took this item to extract: a lease, see enrichment/consumer.py.
    extract_claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Article(TimestampMixin, Base):
    __tablename__ = "articles"

    id: Mapped[uuid.UUID] = uuid_pk()
    raw_item_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("raw_items.id"), nullable=False)
    clean_text: Mapped[str] = mapped_column(Text, nullable=False)
    retrieval_tier: Mapped[str] = mapped_column(Text, default="direct", nullable=False)  # direct|proxy|archive|body
    word_count: Mapped[int] = mapped_column(Integer, nullable=False)
    # The extractor's English headline + summary, embedded: what the verified
    # matching tier retrieves on (correlation/verify.py). Not the body — see there.
    gist_embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBED_DIM))
    # What the fetched page says about itself: canonical URL, dates, author, outbound links (enrichment/fulltext.py).
    meta: Mapped[dict | None] = mapped_column(JSONB)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class ArticleChunk(TimestampMixin, Base):
    __tablename__ = "article_chunks"
    __table_args__ = (UniqueConstraint("article_id", "chunk_index", name="uq_article_chunks_article_idx"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    article_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("articles.id"), nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBED_DIM))


# ── Enrichment layer ─────────────────────────────────────────────────


class Enrichment(TimestampMixin, Base):
    __tablename__ = "enrichments"

    id: Mapped[uuid.UUID] = uuid_pk()
    article_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("articles.id"), nullable=False)
    event_type: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[date | None] = mapped_column(Date)
    sentiment: Mapped[float | None] = mapped_column(Float)  # no longer written since T-012; the column goes in T-028
    shared_fields: Mapped[dict | None] = mapped_column(JSONB)  # claims, regions, entities, and the extracted facts (enrichment/facts.py)
    lens_fields: Mapped[dict | None] = mapped_column(JSONB)  # keyed by lens, e.g. {"cyber": {...}}
    raw_model_output: Mapped[dict | None] = mapped_column(JSONB)  # for reproducibility
    model: Mapped[str | None] = mapped_column(Text)  # provider + model id, for auditability


# ── Canonical event layer ────────────────────────────────────────────


class Event(TimestampMixin, Base):
    __tablename__ = "events"

    id: Mapped[uuid.UUID] = uuid_pk()
    title: Mapped[str] = mapped_column(Text, nullable=False)
    # Whose words `title` holds: NULL = the first report's own headline,
    # 'prism' = written from the reports (founder decision 1b, 2026-09-17).
    headline_by: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    sector: Mapped[str | None] = mapped_column(Text)
    subsector: Mapped[str | None] = mapped_column(Text)
    # The subject tree path (common/subjects.py), e.g. "civic.crime.violent".
    # `sector`/`subsector` above are derived from it (migration b4d18e7c3f20).
    subject_path: Mapped[str | None] = mapped_column(Text)
    subject_confidence: Mapped[float | None] = mapped_column(Float)
    regions: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    image_url: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[date | None] = mapped_column(Date)
    first_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    last_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # When the record was first REPORTED: the earliest member's own publication
    # time within [first_seen_at - 7 days, first_seen_at + 1 hour], else
    # first_seen_at (correlation/chronology.py). first_seen_at is when Prism
    # processed it, which after a backlog is hours late. Deferred: only the API
    # container migrates, and a worker loading Event before the column exists
    # would fail every attach.
    first_published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), deferred=True)
    # The Breaking marker's four columns: no longer written since T-021 (the loop failed its
    # shadow read, docs/evals/breaking-shadow-read-2026-12-12.md); the columns go in T-028.
    breaking_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), deferred=True)
    breaking_outlets: Mapped[int | None] = mapped_column(Integer, deferred=True)
    breaking_languages: Mapped[int | None] = mapped_column(Integer, deferred=True)
    breaking_sudden: Mapped[float | None] = mapped_column(Float, deferred=True)
    projection: Mapped[dict | None] = mapped_column(JSONB)  # promoted shared + lens fields for serving
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBED_DIM))
    # Set when this record was folded into another it duplicates
    # (correlation/merge.py). The row stays: its URL redirects, lists skip it.
    merged_into: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("events.id", ondelete="SET NULL")
    )


class EventMembership(TimestampMixin, Base):
    __tablename__ = "event_memberships"
    # The unique constraint leads with event_id, so it cannot answer "which event
    # holds this article?" — a b-tree only helps from its leading column. Both
    # _match_by_url and _match_by_entities ask exactly that, per ingested article.
    __table_args__ = (
        UniqueConstraint("event_id", "article_id", name="uq_event_memberships_event_article"),
        # One event per article — the invariant the consumer's "concurrency 1"
        # comment stood in for (migration a7c3e91d4b28).
        UniqueConstraint("article_id", name="uq_event_memberships_article"),
        Index("ix_event_memberships_article", "article_id"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    article_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("articles.id"), nullable=False)
    match_type: Mapped[str] = mapped_column(Text, nullable=False)  # cve_id|url_exact|title_time|headline_xlang|embedding|entity_overlap|verified|escalated|new_event
    match_score: Mapped[float | None] = mapped_column(Float)
    is_survivor: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class EventLink(TimestampMixin, Base):
    """Cross-event thread edge (war → markets-drop coverage, etc.).

    relation: leads_to | related | none. 'none' rows persist LLM
    rejections so a candidate pair is never re-asked.
    """

    __tablename__ = "event_links"
    __table_args__ = (UniqueConstraint("from_event_id", "to_event_id", name="uq_event_links_pair"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    from_event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False, index=True)
    to_event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False, index=True)
    relation: Mapped[str] = mapped_column(Text, nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float)
    rationale: Mapped[str | None] = mapped_column(Text)
    # 'thread' (the LLM thread-linker) or 'verified' (a follow-up Jev confirmed
    # at attach, correlation/consumer._link_follow_up).
    method: Mapped[str] = mapped_column(Text, nullable=False, server_default="thread")


# ── Perspective and impact graph ─────────────────────────────────────


class Entity(TimestampMixin, Base):
    __tablename__ = "entities"

    id: Mapped[uuid.UUID] = uuid_pk()
    slug: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    entity_type: Mapped[str] = mapped_column(Text, nullable=False)  # person|company|organization|government|place|product|ticker
    aliases: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    meta: Mapped[dict | None] = mapped_column("metadata", JSONB)
    # Canonical identity. NULL is a normal outcome, not an error: Wikidata covers
    # 72% of the entities that can form an edge, and the rest stay on their slug.
    # `resolution` records HOW a link was made, because a fold is unrecoverable
    # once mentions are repointed and "which of these was a tie-break" must stay
    # answerable without re-deriving it.
    qid: Mapped[str | None] = mapped_column(Text)
    resolution: Mapped[str | None] = mapped_column(Text)
    # Set when this row was folded into another sharing its QID. The row is kept
    # rather than deleted (other tables reference it, and it still holds a name
    # real articles used), so without this pointer the next article naming the
    # variant would land here and reopen the split. Same shape as
    # `Story.merged_into`, one level down.
    merged_into: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("entities.id", ondelete="SET NULL")
    )


class ArticleEntity(TimestampMixin, Base):
    """An actor named by ONE article.

    event_entities says an event has ever touched an actor; this says which
    article named it. The distinction is the whole point: without it an actor
    inherited from a single wrongly-absorbed article counts for the event
    forever, so every bad merge widens the opening for the next.
    """

    __tablename__ = "article_entities"
    __table_args__ = (UniqueConstraint("article_id", "entity_id", name="uq_article_entities"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    article_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("articles.id", ondelete="CASCADE"), nullable=False
    )
    entity_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(Text, nullable=False, default="affected")


class EventEntity(TimestampMixin, Base):
    __tablename__ = "event_entities"
    __table_args__ = (
        UniqueConstraint("event_id", "entity_id", name="uq_event_entities_event_entity"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("entities.id"), nullable=False)
    role: Mapped[str] = mapped_column(Text, nullable=False)  # subject|affected|actor|source_cited
    provenance: Mapped[dict | None] = mapped_column(JSONB)


class Story(TimestampMixin, Base):
    """A durable, shareable story; `slug` is frozen at creation. Records join one
    at birth in correlation/stories.py; a merge points `merged_into` at the
    survivor (correlation/story_merge.py); a story is never deleted."""

    __tablename__ = "stories"

    id: Mapped[uuid.UUID] = uuid_pk()
    slug: Mapped[str] = mapped_column(Text, unique=True, nullable=False)  # frozen at creation
    label: Mapped[str] = mapped_column(Text, nullable=False)  # extractive cast (refines over time)
    cast_: Mapped[list] = mapped_column("cast", JSONB, nullable=False)  # protagonist names
    member_event_ids: Mapped[list] = mapped_column(JSONB, nullable=False)
    hero_event_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    sector: Mapped[str | None] = mapped_column(Text)
    regions: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    source_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    velocity: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(Text, default="active", nullable=False)  # active|dormant
    merged_into: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    first_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    last_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # A story persists from its first record (correlation/stories.py); a running story
    # (a war, a tournament) is judged on a founder-written scope instead.
    anchor_event_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("events.id"))
    scope: Mapped[str | None] = mapped_column(Text)
    # A founder's pin on /trending (api/routes/admin_stories.py): leads the list until then.
    pinned_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The list's count inputs and picked photos (api/queries/stories.refresh_summaries); NULL = counted live.
    summary: Mapped[dict | None] = mapped_column(JSONB)
    # The SUM of the live members' founder gists, the stored centroid (cosine distance
    # is scale-free); NULL = unknown, healed by refresh_stories (correlation/stories.py).
    gist_sum: Mapped[list[float] | None] = mapped_column(Vector(EMBED_DIM))


class Perspective(TimestampMixin, Base):
    __tablename__ = "perspectives"

    id: Mapped[uuid.UUID] = uuid_pk()
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    label: Mapped[str] = mapped_column(Text, nullable=False)  # e.g. "vendor framing", "researcher framing"
    origin_country: Mapped[str | None] = mapped_column(Text)
    stance: Mapped[str | None] = mapped_column(Text)
    member_articles: Mapped[list[uuid.UUID] | None] = mapped_column(ARRAY(UUID(as_uuid=True)))
    summary: Mapped[str | None] = mapped_column(Text)


class Impact(TimestampMixin, Base):
    __tablename__ = "impacts"

    id: Mapped[uuid.UUID] = uuid_pk()
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("entities.id"))
    effect: Mapped[str] = mapped_column(Text, nullable=False)
    direction: Mapped[str | None] = mapped_column(Text)  # positive|negative|mixed
    horizon: Mapped[str | None] = mapped_column(Text)  # immediate|days|weeks|longer
    confidence: Mapped[float | None] = mapped_column(Float)
    parent_impact_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("impacts.id"))
    provenance: Mapped[dict | None] = mapped_column(JSONB)


# ── Agent layer ──────────────────────────────────────────────────────


class AgentSession(TimestampMixin, Base):
    __tablename__ = "agent_sessions"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_ref: Mapped[str | None] = mapped_column(Text)  # placeholder until real users exist
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class AgentMessage(TimestampMixin, Base):
    __tablename__ = "agent_messages"

    id: Mapped[uuid.UUID] = uuid_pk()
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("agent_sessions.id"), nullable=False)
    role: Mapped[str] = mapped_column(Text, nullable=False)  # user|assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    cited_source_ids: Mapped[list[uuid.UUID] | None] = mapped_column(ARRAY(UUID(as_uuid=True)))


# ── Product & monetization layer (freemium build) ────────────────────


class User(TimestampMixin, Base):
    """Account identity. The magic-link auth flow attaches in a later PR; this is
    the minimal stable row that quota/subscriptions reference (replaces the
    AgentSession.user_ref='default' placeholder)."""

    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("apple_sub", name="uq_users_apple_sub"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    # Collected at sign-up to curate professional news lists later. profession is
    # a slug from common.professions; nullable for pre-existing rows.
    name: Mapped[str | None] = mapped_column(Text)
    profession: Mapped[str | None] = mapped_column(Text)
    # Onboarding (collected after magic-link verify). languages is ordered by
    # preference — languages[0] is the reader's primary. state is ISO 3166-2.
    languages: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    state: Mapped[str | None] = mapped_column(Text)
    consented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # T-035 phase 2a: consent to keep reading history (table reads), and the profile the web kept locally.
    reads_consented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    muted_subjects: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    interests: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    lens: Mapped[str | None] = mapped_column(Text)
    scope: Mapped[str | None] = mapped_column(Text)
    edition_time: Mapped[time | None] = mapped_column(Time)
    # The week's record by email (common/weekly_digest.py): the consent record
    # (on, and off once withdrawn) and the ISO week last sent (migration d7e2b4c81f05).
    digest_opted_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    digest_unsubscribed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    digest_last_week: Mapped[str | None] = mapped_column(Text)
    # Sign in with Apple's stable subject (the id token's `sub`); migration e56d10a8ab6c.
    apple_sub: Mapped[str | None] = mapped_column(Text)


class UsageQuota(TimestampMixin, Base):
    """RETIRED 2026-09-27: no longer read or written. The lens meter counts
    lens_unlocks in a rolling day (common/quota.py); drop the table when
    convenient. Was: a per-account lifetime pro-lens sample cap (D4/D13).

    Decremented with a single atomic ``UPDATE ... WHERE remaining > 0 RETURNING``
    (see common/quota.py) so two concurrent viewers of the same event+lens can
    never double-spend the last sample. Server-side + per-account by construction;
    never device/IP, which would be farmable and reopen the unbounded-LLM-bill hole.
    """

    __tablename__ = "usage_quota"
    __table_args__ = (UniqueConstraint("user_id", name="uq_usage_quota_user"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    remaining: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    period_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class AuthToken(TimestampMixin, Base):
    """Single-use magic-link token. Only the SHA-256 hash is stored — the raw
    token exists only in the emailed link (N3). Consumed on first successful
    verify; expired/consumed tokens never authenticate."""

    __tablename__ = "auth_tokens"

    id: Mapped[uuid.UUID] = uuid_pk()
    email: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Sign-up profile carried through the magic-link flow, applied when the token
    # creates a brand-new user.
    name: Mapped[str | None] = mapped_column(Text)
    profession: Mapped[str | None] = mapped_column(Text)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The emailed sign-in code, as an HMAC (common/auth.py); NULL on a link-only row.
    code_hash: Mapped[str | None] = mapped_column(Text)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")


class Session(TimestampMixin, Base):
    """A session. The client holds the raw token (Bearer header or HttpOnly
    cookie); we store its SHA-256 hash. Revocable by deleting the row. A native
    app's session names its device and slides its expiry on use; a web session
    leaves the device fields empty and keeps its fixed expiry."""

    __tablename__ = "sessions"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    device_id: Mapped[str | None] = mapped_column(Text)
    platform: Mapped[str | None] = mapped_column(Text)
    app_version: Mapped[str | None] = mapped_column(Text)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LensUnlock(TimestampMixin, Base):
    """One row per (user, event, lens) a reader has paid to open.

    WHY A ROW AND NOT JUST A DECREMENT. Charging per REQUEST means a page
    refresh costs a read and the free ones are gone before a reader has seen
    the feature work. This makes the unit of payment the thing the reader thinks
    they bought — an unlocked lens on a story — rather than an HTTP call. Since
    2026-09-27 the rows ARE the meter: common/quota.lens_reads_today counts the
    ones created in the last day.

    It also decouples payment from generation. The brief is generated once and
    cached on the event projection, shared by every reader; the read is spent
    once per reader. Those are different lifecycles and conflating them is what
    made the first design charge for a cache hit.

    UNIQUE on the triple, and the insert uses ON CONFLICT DO NOTHING: two tabs
    unlocking the same lens race, and the loser must read as "already unlocked",
    not as a 500.
    """

    __tablename__ = "lens_unlocks"
    __table_args__ = (
        UniqueConstraint("user_id", "event_id", "lens", name="uq_lens_unlock"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), nullable=False)
    lens: Mapped[str] = mapped_column(Text, nullable=False)


class CorpusMeta(TimestampMixin, Base):
    """Which embedding model produced the vectors currently in this database.

    Cosine distances are NOT comparable across models, and mixing two of them is
    silent: vectors still come out, neighbours are still returned, the feed just
    starts fusing unrelated stories. Measured when mE5 was first tried against
    mpnet's thresholds — 76 false merges against 3, a 25x increase, with nothing
    logged.

    Nothing records which model wrote a stored vector, so this does: one row,
    written by the re-embed, checked before any stage that writes more.
    """

    __tablename__ = "corpus_meta"
    __table_args__ = (CheckConstraint("id = 1", name="ck_corpus_meta_singleton"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    embed_model: Mapped[str] = mapped_column(Text, nullable=False)
    embed_dim: Mapped[int] = mapped_column(Integer, nullable=False)
    # The prefix matters as much as the model: `query:` and `passage:` put the
    # same text in different places, so a corpus embedded with one is not
    # comparable to a query embedded expecting the other.
    embed_prefix: Mapped[str | None] = mapped_column(Text)


class Watchlist(TimestampMixin, Base):
    """A user's followed ticker or sector — read-only follow (see their events on
    open). Push/alerts are Phase 2 (need delivery infra). One row per (user, kind,
    value); unique so following the same thing twice is a no-op."""

    __tablename__ = "watchlist"
    __table_args__ = (
        UniqueConstraint("user_id", "kind", "value", name="uq_watchlist_user_kind_value"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    kind: Mapped[str] = mapped_column(Text, nullable=False)  # ticker | sector
    value: Mapped[str] = mapped_column(Text, nullable=False)  # e.g. "SBIN" or "finance"


class Reader(Base):
    """Whoever follows: one account (`user_id`) or one signed-out browser
    (`token_hash`, sha256 of the HttpOnly `prism_reader` cookie); exactly one is
    set. `watchlist` above is a frozen snapshot copied into follows (T-035)."""

    __tablename__ = "readers"
    __table_args__ = (
        CheckConstraint("(user_id IS NULL) <> (token_hash IS NULL)", name="ck_readers_account_or_device"),
        Index("ix_readers_idle_device", "last_seen_at", postgresql_where=text("user_id IS NULL")),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    token_hash: Mapped[str | None] = mapped_column(Text, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Follow(Base):
    """One thing a reader follows. `sector` is the watchlist's legacy kind."""

    __tablename__ = "follows"
    __table_args__ = (
        UniqueConstraint("reader_id", "kind", "value", name="uq_follows_reader_kind_value"),
        CheckConstraint(
            "kind IN ('story', 'entity', 'subject', 'state', 'ticker', 'sector')", name="ck_follows_kind"
        ),
        Index("ix_follows_kind_value", "kind", "value"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    reader_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("readers.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    alerts: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Read(Base):
    """When an account last opened a story, and the newest development it saw (T-035).
    Kept only with consent and for common.readers.READS_RETENTION_DAYS."""

    __tablename__ = "reads"
    __table_args__ = (
        Index("ix_reads_story", "story_id"),
        Index("ix_reads_last_seen", "last_seen_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    # No foreign key on purpose: ON DELETE SET NULL would scan reads on every record delete.
    last_seen_development_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
