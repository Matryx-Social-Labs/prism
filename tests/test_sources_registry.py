"""The sources table is the registry (T-015): the migration's frozen seed and its upsert.

The literal is loaded from the migration file itself, never from app code, so
what is pinned here is exactly what production receives.
"""

import importlib.util
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

MIGRATION = Path(__file__).resolve().parent.parent / "db" / "versions" / "d9fa96a99d12_sources_registry.py"
_spec = importlib.util.spec_from_file_location("sources_registry_migration", MIGRATION)
mig = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mig)

ROWS = {r["slug"]: {c: r.get(c) for c in mig.COLUMNS} for r in mig.SOURCES}


def test_slugs_are_unique_and_every_feed_of_2026_12_is_there():
    assert len(ROWS) == len(mig.SOURCES) == 62


def test_feeds_off_today_arrive_off_each_with_a_reason():
    """Every feed that is off is off for a measured reason, and a wrong `enabled`
    here resumes a source under a legal hold."""
    off = {slug for slug, r in ROWS.items() if not r["enabled"]}
    assert off == {"pib", "sebi", "businessstandard", "madhyamam"}
    assert {slug for slug, r in ROWS.items() if r["paused_reason"]} == off
    assert "PRISM-104" in ROWS["madhyamam"]["paused_reason"]


def test_every_enabled_row_has_a_url():
    assert all(r["url"] for r in ROWS.values() if r["enabled"])


def test_only_genuinely_single_topic_feeds_declare_a_sector():
    """A declared sector skips the gate and the classifier: business papers'
    GENERAL feeds declared business filed a campus protest under Business &
    Markets (audit, 2026-09-27)."""
    from common.taxonomy import TAXONOMY

    declared = {slug: (r["sector"], r["subsector"]) for slug, r in ROWS.items() if r["sector"] or r["subsector"]}
    assert declared == {"espncricinfo": ("sports", "cricket"), "rbi": ("finance", None), "sebi": ("finance", None)}
    for sector, subsector in declared.values():
        assert sector in TAXONOMY and (subsector is None or subsector in TAXONOMY[sector])


# Founder, 2026-09-27: cyber and tech come from news that reports a story, never
# vulnerability-record feeds (docs/DATA-SOURCES.md).
CYBER_AND_TECH_NEWS = (
    "ettech", "etciso", "medianama", "inc42", "entrackr", "thehindu_technology", "livemint_technology",
    "thehackernews", "bleepingcomputer", "therecord", "securityweek", "krebsonsecurity", "cyberscoop",
    "theregister_security",
)


@pytest.mark.parametrize("slug", CYBER_AND_TECH_NEWS)
def test_cyber_and_tech_come_from_news_feeds_the_classifier_reads(slug):
    assert ROWS[slug]["enabled"] and ROWS[slug]["sector"] is None


def test_every_language_has_a_display_name():
    """A language missing from common/languages.py prints as a bare code on every quote."""
    from common.languages import LANGUAGES

    assert sorted({r["language"] for r in ROWS.values()} - set(LANGUAGES)) == []


def test_regional_editions_fold_into_one_masthead():
    """REGRESSION: The Times of India counted as three publishers. Corroboration
    counts `COALESCE(publisher, slug)`; toi_delhi and toi_mumbai were seeded
    without one, so one newsroom republishing itself read as independent sources
    (800 production URLs arrived under more than one source)."""
    groups: dict[str, list[dict]] = {}
    for r in ROWS.values():
        groups.setdefault(r["slug"].split("_")[0], []).append(r)
    for prefix, siblings in groups.items():
        publishers = {s["publisher"] or s["slug"] for s in siblings}
        assert len(siblings) < 2 or len(publishers) == 1, f"{prefix}_* resolves to {sorted(publishers)}"


# ── DB: the upsert over rows that already exist ──

FEED_FIELDS = ("url", "sector", "subsector", "state", "enabled", "paused_reason")


async def _db_reachable() -> bool:
    from common.db import session_scope

    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _snapshot(conn) -> dict:
    cols = ", ".join(c for c in mig.COLUMNS if c != "slug")
    rows = (await conn.execute(text(f"SELECT slug, {cols} FROM sources WHERE slug = ANY(:s)"), {"s": list(ROWS)})).mappings()
    return {r["slug"]: dict(r) for r in rows}


async def test_seed_twice_over_existing_rows_fills_feed_fields_and_never_touches_identity_or_a_set_url():
    if not await _db_reachable():
        pytest.skip("no database")
    from common.db import get_engine

    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            # Production before the migration: every row exists, no feed fields.
            await conn.execute(
                text("UPDATE sources SET url = NULL, sector = NULL, subsector = NULL, state = NULL,"
                     " enabled = false, paused_reason = NULL WHERE slug = ANY(:s)"),
                {"s": list(ROWS)},
            )
            # A publisher a later migration fixed: identity stays as the database has it.
            await conn.execute(text("UPDATE sources SET name = 'Renamed' WHERE slug = 'thehindu'"))
            # A row the founder already set (here: paused with a url): left exactly as it is.
            await conn.execute(text(
                "UPDATE sources SET url = 'https://feed.example/x', enabled = false,"
                " paused_reason = 'founder' WHERE slug = 'ndtv'"
            ))
            await conn.execute(mig.seed_statement())
            first = await _snapshot(conn)
            await conn.execute(mig.seed_statement())
            assert await _snapshot(conn) == first

            assert first["thehindu"]["name"] == "Renamed"
            assert first["thehindu"]["url"] == ROWS["thehindu"]["url"]
            assert {c: first["ndtv"][c] for c in FEED_FIELDS} == {
                "url": "https://feed.example/x", "sector": None, "subsector": None, "state": None,
                "enabled": False, "paused_reason": "founder",
            }
            for slug in set(ROWS) - {"thehindu", "ndtv"}:
                assert {c: first[slug][c] for c in FEED_FIELDS} == {c: ROWS[slug][c] for c in FEED_FIELDS}, slug
            assert first["madhyamam"]["enabled"] is False
        finally:
            await tx.rollback()


