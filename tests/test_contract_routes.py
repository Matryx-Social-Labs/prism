"""One request per published read, its body checked against the model it declares (T-031).

Every GET on a public or reader router (api/main.ROUTERS) that declares a response model is
requested once, signed in, and the JSON it served is validated strictly against that model; a key the
model does not name fails too (the body must round-trip unchanged). The list comes from the app, so a
new route is covered the day it lands, and a new path parameter fails until PATHS fills it. Every route reaches a 200 from the rows `world` writes.
"""

import datetime as dt
import json
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from pydantic import TypeAdapter
from sqlalchemy import text

from api.main import ROUTERS, app, unique_id
from common import auth
from common.db import session_scope

LONG_AGO = dt.datetime.now(dt.UTC) - dt.timedelta(days=60)  # out of the feed's way (test_geo)
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
YESTERDAY_NOON = (dt.datetime.now(IST) - dt.timedelta(days=1)).replace(hour=12, minute=0, second=0, microsecond=0)

ROUTES = [
    route
    for tag in ("public", "reader")
    for router in ROUTERS[tag]
    for route in router.routes
    if "GET" in route.methods and route.include_in_schema and route.response_model is not None
]

# A path with parameters, filled from the rows `world` writes (or a fixed value the route reads).
PATHS = {
    "/api/v1/events/{event_id}": "/api/v1/events/{event}",
    "/api/v1/events/{event_id}/versions": "/api/v1/events/{event}/versions",
    "/api/v1/entity/{slug}": "/api/v1/entity/{entity}",
    "/api/v1/regions/{code}": "/api/v1/regions/IN-KA",
    "/api/v1/archive/{day}": "/api/v1/archive/{day}",
    "/api/v1/subject/{path}": "/api/v1/subject/{subject}",
    "/api/v1/trending/{slug}": "/api/v1/trending/{story}",
    "/api/v1/trending/{slug}/developments": "/api/v1/trending/{story}/developments",
}
QUERIES = {"/api/v1/search": {"q": "contract"}}


@pytest_asyncio.fixture(loop_scope="session")
async def world():
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
    except Exception:
        pytest.skip("no database")
    event, entity, story, uid = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    source, raw, article = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    names = {"event": event, "entity": f"cr-{entity.hex[:12]}", "story": f"cr-{story.hex[:12]}",
             "subject": "politics", "day": YESTERDAY_NOON.date().isoformat()}
    try:
        async with session_scope() as s:
            await s.execute(
                text("INSERT INTO events (id, title, summary, sector, subject_path, projection, last_updated_at) "
                     "VALUES (:i, 'Contract route record', 's', 'technology', 'politics', CAST(:p AS jsonb), :w)"),
                {"i": str(event), "p": json.dumps({"source_slugs": ["zz_cr_a"]}), "w": LONG_AGO},
            )
            await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, :n, 'person')"),
                            {"i": str(entity), "s": names["entity"], "n": f"Contract Person {entity.hex[:8]}"})
            await s.execute(text("INSERT INTO event_entities (id, event_id, entity_id, role) VALUES (:i, :e, :n, 'subject')"),
                            {"i": str(uuid.uuid4()), "e": str(event), "n": str(entity)})
            await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, anchor_event_id, status) '
                                 "VALUES (:i, :sl, 'Contract story', '[]'::jsonb, CAST(:m AS jsonb), :a, 'active')"),
                            {"i": str(story), "sl": names["story"], "m": json.dumps([str(event)]), "a": str(event)})
            await s.execute(text("INSERT INTO story_events (event_id, story_id, facet) VALUES (:e, :s, 'event')"),
                            {"e": str(event), "s": str(story)})
            # An article read yesterday makes yesterday an archive day.
            await s.execute(text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                                 "VALUES (:i, :s, 'Contract outlet', 'rss', :s, 'IN', 'en')"), {"i": source, "s": f"cr-{source.hex[:10]}"})
            await s.execute(text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance) "
                                 "VALUES (:r, :s, :x, :u, 't', :p, 'en', '{}', 'relevant')"),
                            {"r": raw, "s": source, "x": f"cr-{raw.hex}", "u": f"https://example.org/cr/{raw.hex}", "p": YESTERDAY_NOON})
            await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count, created_at) "
                                 "VALUES (:a, :r, 'x', 'feed', 1, :c)"), {"a": article, "r": raw, "c": YESTERDAY_NOON})
            await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"), {"i": uid, "e": f"cr-{uid.hex[:8]}@t.test"})
            token = await auth.create_session(s, uid)
        yield names, token
    finally:
        async with session_scope() as s:
            for table in ("watchlist", "usage_quota", "sessions"):
                await s.execute(text(f"DELETE FROM {table} WHERE user_id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": uid})
            await s.execute(text("DELETE FROM story_events WHERE story_id = :s"), {"s": str(story)})
            await s.execute(text("DELETE FROM stories WHERE id = :s"), {"s": str(story)})
            await s.execute(text("DELETE FROM event_entities WHERE event_id = :e"), {"e": str(event)})
            await s.execute(text("DELETE FROM entities WHERE id = :n"), {"n": str(entity)})
            await s.execute(text("DELETE FROM events WHERE id = :e"), {"e": str(event)})
            await s.execute(text("DELETE FROM articles WHERE id = :a"), {"a": article})
            await s.execute(text("DELETE FROM raw_items WHERE id = :r"), {"r": raw})
            await s.execute(text("DELETE FROM sources WHERE id = :s"), {"s": source})


def _served_as(model, body: dict) -> None:
    """Strictly `model`, and nothing the model does not name: the body round-trips unchanged."""
    adapter = TypeAdapter(model)
    value = adapter.validate_json(json.dumps(body), strict=True)
    assert json.loads(adapter.dump_json(value, by_alias=True, exclude_unset=True)) == body


def test_every_path_parameter_is_filled():
    unfilled = {r.path_format for r in ROUTES if "{" in r.path_format} - PATHS.keys()
    assert not unfilled, f"add a value for these paths to PATHS: {unfilled}"


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize("route", ROUTES, ids=unique_id)
async def test_the_served_body_is_the_declared_model(route, world):
    names, token = world
    path = PATHS.get(route.path_format, route.path_format).format(**names)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(path, params=QUERIES.get(route.path_format), headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    _served_as(route.response_model, r.json())
