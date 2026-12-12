"""The reader's profile on the server (T-035 phase 2a): GET and PUT /api/v1/me/profile.

Drives the real app over ASGI against the workspace test database. Pinned: a PUT
changes only the fields it sends, a refused PUT writes nothing, it never touches the
name or the terms consent, and read-mark consent needs the reader's 18+ affirmation.
"""

import uuid

import pytest
from sqlalchemy import text

from common.db import session_scope
from common.readers import READS_RETENTION_DAYS
from tests.test_me_follows import _client, _scalar

pytestmark = pytest.mark.asyncio(loop_scope="session")

PROFILE = "/api/v1/me/profile"


async def _account(**columns) -> tuple[uuid.UUID, str]:
    """A signed-in account; `columns` are set on its users row."""
    from common import auth

    uid = uuid.uuid4()
    sets = "".join(f", {k}" for k in columns)
    binds = "".join(f", :{k}" for k in columns)
    async with session_scope() as s:
        await s.execute(text(f"INSERT INTO users (id, email{sets}) VALUES (:i, :e{binds})"),
                        {"i": str(uid), "e": f"p-{uid.hex[:10]}@example.com", **columns})
        bearer = await auth.create_session(s, uid)
    return uid, bearer


def _as(bearer: str):
    return _client("10.0.0.1", Authorization=f"Bearer {bearer}")


async def test_a_fresh_account_reads_an_empty_profile():
    # Arrange
    _, bearer = await _account()
    async with _as(bearer) as c:
        # Act
        r = await c.get(PROFILE)

    # Assert
    assert r.status_code == 200, r.text
    assert r.json() == {
        "name": None, "profession": None, "state": None, "languages": [], "lens": None, "interests": [],
        "scope": None, "edition_time": None, "muted_subjects": [], "reads_consent": False,
        "reads_consented_at": None, "reads_retention_days": READS_RETENTION_DAYS,
    }
    assert READS_RETENTION_DAYS == 180


async def test_a_put_changes_only_the_fields_it_sends():
    # Arrange
    _, bearer = await _account(profession="trader", languages=["hi", "en"])
    async with _as(bearer) as c:
        # Act
        await c.put(PROFILE, json={"state": "IN-KA"})
        r = await c.put(PROFILE, json={"lens": "markets"})

    # Assert
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["state"], body["lens"], body["profession"], body["languages"]) == ("IN-KA", "markets", "trader", ["hi", "en"])


async def test_null_clears_a_clearable_field():
    # Arrange
    _, bearer = await _account(state="IN-KA", lens="cyber", scope="world")
    async with _as(bearer) as c:
        assert (await c.put(PROFILE, json={"edition_time": "06:00"})).json()["edition_time"] == "06:00"
        # Act
        r = await c.put(PROFILE, json={"state": None, "lens": None, "scope": None, "edition_time": None})

    # Assert
    assert r.status_code == 200, r.text
    b = r.json()
    assert (b["state"], b["lens"], b["scope"], b["edition_time"]) == (None, None, None, None)


async def test_every_field_round_trips():
    # Arrange
    _, bearer = await _account()
    sent = {"state": "IN-MH", "languages": ["kn", "en", "kn"], "profession": "student", "lens": "reader",
            "interests": ["sports:cricket", "politics"], "scope": "national", "edition_time": "07:30",
            "muted_subjects": ["politics.elections", "politics.elections"]}
    async with _as(bearer) as c:
        # Act
        put = await c.put(PROFILE, json=sent)
        got = await c.get(PROFILE)

    # Assert
    assert put.status_code == 200, put.text
    assert put.json() == got.json()
    body = got.json()
    assert body["languages"] == ["kn", "en"], "order kept, duplicates dropped"
    assert body["muted_subjects"] == ["politics.elections"]
    assert body["edition_time"] == "07:30"
    assert (body["state"], body["profession"], body["lens"], body["scope"]) == ("IN-MH", "student", "reader", "national")
    assert body["interests"] == ["sports:cricket", "politics"]


