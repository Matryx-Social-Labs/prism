"""sources: the table is the registry (url, sector, subsector, state, enabled, paused_reason), seeded

Revision ID: d9fa96a99d12
Revises: c6d9e7b01c93
Create Date: 2026-12-12 00:00:00.000000

Until now the feed list lived in code (ingestion/rss.py FEEDS) and each source's
identity in ingestion/seed.py, upserted by the worker every cycle. Adding or
pausing a source meant a deploy. The row now carries the feed fields.

enabled defaults to false, so a row with no url can never be collected (the
CHECK makes that a rule). SOURCES is a frozen copy of FEEDS + seed.SOURCES as of
2026-12-12, generated from that code; this file imports no app code. The upsert
fills only rows whose url is still NULL: identity columns of an existing row
(later migrations fixed publishers) and any row already set are never touched,
so a second run gives the same rows.

A downgrade followed by an upgrade resets every row to this seed: pauses made
later are lost, and sources added later keep their row but lose url and enabled.
To roll back, run `alembic downgrade c6d9e7b01c93` from the NEW image before the old image is deployed.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, insert

revision: str = "d9fa96a99d12"
down_revision: str | None = "c6d9e7b01c93"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CHECK = "ck_sources_enabled_has_url"
COLUMNS = (
    "slug", "name", "source_type", "publisher", "country", "language", "reliability",
    "url", "sector", "subsector", "state", "enabled", "paused_reason",
)
FEED_FIELDS = ("url", "sector", "subsector", "state", "enabled", "paused_reason")

SOURCES: list[dict] = [
    {"slug": "thehindu", "name": "The Hindu", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/feeder/default.rss", "enabled": True},
    {"slug": "timesofindia", "name": "The Times of India", "source_type": "rss", "country": "IN", "language": "en", "url": "https://timesofindia.indiatimes.com/rssfeedstopstories.cms", "enabled": True},
    {"slug": "ndtv", "name": "NDTV", "source_type": "rss", "country": "IN", "language": "en", "url": "https://feeds.feedburner.com/NDTV-LatestNews", "enabled": True},
    {"slug": "hindustantimes", "name": "Hindustan Times", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml", "enabled": True},
    {"slug": "indianexpress", "name": "The Indian Express", "source_type": "rss", "country": "IN", "language": "en", "url": "https://indianexpress.com/section/india/feed/", "enabled": True},
    {"slug": "scroll", "name": "Scroll.in", "source_type": "rss", "country": "IN", "language": "en", "url": "https://feeds.feedburner.com/ScrollinArticles.rss", "enabled": True},
    {"slug": "deccanherald", "name": "Deccan Herald", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.deccanherald.com/feed", "enabled": True},
    {"slug": "deccanchronicle", "name": "Deccan Chronicle", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.deccanchronicle.com/rss_feed/", "enabled": True},
    {"slug": "telanganatoday", "name": "Telangana Today", "source_type": "rss", "country": "IN", "language": "en", "url": "https://telanganatoday.com/feed", "state": "IN-TG", "enabled": True},
    {"slug": "livemint", "name": "Mint", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.livemint.com/rss/news", "enabled": True},
    {"slug": "hindu_businessline", "name": "The Hindu BusinessLine", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.thehindubusinessline.com/news/feeder/default.rss", "enabled": True},
    {"slug": "businessstandard", "name": "Business Standard", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.business-standard.com/rss/latest.rss", "enabled": False, "paused_reason": "Answered 403 to every poll from 2026-09-24 because our User-Agent carried a URL (fixed 2026-09-29). Kept off until the first source wave."},
    {"slug": "economictimes", "name": "The Economic Times", "source_type": "rss", "country": "IN", "language": "en", "url": "https://economictimes.indiatimes.com/rssfeedstopstories.cms", "enabled": True},
    {"slug": "espncricinfo", "name": "ESPNcricinfo", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", "sector": "sports", "subsector": "cricket", "enabled": True},
    {"slug": "rbi", "name": "Reserve Bank of India", "source_type": "rss", "country": "IN", "language": "en", "reliability": {"funding": "state"}, "url": "https://www.rbi.org.in/pressreleases_rss.xml", "sector": "finance", "enabled": True},
    {"slug": "pib", "name": "Press Information Bureau", "source_type": "rss", "country": "IN", "language": "en", "reliability": {"funding": "state"}, "url": "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3", "enabled": False, "paused_reason": "Entries carry no date and no body, and the English URL redirects to Hindi without reg=3. Off until the first source wave gives it a page fetch for the date and text."},
    {"slug": "sebi", "name": "SEBI", "source_type": "rss", "country": "IN", "language": "en", "reliability": {"funding": "state"}, "url": "https://www.sebi.gov.in/sebirss.xml", "sector": "finance", "enabled": False, "paused_reason": "Release pages refuse our User-Agent, summaries are 50-200 characters, and the feed is mostly enforcement orders rather than press releases. Off until a press-release-only feed is found."},
    {"slug": "aajtak", "name": "Aaj Tak", "source_type": "rss", "country": "IN", "language": "hi", "url": "https://www.aajtak.in/rssfeeds/?id=home", "enabled": True},
    {"slug": "amarujala", "name": "Amar Ujala", "source_type": "rss", "country": "IN", "language": "hi", "url": "https://www.amarujala.com/rss/breaking-news.xml", "enabled": True},
    {"slug": "dainikbhaskar", "name": "Dainik Bhaskar", "source_type": "rss", "country": "IN", "language": "hi", "url": "https://www.bhaskar.com/rss-v1--category-1061.xml", "enabled": True},
    {"slug": "navbharattimes", "name": "Navbharat Times", "source_type": "rss", "country": "IN", "language": "hi", "url": "https://navbharattimes.indiatimes.com/langapi/sitemap/gstandrssfeed.xml", "enabled": True},
    {"slug": "bbc_tamil", "name": "BBC Tamil", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "ta", "reliability": {"funding": "public"}, "url": "https://feeds.bbci.co.uk/tamil/rss.xml", "enabled": True},
    {"slug": "dinamani", "name": "Dinamani", "source_type": "rss", "country": "IN", "language": "ta", "url": "https://www.dinamani.com/stories.rss", "enabled": True},
    {"slug": "prajavani", "name": "Prajavani", "source_type": "rss", "country": "IN", "language": "kn", "url": "https://www.prajavani.net/feed", "state": "IN-KA", "enabled": True},
    {"slug": "tv9kannada", "name": "TV9 Kannada", "source_type": "rss", "country": "IN", "language": "kn", "url": "https://tv9kannada.com/feed", "state": "IN-KA", "enabled": True},
    {"slug": "sakshi", "name": "Sakshi", "source_type": "rss", "country": "IN", "language": "te", "url": "https://www.sakshi.com/rss.xml", "enabled": True},
    {"slug": "maharashtratimes", "name": "Maharashtra Times", "source_type": "rss", "country": "IN", "language": "mr", "url": "https://maharashtratimes.com/langapi/sitemap/gstandrssfeed.xml", "state": "IN-MH", "enabled": True},
    {"slug": "mathrubhumi", "name": "Mathrubhumi", "source_type": "rss", "country": "IN", "language": "ml", "url": "https://www.mathrubhumi.com/sitemaps/mathrubhumi/rss", "state": "IN-KL", "enabled": True},
    {"slug": "madhyamam", "name": "Madhyamam", "source_type": "rss", "country": "IN", "language": "ml", "url": "https://www.madhyamam.com/feeds.xml", "state": "IN-KL", "enabled": False, "paused_reason": "Paused for the publisher's block: since 2026-12-08 it serves a browser challenge to every automated client. Do not resume without the answer to the open legal question, see PRISM-104."},
    {"slug": "manoramaonline", "name": "Malayala Manorama", "source_type": "rss", "country": "IN", "language": "ml", "url": "https://www.manoramaonline.com/news/latest-news.feeds.rss.xml", "state": "IN-KL", "enabled": True},
    {"slug": "dharitri", "name": "Dharitri", "source_type": "rss", "country": "IN", "language": "or", "url": "https://dharitri.com/feed", "state": "IN-OD", "enabled": True},
    {"slug": "sambad", "name": "Sambad", "source_type": "rss", "country": "IN", "language": "or", "url": "https://sambad.in/rss", "state": "IN-OD", "enabled": True},
    {"slug": "asomiyapratidin", "name": "Asomiya Pratidin", "source_type": "rss", "country": "IN", "language": "as", "url": "https://www.asomiyapratidin.in/rss", "state": "IN-AS", "enabled": True},
    {"slug": "qaumiawaz", "name": "Qaumi Awaz", "source_type": "rss", "country": "IN", "language": "ur", "url": "https://qaumiawaz.com/feed", "enabled": True},
    {"slug": "bbc_hindi", "name": "BBC News Hindi", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "hi", "url": "https://feeds.bbci.co.uk/hindi/rss.xml", "enabled": True},
    {"slug": "bbc_telugu", "name": "BBC News Telugu", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "te", "url": "https://feeds.bbci.co.uk/telugu/rss.xml", "enabled": True},
    {"slug": "bbc_marathi", "name": "BBC News Marathi", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "mr", "url": "https://feeds.bbci.co.uk/marathi/rss.xml", "enabled": True},
    {"slug": "bbc_gujarati", "name": "BBC News Gujarati", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "gu", "url": "https://feeds.bbci.co.uk/gujarati/rss.xml", "enabled": True},
    {"slug": "bbc_punjabi", "name": "BBC News Punjabi", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "pa", "url": "https://feeds.bbci.co.uk/punjabi/rss.xml", "enabled": True},
    {"slug": "bbc_bengali", "name": "BBC News Bengali", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "bn", "url": "https://feeds.bbci.co.uk/bengali/rss.xml", "enabled": True},
    {"slug": "bbc_urdu", "name": "BBC News Urdu", "source_type": "rss", "publisher": "bbc", "country": "IN", "language": "ur", "url": "https://feeds.bbci.co.uk/urdu/rss.xml", "enabled": True},
    {"slug": "thehindu_tamilnadu", "name": "The Hindu — Tamil Nadu", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss", "state": "IN-TN", "enabled": True},
    {"slug": "thehindu_kerala", "name": "The Hindu — Kerala", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/kerala/feeder/default.rss", "state": "IN-KL", "enabled": True},
    {"slug": "thehindu_karnataka", "name": "The Hindu — Karnataka", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/karnataka/feeder/default.rss", "state": "IN-KA", "enabled": True},
    {"slug": "thehindu_andhra", "name": "The Hindu — Andhra Pradesh", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss", "state": "IN-AP", "enabled": True},
    {"slug": "thehindu_telangana", "name": "The Hindu — Telangana", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/news/national/telangana/feeder/default.rss", "state": "IN-TG", "enabled": True},
    {"slug": "toi_delhi", "name": "The Times of India — Delhi", "source_type": "rss", "publisher": "timesofindia", "country": "IN", "language": "en", "url": "https://timesofindia.indiatimes.com/rssfeeds/-2128839596.cms", "state": "IN-DL", "enabled": True},
    {"slug": "toi_mumbai", "name": "The Times of India — Mumbai", "source_type": "rss", "publisher": "timesofindia", "country": "IN", "language": "en", "url": "https://timesofindia.indiatimes.com/rssfeeds/-2128838597.cms", "state": "IN-MH", "enabled": True},
    {"slug": "ettech", "name": "ETtech", "source_type": "rss", "publisher": "economictimes", "country": "IN", "language": "en", "url": "https://economictimes.indiatimes.com/tech/technology/rssfeeds/78570561.cms", "enabled": True},
    {"slug": "etciso", "name": "ETCISO", "source_type": "rss", "publisher": "economictimes", "country": "IN", "language": "en", "url": "https://ciso.economictimes.indiatimes.com/rss/recentstories", "enabled": True},
    {"slug": "medianama", "name": "MediaNama", "source_type": "rss", "country": "IN", "language": "en", "url": "https://www.medianama.com/feed/", "enabled": True},
    {"slug": "inc42", "name": "Inc42", "source_type": "rss", "country": "IN", "language": "en", "url": "https://inc42.com/feed/", "enabled": True},
    {"slug": "entrackr", "name": "Entrackr", "source_type": "rss", "country": "IN", "language": "en", "url": "https://entrackr.com/rss", "enabled": True},
    {"slug": "thehindu_technology", "name": "The Hindu — Technology", "source_type": "rss", "publisher": "thehindu", "country": "IN", "language": "en", "url": "https://www.thehindu.com/sci-tech/technology/feeder/default.rss", "enabled": True},
    {"slug": "livemint_technology", "name": "Mint — Technology", "source_type": "rss", "publisher": "livemint", "country": "IN", "language": "en", "url": "https://www.livemint.com/rss/technology", "enabled": True},
    {"slug": "thehackernews", "name": "The Hacker News", "source_type": "rss", "country": "IN", "language": "en", "url": "https://feeds.feedburner.com/TheHackersNews", "enabled": True},
    {"slug": "bleepingcomputer", "name": "BleepingComputer", "source_type": "rss", "country": "US", "language": "en", "url": "https://www.bleepingcomputer.com/feed/", "enabled": True},
    {"slug": "therecord", "name": "The Record", "source_type": "rss", "country": "US", "language": "en", "url": "https://therecord.media/feed/", "enabled": True},
    {"slug": "securityweek", "name": "SecurityWeek", "source_type": "rss", "country": "US", "language": "en", "url": "https://www.securityweek.com/feed/", "enabled": True},
    {"slug": "krebsonsecurity", "name": "Krebs on Security", "source_type": "rss", "country": "US", "language": "en", "url": "https://krebsonsecurity.com/feed/", "enabled": True},
    {"slug": "cyberscoop", "name": "CyberScoop", "source_type": "rss", "country": "US", "language": "en", "url": "https://cyberscoop.com/feed/", "enabled": True},
    {"slug": "theregister_security", "name": "The Register — Security", "source_type": "rss", "publisher": "theregister", "country": "GB", "language": "en", "url": "https://www.theregister.com/security/headlines.atom", "enabled": True},
]


def seed_statement():
    sources = sa.table(
        "sources", sa.column("id"),
        *(sa.column(c, JSONB(none_as_null=True) if c == "reliability" else sa.Boolean if c == "enabled" else sa.Text) for c in COLUMNS),
    )
    stmt = insert(sources).values([{"id": sa.func.gen_random_uuid(), **{c: r.get(c) for c in COLUMNS}} for r in SOURCES])
    return stmt.on_conflict_do_update(
        index_elements=["slug"],
        set_={c: stmt.excluded[c] for c in FEED_FIELDS},
        where=sources.c.url.is_(None),
    )


def upgrade() -> None:
    # lock_timeout: every migration connects with one (common.db.migration_connect_args).
    for column in ("url", "sector", "subsector", "state", "paused_reason"):
        op.add_column("sources", sa.Column(column, sa.Text(), nullable=True))
    op.add_column("sources", sa.Column("enabled", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_check_constraint(CHECK, "sources", "NOT enabled OR url IS NOT NULL")
    op.execute(seed_statement())


def downgrade() -> None:
    # The rows stay: they carry raw_items, and the identity was there before.
    op.drop_constraint(CHECK, "sources", type_="check")
    for column in ("url", "sector", "subsector", "state", "enabled", "paused_reason"):
        op.drop_column("sources", column)
