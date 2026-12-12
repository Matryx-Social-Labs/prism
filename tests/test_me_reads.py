"""Read marks (T-035 phase 2a): POST and GET /api/v1/me/reads.

Drives the real app over ASGI against the workspace test database. Pinned: a mark is
stored only with the account's consent, withdrawal deletes the reader's marks (and only
theirs), "new since" counts only live records that joined after the mark, and every
route is account-only and `private, no-store`.
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import text

from common import auth
from common.config import get_settings
from common.db import session_scope
from tests.test_me_follows import OURS, THEIRS, _client, _scalar, _story
from tests.test_me_profile import _account, _as

pytestmark = pytest.mark.asyncio(loop_scope="session")

READS = "/api/v1/me/reads"
PROFILE = "/api/v1/me/profile"
CONSENT = {"reads_consent": True, "adult": True}
DAY_AGO = datetime.now(UTC) - timedelta(days=1)


async def _record(story: uuid.UUID, published: datetime | None = None, merged_into: uuid.UUID | None = None,
                  joined: datetime | None = None) -> uuid.UUID:
    """A record (event) in the story; `joined` is its story_events.created_at (default now)."""
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO events (id, title, first_published_at, merged_into) VALUES (:i, 'r', :p, :m)"),
                        {"i": str(eid), "p": published, "m": str(merged_into) if merged_into else None})
        await s.execute(text("INSERT INTO story_events (event_id, story_id, created_at) "
                             "VALUES (:e, :s, coalesce(CAST(:j AS timestamptz), now()))"),
                        {"e": str(eid), "s": str(story), "j": joined})
    return eid


async def _consenting() -> tuple[uuid.UUID, str]:
    uid, bearer = await _account()
    async with _as(bearer) as c:
        assert (await c.put(PROFILE, json=CONSENT)).status_code == 200
    return uid, bearer


async def _marks(uid: uuid.UUID) -> int:
    return await _scalar("SELECT count(*) FROM reads WHERE user_id = :u", u=str(uid))


async def test_new_since_counts_the_live_records_that_joined_after_the_mark():
    """Done-when: read a story, two records join, the reader is told 2 new, starting at the earlier."""
    # Arrange
    uid, bearer = await _consenting()
    story = await _story()
    # joined at the very instant of the mark: seen, so not new
    await _record(story, published=DAY_AGO - timedelta(days=2), joined=DAY_AGO)
    async with _as(bearer) as c:
        assert (await c.post(READS, json={"story": str(story)})).status_code == 204
        await _scalar("UPDATE reads SET last_seen_at = :t WHERE user_id = :u RETURNING 1", t=DAY_AGO, u=str(uid))
        later = await _record(story, published=datetime.now(UTC) - timedelta(hours=1))
        earlier = await _record(story, published=datetime.now(UTC) - timedelta(hours=3))
        await _record(story, published=datetime.now(UTC) - timedelta(hours=5), merged_into=later)
        # Act
        r = await c.get(READS, params={"story": str(story)})

    # Assert
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["story"] == str(story)
    assert body["last_seen_at"] is not None
    assert body["new_since"] == {"count": 2, "first_id": str(earlier)}


async def test_nothing_new_is_zero_with_no_first_id():
    # Arrange
    _, bearer = await _consenting()
    story = await _story()
    await _record(story, published=DAY_AGO)
    async with _as(bearer) as c:
        await c.post(READS, json={"story": str(story)})
        # Act
        r = await c.get(READS, params={"story": str(story)})

    # Assert
    assert r.json()["new_since"] == {"count": 0, "first_id": None}


async def test_without_consent_nothing_is_stored_and_nothing_is_said():
    # Arrange
    uid, bearer = await _account()
    story = await _story()
    async with _as(bearer) as c:
        # Act
        posted = await c.post(READS, json={"story": str(story)})
        got = await c.get(READS, params={"story": str(story)})

    # Assert
    assert posted.status_code == 403
    assert posted.json()["error"]["message"] == "read marks need the reader's consent"
    assert await _marks(uid) == 0
    assert got.status_code == 200
    assert got.json() == {"story": str(story), "last_seen_at": None, "new_since": None}


async def test_a_mark_stores_the_newest_live_record_and_moves_forward():
    # Arrange
    uid, bearer = await _consenting()
    story = await _story()
    newest = await _record(story, published=datetime.now(UTC) - timedelta(hours=1))
    await _record(story, published=datetime.now(UTC) - timedelta(hours=4))
    await _record(story, published=datetime.now(UTC), merged_into=newest)
    async with _as(bearer) as c:
        # Act
        first = await c.post(READS, json={"story": str(story)})
        await _scalar("UPDATE reads SET last_seen_at = :t WHERE user_id = :u RETURNING 1", t=DAY_AGO, u=str(uid))
        second = await c.post(READS, json={"story": str(story)})

    # Assert
    assert first.status_code == 204 and second.status_code == 204
    assert await _marks(uid) == 1
    assert await _scalar("SELECT last_seen_development_id FROM reads WHERE user_id = :u", u=str(uid)) == newest
    assert await _scalar("SELECT last_seen_at FROM reads WHERE user_id = :u", u=str(uid)) > DAY_AGO


async def test_a_story_with_no_records_can_be_marked():
    # Arrange
    uid, bearer = await _consenting()
    story = await _story()
    async with _as(bearer) as c:
        # Act
        r = await c.post(READS, json={"story": str(story)})

    # Assert
    assert r.status_code == 204
    assert await _scalar("SELECT last_seen_development_id IS NULL FROM reads WHERE user_id = :u", u=str(uid)) is True


async def test_withdrawing_consent_deletes_only_this_readers_marks():
    # Arrange
    uid, bearer = await _consenting()
    other, other_bearer = await _consenting()
    story = await _story()
    async with _as(bearer) as c, _as(other_bearer) as o:
        await c.post(READS, json={"story": str(story)})
        await o.post(READS, json={"story": str(story)})
        # Act
        withdrawn = await c.put(PROFILE, json={"reads_consent": False})
        later = await c.post(READS, json={"story": str(story)})

    # Assert
    assert withdrawn.status_code == 200 and withdrawn.json()["reads_consent"] is False
    assert withdrawn.json()["reads_consented_at"] is None
    assert await _marks(uid) == 0
    assert await _marks(other) == 1
    assert later.status_code == 403 and await _marks(uid) == 0


async def test_a_merged_story_is_marked_and_read_as_its_survivor():
    # Arrange
    uid, bearer = await _consenting()
    survivor = await _story()
    absorbed = await _story(merged_into=survivor)
    async with _as(bearer) as c:
        # Act
        posted = await c.post(READS, json={"story": str(absorbed)})
        got = await c.get(READS, params={"story": str(absorbed)})

    # Assert
    assert posted.status_code == 204
    assert await _scalar("SELECT story_id FROM reads WHERE user_id = :u", u=str(uid)) == survivor
    assert got.json()["story"] == str(survivor) and got.json()["last_seen_at"] is not None


@pytest.mark.parametrize("which", ["unknown", "shadow", "not-a-uuid"])
async def test_an_unknown_or_shadow_story_is_refused(which):
    # Arrange
    uid, bearer = await _consenting()
    story = {"unknown": str(uuid.uuid4()), "not-a-uuid": "nope"}.get(which) or str(await _story(status="shadow"))
    async with _as(bearer) as c:
        # Act
        posted = await c.post(READS, json={"story": story})
        got = await c.get(READS, params={"story": story})

    # Assert
    assert posted.status_code == 422 and got.status_code == 422
    assert await _marks(uid) == 0


async def test_one_reader_never_sees_anothers_mark():
    # Arrange
    _, bearer = await _consenting()
    _, other_bearer = await _consenting()
    story = await _story()
    async with _as(bearer) as c, _as(other_bearer) as o:
        await c.post(READS, json={"story": str(story)})
        # Act
        r = await o.get(READS, params={"story": str(story)})

    # Assert
    assert r.json()["last_seen_at"] is None and r.json()["new_since"] is None


async def test_signed_out_every_route_is_401_and_private():
    # Arrange
    story = await _story()
    async with _client("10.0.0.1") as c:
        # Act
        responses = [
            await c.get(PROFILE),
            await c.put(PROFILE, json={"state": "IN-KA"}),
            await c.post(READS, json={"story": str(story)}),
            await c.get(READS, params={"story": str(story)}),
        ]

    # Assert
    assert [r.status_code for r in responses] == [401, 401, 401, 401]
    assert {r.headers.get("cache-control") for r in responses} == {"private, no-store"}


async def test_signed_in_responses_are_private():
    # Arrange
    _, bearer = await _consenting()
    story = await _story()
    async with _as(bearer) as c:
        # Act
        responses = [await c.get(PROFILE), await c.put(PROFILE, json={"scope": "all"}),
                     await c.post(READS, json={"story": str(story)}), await c.get(READS, params={"story": str(story)})]

    # Assert
    assert [r.status_code for r in responses] == [200, 200, 204, 200]
    assert {r.headers.get("cache-control") for r in responses} == {"private, no-store"}


async def test_a_session_cookie_write_from_another_sites_page_is_refused():
    # Arrange
    uid, _ = await _consenting()
    async with session_scope() as s:
        token = await auth.create_session(s, uid)
    story = await _story()
    async with _client("10.0.0.1") as c:
        c.cookies.set(get_settings().prism_session_cookie, token)
        # Act
        ours = await c.get(PROFILE, headers={"Origin": OURS})
        put = await c.put(PROFILE, json={"state": "IN-KA"}, headers={"Origin": THEIRS})
        posted = await c.post(READS, json={"story": str(story)}, headers={"Origin": THEIRS})

    # Assert
    assert ours.status_code == 200, "the cookie itself is good"
    assert put.status_code == 401 and posted.status_code == 401
    assert await _marks(uid) == 0
    assert await _scalar("SELECT state FROM users WHERE id = :u", u=str(uid)) is None
