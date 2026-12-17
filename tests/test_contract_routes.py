"""One request per published read, its body checked against the model it declares (T-031).

Every published GET (a public, reader or metered router in api/main.ROUTERS) is requested once,
signed in, and the JSON it served is validated strictly against its model; a key the model does not
name fails too (the body must round-trip unchanged). The list comes from the app, so a new route is
covered the day it lands: it needs a model, or a line in SKIPPED saying why not, and a new path
parameter fails until PATHS fills it. Every route reaches a 200 from the rows `world` writes, and the
lists named in NON_EMPTY are served with an item in them, so their nested models are exercised too.
"""

import datetime as dt
import json
import uuid

import pytest
import pytest_asyncio
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient
from pydantic import TypeAdapter
from sqlalchemy import text

from api.main import ROUTERS, app, unique_id
from api.routes import hubs
from common import auth, outlets, share_links
from common.config import get_settings
from common.db import session_scope
from correlation import edition

LONG_AGO = dt.datetime.now(dt.UTC) - dt.timedelta(days=60)  # out of the feed's way (test_geo)
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
YESTERDAY_NOON = (dt.datetime.now(IST) - dt.timedelta(days=1)).replace(hour=12, minute=0, second=0, microsecond=0)

PUBLISHED = [
    route
    for tag in ("public", "reader", "metered")
    for router in ROUTERS[tag]
    for route in router.routes
    if isinstance(route, APIRoute) and "GET" in route.methods and route.include_in_schema
]
# A published GET not requested here, and why. (Ask streams, but it is a POST.)
SKIPPED = {
    "weekly_digest_unsubscribe_link": "the email's one-click unsubscribe: an HTML page, not JSON",
    "weekly_digest_daily_email_unsubscribe_link": "the daily email's one-click unsubscribe: an HTML page, not JSON",
}
ROUTES = [route for route in PUBLISHED if unique_id(route) not in SKIPPED]

# A path with parameters, filled from the rows `world` writes (or a fixed value the route reads).
PATHS = {
    "/api/v1/events/{event_id}": "/api/v1/events/{event}",
    "/api/v1/events/{event_id}/versions": "/api/v1/events/{event}/versions",
    "/api/v1/events/{event_id}/brief": "/api/v1/events/{event}/brief",
    "/api/v1/events/{event_id}/questions": "/api/v1/events/{event}/questions",
    "/api/v1/entity/{slug}": "/api/v1/entity/{entity}",
    "/api/v1/regions/{code}": "/api/v1/regions/IN-KA",
    "/api/v1/archive/{day}": "/api/v1/archive/{day}",
    "/api/v1/subject/{path}": "/api/v1/subject/{subject}",
    "/api/v1/trending/{slug}": "/api/v1/trending/{story}",
    "/api/v1/trending/{slug}/developments": "/api/v1/trending/{story}/developments",
    "/api/v1/links/{code}": "/api/v1/links/{link}",
    "/api/v1/edition/{date}": "/api/v1/edition/{edition_day}",
}
# Lists served with at least one item from the rows `world` writes, so their item models are checked
# on a real item. Not here, and why: the market digest (Redis board or an LLM read), a hub's speakers
# (a person quoted in two records of the state), and the weekly digest (it has no list).
NON_EMPTY = {
    "events_get_event": ("regions", "sources", "claims", "impacts", "clips", "x_posts", "corrections"),
    "trending_trending_story": ("cast", "photos", "outlets", "developments", "related"),
    "trending_trending_story_developments": ("developments",),
    "hubs_state_hub": ("items", "subjects", "languages"),
    "hubs_archive_day": ("items",),
    "entity_get_entity": ("records", "quotes", "next_before"),
    "corrections_corrections": ("corrections",),
    "corrections_versions": ("versions", "corrections"),
    "search_search": ("items", "stories"),
    "watchlist_get_watchlist": ("items",),
    "watchlist_watchlist_events": ("items",),
    "meta_sitemap_record_months": ("months",),
    "meta_sitemap_records": ("records",),
    "meta_sitemap_stories": ("stories",),
    "meta_sitemap_news": ("records",),
    "meta_sitemap_atom": ("records",),
    "entity_sitemap_entities": ("entities",),
    "edition_get_edition": ("items",),
}
QUOTE = "We will open the new bridge before the monsoon."
BODY = f"The minister spoke on Monday. \u201c{QUOTE}\u201d"

