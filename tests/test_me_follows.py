"""What a reader follows, on the server, for an account or a signed-out browser (T-035).

Drives the real app over ASGI against the workspace test database and Redis. Pinned:
the signed-out reader cookie (HttpOnly, issued by the server, stored as a hash, never
adopted from the request), its per-address issuance cap (fail closed), the origin rule
for cookie writes, per-kind validation, the 500 cap, the explicit device→account merge,
the account's cascade, and `private, no-store` on every response.
"""

import hashlib
import random
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from common import auth, stream
from common.db import session_scope
from common.quota import MAX_FOLLOWS_PER_READER, READER_ISSUE_PER_IP_PER_DAY

pytestmark = pytest.mark.asyncio(loop_scope="session")

OURS = "http://localhost:3000"  # in cors_origin_list by default
THEIRS = "https://evil.example"
FOLLOWS = "/api/v1/me/follows"
MERGE = "/api/v1/me/follows/merge"


@pytest.fixture(autouse=True)
def _fresh_redis(monkeypatch):
    monkeypatch.setattr(stream, "_redis", None)  # a client bound to another test's loop


@pytest.fixture
def address() -> str:
    """One address per test, so the day's issuance counter is this test's alone."""
    return f"10.{random.randrange(256)}.{random.randrange(256)}.{random.randrange(1, 255)}"


def _client(address: str, **headers: str) -> AsyncClient:
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t",
                       headers={"Origin": OURS, "X-Forwarded-For": address, **headers})


async def _user() -> tuple[uuid.UUID, str]:
    uid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"),
                        {"i": str(uid), "e": f"f-{uid.hex[:10]}@example.com"})
        bearer = await auth.create_session(s, uid)
    return uid, bearer


async def _bearer_for(uid: uuid.UUID) -> str:
    async with session_scope() as s:
        return await auth.create_session(s, uid)


async def _scalar(sql: str, **params) -> object:
    async with session_scope() as s:
        return (await s.execute(text(sql), params)).scalar()


async def _story(merged_into: uuid.UUID | None = None) -> uuid.UUID:
    sid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, merged_into) '
                             "VALUES (:i, :sl, 'x', '[]'::jsonb, '[]'::jsonb, :m)"),
                        {"i": str(sid), "sl": f"mf-{sid.hex[:12]}", "m": str(merged_into) if merged_into else None})
    return sid


async def _entity() -> uuid.UUID:
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO entities (id, slug, name, entity_type) VALUES (:i, :s, 'X', 'person')"),
                        {"i": str(eid), "s": f"mf-{eid.hex[:12]}"})
    return eid


def _pairs(r) -> set[tuple[str, str]]:
    return {(i["kind"], i["value"]) for i in r.json()["items"]}


async def test_a_signed_out_follow_issues_an_httponly_cookie_stored_only_as_its_hash(address):
    # Arrange
    async with _client(address) as c:
        # Act
        r = await c.post(FOLLOWS, json={"kind": "ticker", "value": "sbin"})
        token = c.cookies.get("prism_reader")
        listed = await c.get(FOLLOWS)

    # Assert
    assert r.status_code == 200, r.text
    header = r.headers["set-cookie"].lower()
    assert "prism_reader=" in header and "httponly" in header and "samesite=lax" in header and "secure" in header
    assert listed.json()["items"][0] | {"created_at": None} == {
        "kind": "ticker", "value": "SBIN", "alerts": True, "created_at": None}
    stored = hashlib.sha256(token.encode()).hexdigest()
    assert await _scalar("SELECT count(*) FROM readers WHERE token_hash = :h", h=stored) == 1
    assert await _scalar("SELECT count(*) FROM readers WHERE token_hash = :t", t=token) == 0


async def test_the_same_cookie_is_the_same_reader(address):
    # Arrange
    before = await _scalar("SELECT count(*) FROM readers")
    async with _client(address) as c:
        await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        # Act
        second = await c.post(FOLLOWS, json={"kind": "state", "value": "IN-KA"})
        listed = await c.get(FOLLOWS)

    # Assert
    assert "set-cookie" not in second.headers
    assert await _scalar("SELECT count(*) FROM readers") == before + 1
    assert _pairs(listed) == {("ticker", "SBIN"), ("state", "IN-KA")}