@pytest.mark.parametrize("body", [
    {"state": "IN-XX"},
    {"languages": ["xx"]},
    {"languages": []},
    {"languages": None},
    {"languages": ["en", "xx"]},
    {"profession": None},
    {"profession": "astronaut-king"},
    {"lens": "astrology"},
    {"interests": ["sports:chess"]},
    {"interests": ["nonsense"]},
    {"interests": ["SPORTS"]},
    {"scope": "galaxy"},
    {"muted_subjects": ["politics.nonsense"]},
    {"name": "Someone Else"},
    {"consented_at": None},
    {"state": "IN-KA", "favourite_colour": "blue"},
    {"edition_time": "25:00"},
    {"edition_time": "07:30:15"},
    {"edition_time": "07:30+05:30"},
    {"edition_time": 3600},
    {"state": "IN-KA", "languages": ["xx"]},  # a valid field beside an invalid one: neither is written
    {"state": "IN-KA", "scope": "all", "reads_consent": True},  # no 18+ affirmation
    {"interests": ["politics"] * 201},
])
async def test_an_invalid_put_is_refused_and_writes_nothing(body):
    # Arrange
    uid, bearer = await _account(profession="trader", languages=["en"], state="IN-DL")
    async with _as(bearer) as c:
        # Act
        r = await c.put(PROFILE, json={**body})
        after = (await c.get(PROFILE)).json()

    # Assert
    assert r.status_code == 422, r.text
    assert r.json()["error"]["code"] == "unprocessable_content"
    assert (after["state"], after["profession"], after["languages"], after["lens"], after["interests"]) == (
        "IN-DL", "trader", ["en"], None, [])
    assert (after["scope"], after["edition_time"], after["muted_subjects"], after["reads_consent"]) == (
        None, None, [], False)


async def test_a_put_never_changes_the_name_or_the_terms_consent():
    # Arrange
    uid, bearer = await _account(name="Asha", profession="trader")
    await _scalar("UPDATE users SET consented_at = now() - interval '3 days' WHERE id = :u RETURNING 1", u=str(uid))
    consented = await _scalar("SELECT consented_at FROM users WHERE id = :u", u=str(uid))
    async with _as(bearer) as c:
        # Act
        r = await c.put(PROFILE, json={"state": "IN-KA", "reads_consent": True, "adult": True})

    # Assert
    assert r.status_code == 200 and r.json()["name"] == "Asha"
    assert await _scalar("SELECT consented_at FROM users WHERE id = :u", u=str(uid)) == consented


async def test_read_consent_needs_the_adult_affirmation_in_the_same_request():
    # Arrange
    uid, bearer = await _account()
    async with _as(bearer) as c:
        # Act
        bare = await c.put(PROFILE, json={"reads_consent": True})
        minor = await c.put(PROFILE, json={"reads_consent": True, "adult": False})
        adult_alone = await c.put(PROFILE, json={"adult": True})

    # Assert
    assert bare.status_code == 422 and minor.status_code == 422
    assert adult_alone.status_code == 200 and adult_alone.json()["reads_consent"] is False
    assert await _scalar("SELECT reads_consented_at FROM users WHERE id = :u", u=str(uid)) is None


async def test_consenting_again_keeps_the_original_consent_time():
    # Arrange
    uid, bearer = await _account()
    async with _as(bearer) as c:
        first = await c.put(PROFILE, json={"reads_consent": True, "adult": True})
        await _scalar("UPDATE users SET reads_consented_at = reads_consented_at - interval '1 day' "
                      "WHERE id = :u RETURNING 1", u=str(uid))
        was = await _scalar("SELECT reads_consented_at FROM users WHERE id = :u", u=str(uid))
        # Act
        again = await c.put(PROFILE, json={"reads_consent": True, "adult": True})

    # Assert
    assert first.json()["reads_consent"] is True and again.json()["reads_consent"] is True
    assert await _scalar("SELECT reads_consented_at FROM users WHERE id = :u", u=str(uid)) == was