async def test_check_refuses_an_enabled_source_with_no_url():
    if not await _db_reachable():
        pytest.skip("no database")
    from common.db import get_engine

    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            with pytest.raises(IntegrityError):
                await conn.execute(text("UPDATE sources SET enabled = true, url = NULL WHERE slug = 'thehindu'"))
        finally:
            await tx.rollback()


# ── The collector reads the table every cycle ──

FEED_XML = (
    '<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>'
    "<item><guid>g-1</guid><link>https://feed.example/a/1</link><title>One</title></item>"
    "</channel></rss>"
)


async def _add_source(slug: str, *, enabled: bool) -> None:
    from common.db import session_scope

    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, country, language, url, enabled)"
                 " VALUES (gen_random_uuid(), :slug, :slug, 'rss', 'IN', 'en', :url, :enabled)"),
            {"slug": slug, "url": f"https://feed.example/{slug}.xml", "enabled": enabled},
        )


async def _drop_sources(*slugs: str) -> None:
    from common.db import session_scope

    async with session_scope() as s:
        await s.execute(text("DELETE FROM raw_items WHERE source_id IN (SELECT id FROM sources WHERE slug = ANY(:s))"),
                        {"s": list(slugs)})
        await s.execute(text("DELETE FROM sources WHERE slug = ANY(:s)"), {"s": list(slugs)})


async def test_collect_requests_only_enabled_rows(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    import uuid

    from ingestion import rss

    on, off = f"t_on_{uuid.uuid4().hex[:8]}", f"t_off_{uuid.uuid4().hex[:8]}"
    asked: list[str] = []

    async def record(client, spec, semaphore):
        asked.append(spec.slug)
        return 0

    monkeypatch.setattr(rss, "_collect_one", record)
    try:
        await _add_source(on, enabled=True)
        await _add_source(off, enabled=False)
        assert await rss.collect() == 0
    finally:
        await _drop_sources(on, off)
    assert on in asked and "thehindu" in asked
    assert not {off, "madhyamam", "pib", "sebi", "businessstandard"} & set(asked)


async def test_a_row_added_with_no_watermark_is_collected_on_the_next_cycle(monkeypatch):
    """Adding a source is adding a row: no deploy, no watermark, next cycle."""
    if not await _db_reachable():
        pytest.skip("no database")
    import functools
    import uuid

    import httpx

    from common.db import session_scope
    from ingestion import base, rss

    slug = f"t_new_{uuid.uuid4().hex[:8]}"
    real = rss._collect_one

    async def only_ours(client, spec, semaphore):
        return await real(client, spec, semaphore) if spec.slug == slug else 0

    async def no_publish(*a, **k):
        return "1-0"

    async def public(request):  # feed.example does not resolve; the hook has its own test
        return None

    transport = httpx.MockTransport(lambda request: httpx.Response(200, text=FEED_XML))
    monkeypatch.setattr(rss, "_collect_one", only_ours)
    monkeypatch.setattr(rss, "refuse_non_public", public)
    monkeypatch.setattr(rss.httpx, "AsyncClient", functools.partial(httpx.AsyncClient, transport=transport))
    monkeypatch.setattr(base.stream, "publish", no_publish)
    try:
        await _add_source(slug, enabled=True)
        assert await rss.collect() == 1
        async with session_scope() as s:
            wm = (await s.execute(text("SELECT watermark FROM sources WHERE slug = :s"), {"s": slug})).scalar_one()
    finally:
        await _drop_sources(slug)
    assert wm["rss_last_status"] == 200


async def test_no_enabled_source_alerts_once_and_collects_nothing(monkeypatch):
    from ingestion import rss

    sent: list[tuple] = []

    async def none_enabled():
        return []

    async def notify(key, subject, body, *, every_hours):
        sent.append((key, every_hours))
        return True

    monkeypatch.setattr(rss, "_enabled_feeds", none_enabled)
    monkeypatch.setattr(rss.alerts, "notify", notify)
    assert await rss.collect() == 0
    assert sent == [("sources_none_enabled", 24)]


async def test_a_failed_registry_read_raises_rather_than_falling_back(monkeypatch):
    """No list in code to fall back to: one would quietly resume a paused source
    (Madhyamam, PRISM-104). runner.run_all logs collector_failed; the next cycle retries."""
    import contextlib

    from ingestion import rss

    @contextlib.asynccontextmanager
    async def down(*a, **k):
        raise OSError("database down")
        yield

    monkeypatch.setattr(rss, "session_scope", down)
    with pytest.raises(OSError):
        await rss.collect()


async def test_the_collector_refuses_a_non_public_address():
    import httpx

    from ingestion import rss

    async with rss._client() as client:
        with pytest.raises(httpx.RequestError, match="non-public"):
            await client.get("http://127.0.0.1:9/feed")