QUERIES = {
    "/api/v1/search": {"q": "contract"},
    # The free lens, and no model call: what is written now, or `pending`.
    "/api/v1/events/{event_id}/brief": {"lens": "reader", "generate": "false"},
    # Two of the world's four records, so the typed check sees a non-null `next_before`.
    "/api/v1/entity/{slug}": {"limit": "2"},
    # A reader's read state needs a story id; this account never marked it, so it reads as unread.
    "/api/v1/me/reads": {"story": "{story_id}"},
}


@pytest_asyncio.fixture(loop_scope="session")
async def world(monkeypatch):
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no database")
    # Clips and official posts are served only where these are on.
    monkeypatch.setattr(get_settings(), "prism_podcasts_enabled", True)
    monkeypatch.setattr(get_settings(), "prism_x_enabled", True)
    monkeypatch.setattr(get_settings(), "prism_podcasts_serve", True)
    monkeypatch.setattr(get_settings(), "prism_x_serve", True)
    monkeypatch.setattr(get_settings(), "prism_edition", "live")
    event, sibling, entity, story, related, uid = (uuid.uuid4() for _ in range(6))
    source, raw, article, window = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    # A second outlet's report on the sibling makes the story two mastheads (the stories sitemap).
    reports = [(source, raw, article, event), (uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), sibling)]
    extra = [uuid.uuid4() for _ in range(3)]  # with `event`, the four indexed records the entity sitemap needs
    record_ids = [str(e) for e in (event, sibling, *extra)]
    person, tag = f"Contract Person {entity.hex[:8]}", f"cr-{event.hex[:10]}"
    names = {"event": event, "entity": f"cr-{entity.hex[:12]}", "story": f"cr-{story.hex[:12]}", "story_id": story,
             "subject": "politics", "day": YESTERDAY_NOON.date().isoformat(), "link": share_links.new_code(),
             "edition_day": dt.datetime.now(IST).date().isoformat()}  # its window holds yesterday noon
    try:
        async with session_scope() as s:
            # Two unregistered outlets make the record indexable: it is listed on its state's hub and its day,
            # and, rebuilt now with a dated report, in the news and Atom sitemaps.
            await s.execute(
                text("INSERT INTO events (id, title, summary, sector, subject_path, regions, projection, first_seen_at, last_updated_at) "
                     "VALUES (:i, 'Contract route record', 's', 'technology', 'politics', ARRAY['IN', 'IN-KA'], CAST(:p AS jsonb), :d, now())"),
                {"i": str(event), "d": YESTERDAY_NOON, "p": json.dumps({"source_slugs": ["zz_cr_a", "zz_cr_b"], "languages": ["en"],
                                                                       "latest_published_at": YESTERDAY_NOON.isoformat()})},
            )
            await s.execute(text("INSERT INTO events (id, title, sector, projection, last_updated_at) "
                                 "VALUES (:i, 'Contract route older record', 'technology', CAST(:p AS jsonb), :w)"),
                            [{"i": str(e), "p": json.dumps({"source_slugs": ["zz_cr_a", "zz_cr_b"]}), "w": LONG_AGO} for e in extra])
            # A second match in the story groups the search's results under it.
            await s.execute(
                text("INSERT INTO events (id, title, sector, projection, last_updated_at) "
                     "VALUES (:i, 'Contract route sibling', 'technology', CAST(:p AS jsonb), :w)"),
                {"i": str(sibling), "p": json.dumps({"source_slugs": ["zz_cr_a"]}), "w": LONG_AGO},
            )
            await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :n, 'person')"),
                            {"i": str(entity), "s": names["entity"], "n": person})
            await s.execute(text("INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (gen_random_uuid(), :e, :n, 'subject')"),
                            [{"e": str(e), "n": str(entity)} for e in (event, *extra)])
            # The person is the story's cast; a second story casting them is its related story.
            await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, anchor_event_id, hero_event_id, status) '
                                 "VALUES (:i, :sl, 'Contract story', CAST(:c AS jsonb), CAST(:m AS jsonb), :a, :a, 'active'), "
                                 "(:r, :rsl, 'Contract related story', CAST(:c AS jsonb), '[]'::jsonb, :ra, :ra, 'active')"),
                            {"i": str(story), "sl": names["story"], "c": json.dumps([person]), "m": json.dumps([str(event), str(sibling)]),
                             "a": str(event), "r": str(related), "rsl": f"cr-{related.hex[:12]}", "ra": str(extra[0])})
            # Judge-built, both (an anchorless story is retired, T-028 phase 3): the related one holds an older record.
            await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                            [{"e": str(e), "s": str(story)} for e in (event, sibling)] + [{"e": str(extra[0]), "s": str(related)}])
            # An article read yesterday makes yesterday an archive day; it quotes the person word for word.
            await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                                 "VALUES (:i, :s, 'Contract outlet', 'rss', :s, 'IN', 'en')"), [{"i": o, "s": f"cr-{o.hex[:10]}"} for o, *_ in reports])
            await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance, image_url) "
                                 "VALUES (:r, :s, :x, :u, 't', :p, 'en', '{}', 'relevant', :img)"),
                            [{"r": r, "s": o, "x": f"cr-{r.hex}", "u": f"https://example.org/cr/{r.hex}", "p": YESTERDAY_NOON,
                              "img": f"https://example.org/cr/{r.hex}.jpg"} for o, r, *_ in reports])
            await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, created_at, fetched_at) "
                                 "VALUES (:a, :r, :t, 'feed', 9, :c, :c)"), [{"a": a, "r": r, "t": BODY, "c": YESTERDAY_NOON} for _, r, a, _ in reports])
            await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                                 "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), [{"e": str(e), "a": a} for *_, a, e in reports])
            claim = {"speaker": person, "quote_text": QUOTE, "quote_start": BODY.index(QUOTE)}
            await s.execute(text("INSERT INTO enrichments (id, article_id, summary, shared_fields) VALUES (gen_random_uuid(), :a, 's', CAST(:c AS jsonb))"),
                            {"a": article, "c": json.dumps({"claims": [claim]})})
            # A legacy row (T-004-b): the record serves `perspectives` empty all the same.
            await s.execute(text("INSERT INTO perspectives (id, event_id, label, origin_country, summary, member_articles) "
                                 "VALUES (gen_random_uuid(), :e, 'Contract view', 'IN', 's', ARRAY[CAST(:a AS uuid)])"), {"e": str(event), "a": article})
            await s.execute(text("INSERT INTO impacts (id, event_id, entity_id, effect, direction, horizon, confidence) "
                                 "VALUES (gen_random_uuid(), :e, :n, 'Contract effect', 'up', 'short', 0.5)"), {"e": str(event), "n": str(entity)})
            await s.execute(text("INSERT INTO event_corrections (event_id, reason, note, actor) VALUES (:e, 'source_correction', 'A contract correction.', 'cr')"),
                            {"e": str(event)})
            await s.execute(text("INSERT INTO event_revisions (event_id, op, title, summary) VALUES (:e, 'update', 'Contract earlier title', 's')"),
                            {"e": str(event)})
            await s.execute(text("INSERT INTO podcast_shows (slug, name, publisher, feed_url) VALUES (:t, 'Contract show', 'Contract publisher', 'https://example.org/feed')"),
                            {"t": tag})
            await s.execute(text("INSERT INTO podcast_episodes (id, show_slug, guid, title, audio_url, published_at) "
                                 "VALUES (:w, :t, :t, 'Contract episode', 'https://example.org/a.mp3', :p)"), {"w": window, "t": tag, "p": YESTERDAY_NOON})
            await s.execute(text("INSERT INTO podcast_windows (id, episode_id, seq, start_s, end_s, text) VALUES (:w, :w, 0, 0, 30, 'Contract words')"),
                            {"w": window})
            await s.execute(text("INSERT INTO event_clips (event_id, window_id, start_s, end_s, score) VALUES (:e, :w, 0, 30, 0.9)"),
                            {"e": str(event), "w": window})
            await s.execute(text("INSERT INTO x_accounts (handle, name, tier) VALUES (:t, 'Contract account', 'official')"), {"t": tag})
            await s.execute(text("INSERT INTO x_posts (post_id, handle, text, created_at) VALUES (:t, :t, 'Contract post', :p)"),
                            {"t": tag, "p": YESTERDAY_NOON})
            await s.execute(text("INSERT INTO event_x_posts (event_id, post_id, method, score) VALUES (:e, :t, 'url', 0.9)"),
                            {"e": str(event), "t": tag})
            await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"cr-{uid.hex[:8]}@t.test"})
            await s.execute(text("WITH r AS (INSERT INTO readers (user_id) VALUES (:u) RETURNING id) "
                                 "INSERT INTO follows (reader_id, kind, value) SELECT id, 'sector', 'technology' FROM r"),
                            {"u": uid})  # the watchlist reads follows since T-035; both cascade from users
            token = await auth.create_session(s, uid)
            await s.execute(text("INSERT INTO share_links (code, path, kind, platform, medium, campaign, created_by) "
                                 "VALUES (:c, :p, 'story', 'whatsapp', 'message', 'contract', 'cr')"),
                            {"c": names["link"], "p": f"/story/{event}"})
        outlets.reset_cache()  # the registry and the hubs keep what they read for minutes
        hubs._memo.clear()
        async with session_scope() as s:  # today's edition, written as the worker writes it
            await edition.write_editions(s, dt.date.fromisoformat(names["edition_day"]), dt.datetime.now(dt.UTC))
        yield names, token
    finally:
        async with session_scope() as s:
            for table in ("usage_quota", "sessions"):
                await s.execute(text(f"DELETE FROM {table} WHERE user_id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM share_links WHERE code = :c"), {"c": names["link"]})
            await s.execute(text("DELETE FROM editions WHERE date = :d"), {"d": dt.date.fromisoformat(names["edition_day"])})
            await s.execute(text("DELETE FROM podcast_shows WHERE slug = :t"), {"t": tag})  # cascades to the clip
            await s.execute(text("DELETE FROM x_accounts WHERE handle = :t"), {"t": tag})  # and to the post
            await s.execute(text("DELETE FROM story_events WHERE story_id IN (:s, :r)"), {"s": str(story), "r": str(related)})
            await s.execute(text("DELETE FROM stories WHERE id IN (:s, :r)"), {"s": str(story), "r": str(related)})
            for table in ("event_entities", "event_memberships", "perspectives", "impacts", "event_corrections"):
                await s.execute(text(f"DELETE FROM {table} WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": record_ids})
            await s.execute(text("DELETE FROM enrichments WHERE article_id = :a"), {"a": article})
            await s.execute(text("DELETE FROM entities WHERE id = :n"), {"n": str(entity)})
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), {"e": record_ids})
            await s.execute(text("DELETE FROM event_revisions WHERE event_id = ANY(CAST(:e AS uuid[]))"), {"e": record_ids})
            for table, column in (("articles", 2), ("raw_items", 1), ("sources", 0)):
                await s.execute(text(f"DELETE FROM {table} WHERE id = ANY(:i)"), {"i": [r[column] for r in reports]})