async def test_an_unknown_cookie_is_never_adopted(address):
    # Arrange
    forged = "made-up-by-the-caller-" + uuid.uuid4().hex
    async with _client(address) as c:
        c.cookies.set("prism_reader", forged)
        # Act
        read = await c.get(FOLLOWS)
        wrote = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        issued = wrote.cookies.get("prism_reader")

    # Assert
    assert read.status_code == 200 and read.json()["items"] == []
    assert wrote.status_code == 200 and issued and issued != forged
    forged_hash = hashlib.sha256(forged.encode()).hexdigest()
    assert await _scalar("SELECT count(*) FROM readers WHERE token_hash IN (:f, :t)", f=forged_hash, t=forged) == 0


async def test_a_get_never_writes(address):
    # Arrange
    uid, bearer = await _user()
    async with _client(address) as c:
        await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        device_hash = hashlib.sha256(c.cookies.get("prism_reader").encode()).hexdigest()
        seen = await _scalar("SELECT last_seen_at FROM readers WHERE token_hash = :h", h=device_hash)
        readers = await _scalar("SELECT count(*) FROM readers")
        # Act
        device_get = await c.get(FOLLOWS)
    async with _client(address) as fresh:
        anonymous_get = await fresh.get(FOLLOWS)
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        account_get = await account.get(FOLLOWS)

    # Assert
    assert "set-cookie" not in device_get.headers and "set-cookie" not in anonymous_get.headers
    assert anonymous_get.json()["items"] == [] and account_get.json()["items"] == []
    assert await _scalar("SELECT count(*) FROM readers") == readers
    assert await _scalar("SELECT count(*) FROM readers WHERE user_id = :u", u=str(uid)) == 0
    assert await _scalar("SELECT last_seen_at FROM readers WHERE token_hash = :h", h=device_hash) == seen


async def test_a_cookie_write_from_another_sites_page_is_refused(address):
    # Arrange
    async with _client(address) as c:
        await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        readers = await _scalar("SELECT count(*) FROM readers")
        # Act
        added = await c.post(FOLLOWS, json={"kind": "ticker", "value": "TCS"}, headers={"Origin": THEIRS})
        removed = await c.delete(FOLLOWS, params={"kind": "ticker", "value": "SBIN"}, headers={"Origin": THEIRS})
        listed = await c.get(FOLLOWS)

    # Assert
    assert added.status_code == 403 and removed.status_code == 403
    assert "set-cookie" not in added.headers, "another site's page must not be issued a reader"
    assert _pairs(listed) == {("ticker", "SBIN")}
    assert await _scalar("SELECT count(*) FROM readers") == readers


async def test_one_address_is_issued_at_most_20_readers_a_day(address):
    # Arrange
    async with _client(address) as c:
        for _ in range(READER_ISSUE_PER_IP_PER_DAY):
            c.cookies.clear()
            assert (await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})).status_code == 200
        c.cookies.clear()
        # Act
        over = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})

    # Assert
    assert over.status_code == 429 and "set-cookie" not in over.headers
    assert over.json()["error"]["code"] == "too_many_requests"


async def test_no_reader_is_issued_while_redis_is_away(address, monkeypatch):
    # Arrange
    def away():
        raise ConnectionError("redis is away")

    monkeypatch.setattr("common.stream.get_redis", away)
    before = await _scalar("SELECT count(*) FROM readers")
    async with _client(address) as c:
        # Act
        r = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})

    # Assert
    assert r.status_code == 503 and "set-cookie" not in r.headers
    assert await _scalar("SELECT count(*) FROM readers") == before


@pytest.mark.parametrize(("kind", "value"), [
    ("story", "not-a-uuid"), ("story", str(uuid.uuid4())), ("entity", str(uuid.uuid4())),
    ("subject", "politics.nonsense"), ("state", "IN-XX"), ("ticker", "NOT A TICKER"), ("ticker", "X" * 21),
    ("sector", "finance"), ("lens", "markets"), ("ticker", ""),
])
async def test_a_value_that_is_not_a_known_thing_of_its_kind_is_refused(address, kind, value):
    # Arrange
    async with _client(address) as c:
        # Act
        r = await c.post(FOLLOWS, json={"kind": kind, "value": value})

    # Assert
    assert r.status_code == 422, r.text
    assert r.json()["error"]["code"] == "unprocessable_content"
    assert "set-cookie" not in r.headers, "a refused follow issues no reader"


