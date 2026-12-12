"""What every client reads at start (T-035 phase 3): GET /api/v1/config.

Public and the same for everyone, so it is cached; the guard in test_api_cache_headers.py
then refuses a session, cookie or header read on it. Pinned here: the switches are an
explicit list (a new setting is never published by accident), and an unset minimum
version or kill-switch message is null, not "".
"""

import pytest
from httpx import ASGITransport, AsyncClient

from api.cache_headers import cache_control_for
from api.main import app
from api.routes import meta
from common.config import get_settings
from common.lenses import DEFAULT_LENS, active_lenses

pytestmark = pytest.mark.asyncio(loop_scope="session")

CONFIG = "/api/v1/config"


async def _config(monkeypatch, **settings) -> dict:
    changed = get_settings().model_copy(update=settings)
    monkeypatch.setattr(meta, "get_settings", lambda: changed)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(CONFIG)
    assert r.status_code == 200, r.text
    return r.json()


async def test_it_carries_the_lens_registry_the_lenses_route_serves(monkeypatch):
    # Act
    body = await _config(monkeypatch)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        lenses = (await c.get("/api/v1/lenses")).json()

    # Assert
    assert body["lenses"] == lenses["lenses"] and body["default_lens"] == lenses["default"] == DEFAULT_LENS
    assert [lens["slug"] for lens in body["lenses"]] == [lens.slug for lens in active_lenses()]


async def test_nothing_set_reads_as_null_and_every_switch_off(monkeypatch):
    # Act
    body = await _config(
        monkeypatch, prism_min_app_version="", prism_kill_switch_message="",
        prism_podcasts_enabled=False, prism_x_enabled=False, prism_digest_enabled=False,
    )

    # Assert
    assert body["min_app_version"] is None and body["kill_switch_message"] is None
    assert body["features"] == {"podcasts": False, "x_posts": False, "weekly_digest": False}


async def test_what_is_set_is_served(monkeypatch):
    # Act
    body = await _config(
        monkeypatch, prism_min_app_version="1.4.0", prism_kill_switch_message="  Back at 09:00 IST.  ",
        prism_podcasts_enabled=True, prism_x_enabled=False, prism_digest_enabled=True,
    )

    # Assert
    assert body["min_app_version"] == "1.4.0"
    assert body["kill_switch_message"] == "Back at 09:00 IST."
    assert body["features"] == {"podcasts": True, "x_posts": False, "weekly_digest": True}


async def test_only_the_listed_keys_are_published(monkeypatch):
    """The body is built from named fields, never from the settings object: no key, model
    name or address can ride along when a setting is added."""
    # Act
    body = await _config(monkeypatch)

    # Assert
    assert set(body) == {"lenses", "default_lens", "features", "min_app_version", "kill_switch_message"}
    assert set(body["features"]) == {"podcasts", "x_posts", "weekly_digest"}


async def test_it_is_cached_five_minutes_and_never_served_stale(monkeypatch):
    """No stale-while-revalidate: a kill switch must not be outlived by a stale copy."""
    # Act
    await _config(monkeypatch)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.get(CONFIG)

    # Assert
    assert r.headers["cache-control"] == cache_control_for(CONFIG) == "public, max-age=300"