@pytest.mark.asyncio(loop_scope="session")
async def test_a_legacy_perspectives_row_is_served_as_an_empty_list(world):
    names, token = world
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(f"/api/v1/events/{names['event']}", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    assert r.json()["perspectives"] == []


def _served_as(model, body: dict) -> None:
    """Strictly `model`, and nothing the model does not name: the body round-trips unchanged."""
    adapter = TypeAdapter(model)
    value = adapter.validate_json(json.dumps(body), strict=True)
    assert json.loads(adapter.dump_json(value, by_alias=True, exclude_unset=True)) == body


def test_every_published_read_is_requested_or_skipped_with_a_reason():
    untyped = [unique_id(r) for r in ROUTES if r.response_model is None]
    assert not untyped, f"declare a response model, or name these in SKIPPED with the reason: {untyped}"
    assert set(SKIPPED) <= {unique_id(r) for r in PUBLISHED}, "a SKIPPED route is gone; delete its line"


def test_every_path_parameter_is_filled():
    unfilled = {r.path_format for r in ROUTES if "{" in r.path_format} - PATHS.keys()
    assert not unfilled, f"add a value for these paths to PATHS: {unfilled}"


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize("route", ROUTES, ids=unique_id)
async def test_the_served_body_is_the_declared_model(route, world):
    names, token = world
    path = PATHS.get(route.path_format, route.path_format).format(**names)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(path, params={k: v.format(**names) for k, v in QUERIES.get(route.path_format, {}).items()}, headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    body = r.json()
    _served_as(route.response_model, body)
    assert [key for key in NON_EMPTY.get(unique_id(route), ()) if not body[key]] == [], "served empty"