async def test_each_kind_accepts_a_real_value():
    # Arrange
    _, bearer = await _user()
    story, entity = await _story(), await _entity()
    async with _client("10.0.0.1", Authorization=f"Bearer {bearer}") as c:
        # Act
        for kind, value in (("story", str(story)), ("entity", str(entity).upper()), ("subject", "politics.elections"),
                            ("state", "IN-KA"), ("ticker", " m&m ")):
            assert (await c.post(FOLLOWS, json={"kind": kind, "value": value})).status_code == 200
        listed = await c.get(FOLLOWS)
        only_states = await c.get(FOLLOWS, params={"kind": "state"})

    # Assert
    assert _pairs(listed) == {("story", str(story)), ("entity", str(entity)), ("subject", "politics.elections"),
                              ("state", "IN-KA"), ("ticker", "M&M")}
    assert _pairs(only_states) == {("state", "IN-KA")}


async def test_a_merged_story_is_followed_as_its_survivor():
    # Arrange
    _, bearer = await _user()
    survivor = await _story()
    absorbed = await _story(merged_into=await _story(merged_into=survivor))
    async with _client("10.0.0.1", Authorization=f"Bearer {bearer}") as c:
        # Act
        r = await c.post(FOLLOWS, json={"kind": "story", "value": str(absorbed)})
        unfollowed = await c.delete(FOLLOWS, params={"kind": "story", "value": str(absorbed)})

    # Assert
    assert _pairs(r) == {("story", str(survivor))}
    assert unfollowed.json()["items"] == []


async def test_alerts_are_on_for_a_new_follow_and_kept_unless_given():
    # Arrange
    _, bearer = await _user()
    async with _client("10.0.0.1", Authorization=f"Bearer {bearer}") as c:
        # Act
        off = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN", "alerts": False})
        again = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        on = await c.post(FOLLOWS, json={"kind": "state", "value": "IN-KA"})

    # Assert
    assert off.json()["items"][0]["alerts"] is False
    assert again.json()["items"][0]["alerts"] is False
    assert {i["value"]: i["alerts"] for i in on.json()["items"]} == {"SBIN": False, "IN-KA": True}


async def test_a_reader_follows_at_most_500_things():
    # Arrange
    uid, bearer = await _user()
    async with session_scope() as s:
        rid = (await s.execute(text("INSERT INTO readers (user_id) VALUES (:u) RETURNING id"), {"u": str(uid)})).scalar()
        await s.execute(text("INSERT INTO follows (reader_id, kind, value) "
                             "SELECT :r, 'ticker', 'T' || n FROM generate_series(1, :cap) n"),
                        {"r": str(rid), "cap": MAX_FOLLOWS_PER_READER})
    async with _client("10.0.0.1", Authorization=f"Bearer {bearer}") as c:
        # Act
        one_more = await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        existing = await c.post(FOLLOWS, json={"kind": "ticker", "value": "T1", "alerts": False})

    # Assert
    assert one_more.status_code == 422 and one_more.json()["error"]["details"]["cap"] == MAX_FOLLOWS_PER_READER
    assert existing.status_code == 200, "changing a follow at the cap is not a new follow"
    assert await _scalar("SELECT count(*) FROM follows WHERE reader_id = :r", r=str(rid)) == MAX_FOLLOWS_PER_READER


async def test_one_readers_writes_never_touch_anothers_follows(address):
    # Arrange
    async with _client(address) as a, _client(address) as b:
        await a.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        await b.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        await b.post(FOLLOWS, json={"kind": "ticker", "value": "TCS"})
        # Act
        after_a_unfollows = await a.delete(FOLLOWS, params={"kind": "ticker", "value": "SBIN"})
        b_listed = await b.get(FOLLOWS)

    # Assert
    assert after_a_unfollows.json()["items"] == []
    assert _pairs(b_listed) == {("ticker", "SBIN"), ("ticker", "TCS")}


async def test_a_follow_on_one_signed_in_browser_shows_on_another():
    """Done-when, first half: follow on session A, read it on session B of the same account."""
    # Arrange
    uid, first = await _user()
    second = await _bearer_for(uid)
    story = await _story()
    async with _client("10.0.0.1", Authorization=f"Bearer {first}") as laptop:
        await laptop.post(FOLLOWS, json={"kind": "story", "value": str(story)})
    async with _client("10.0.0.2", Authorization=f"Bearer {second}") as phone:
        # Act
        listed = await phone.get(FOLLOWS)

    # Assert
    assert _pairs(listed) == {("story", str(story))}


async def test_signing_in_merges_the_devices_follows_into_the_account_once(address):
    # Arrange
    uid, bearer = await _user()
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        await account.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN", "alerts": False})
        await account.post(FOLLOWS, json={"kind": "ticker", "value": "TCS", "alerts": True})
    async with _client(address) as device:
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN", "alerts": True})
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "TCS", "alerts": False})
        await device.post(FOLLOWS, json={"kind": "state", "value": "IN-KA"})
        token = device.cookies.get("prism_reader")
        device_hash = hashlib.sha256(token.encode()).hexdigest()

        # Act
        merged = await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})
        device.cookies.set("prism_reader", token)  # a replay: the same cookie again
        replay = await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})

    # Assert
    assert merged.status_code == 200, merged.text
    assert {(i["value"], i["alerts"]) for i in merged.json()["items"]} == {
        ("SBIN", True), ("TCS", True), ("IN-KA", True)}, "alerts are on if either side had them on"
    assert "prism_reader=" in merged.headers["set-cookie"] and "max-age=0" in merged.headers["set-cookie"].lower()
    assert await _scalar("SELECT count(*) FROM readers WHERE token_hash = :h", h=device_hash) == 0
    assert replay.status_code == 200 and replay.json() == merged.json()


async def test_a_merge_past_the_cap_is_refused_whole_and_loses_nothing(address):
    """At the cap the merge is refused with 422 and changes nothing: the device keeps its
    follows and its cookie, so nothing is lost without the client being told."""
    # Arrange
    uid, bearer = await _user()
    async with session_scope() as s:
        rid = (await s.execute(text("INSERT INTO readers (user_id) VALUES (:u) RETURNING id"), {"u": str(uid)})).scalar()
        await s.execute(text("INSERT INTO follows (reader_id, kind, value) "
                             "SELECT :r, 'ticker', 'T' || n FROM generate_series(1, :n) n"),
                        {"r": str(rid), "n": MAX_FOLLOWS_PER_READER - 1})
    async with _client(address) as device:
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "T1"})  # already the account's: not new
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "TCS"})
        # Act
        refused = await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})
        kept = await device.get(FOLLOWS)

    # Assert
    assert refused.status_code == 422 and refused.json()["error"]["details"]["cap"] == MAX_FOLLOWS_PER_READER
    assert "set-cookie" not in refused.headers
    assert _pairs(kept) == {("ticker", "T1"), ("ticker", "SBIN"), ("ticker", "TCS")}
    assert await _scalar("SELECT count(*) FROM follows WHERE reader_id = :r", r=str(rid)) == MAX_FOLLOWS_PER_READER - 1


async def test_a_merge_needs_a_session_and_our_own_page(address):
    # Arrange
    _, bearer = await _user()
    async with _client(address) as device:
        await device.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
        # Act
        anonymous = await device.post(MERGE)
        foreign = await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}", "Origin": THEIRS})
        kept = await device.get(FOLLOWS)

    # Assert
    assert anonymous.status_code == 401 and foreign.status_code == 403
    assert _pairs(kept) == {("ticker", "SBIN")}


async def test_deleting_an_account_deletes_its_reader_and_follows():
    # Arrange
    uid, bearer = await _user()
    async with _client("10.0.0.1", Authorization=f"Bearer {bearer}") as c:
        await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"})
    rid = await _scalar("SELECT id FROM readers WHERE user_id = :u", u=str(uid))

    # Act
    async with session_scope() as s:
        await s.execute(text("DELETE FROM sessions WHERE user_id = :u"), {"u": str(uid)})
        await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": str(uid)})

    # Assert
    assert rid is not None
    assert await _scalar("SELECT count(*) FROM readers WHERE id = :r", r=str(rid)) == 0
    assert await _scalar("SELECT count(*) FROM follows WHERE reader_id = :r", r=str(rid)) == 0


async def test_every_me_response_says_private_no_store(address):
    # Arrange
    async with _client(address) as c:
        # Act
        responses = [
            await c.get(FOLLOWS),
            await c.post(FOLLOWS, json={"kind": "ticker", "value": "SBIN"}),
            await c.post(FOLLOWS, json={"kind": "sector", "value": "finance"}),
            await c.delete(FOLLOWS, params={"kind": "ticker", "value": "SBIN"}),
            await c.post(MERGE),
        ]

    # Assert
    assert [r.status_code for r in responses] == [200, 200, 422, 200, 401]
    assert {r.headers.get("cache-control") for r in responses} == {"private, no-store"}
