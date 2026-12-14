"""A browser's push subscription, on the server (T-036-b phase 1).

Drives the real app over ASGI against the workspace test database and Redis. Pinned: the
endpoint must be https on a known push service (the sender will POST to it), the keys must
be the sizes Web Push needs, tz and lang are validated, a registration moves an endpoint to
the reader that registered it last, the per-reader cap drops the oldest, a delete touches
only the caller's own devices, and signing in carries the browser's devices to the account.
"""

import base64
import os
import random
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from api.routes.me import MAX_DEVICES_PER_READER
from common import auth, stream
from common.db import session_scope

pytestmark = pytest.mark.asyncio(loop_scope="session")

OURS = "http://localhost:3000"
THEIRS = "https://evil.example"
DEVICES = "/api/v1/me/devices"
MERGE = "/api/v1/me/follows/merge"


@pytest.fixture(autouse=True)
def _fresh_redis(monkeypatch):
    monkeypatch.setattr(stream, "_redis", None)


@pytest.fixture
def address() -> str:
    return f"10.{random.randrange(256)}.{random.randrange(256)}.{random.randrange(1, 255)}"


def _client(address: str, **headers: str) -> AsyncClient:
    from api.main import app

    return AsyncClient(transport=ASGITransport(app=app), base_url="https://t",
                       headers={"Origin": OURS, "X-Forwarded-For": address, **headers})


def _b64(n: int, first: bytes = b"") -> str:
    return base64.urlsafe_b64encode(first + os.urandom(n - len(first))).rstrip(b"=").decode()


def _sub(host: str = "fcm.googleapis.com", **over) -> dict:
    body = {"endpoint": f"https://{host}/fcm/send/{uuid.uuid4().hex}",
            "keys": {"p256dh": _b64(65, b"\x04"), "auth": _b64(16)}}
    return body | over


async def _user() -> tuple[uuid.UUID, str]:
    uid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO users (id, email) VALUES (:i, :e)"),
                        {"i": str(uid), "e": f"d-{uid.hex[:10]}@example.com"})
        bearer = await auth.create_session(s, uid)
    return uid, bearer


async def _rows(endpoint: str) -> list[dict]:
    async with session_scope() as s:
        return [dict(r) for r in (await s.execute(text(
            "SELECT reader_id::text AS reader_id, channel, keys, lang, tz FROM push_devices WHERE token = :t"),
            {"t": endpoint})).mappings()]


async def _account_reader(uid: uuid.UUID) -> str:
    async with session_scope() as s:
        return str(await s.scalar(text("SELECT id FROM readers WHERE user_id = :u"), {"u": str(uid)}))


async def test_a_signed_out_browser_registers_a_subscription_with_its_zone_and_language(address):
    # Arrange
    sub = _sub(tz="Europe/London", lang="hi")
    async with _client(address) as c:
        # Act
        r = await c.post(DEVICES, json=sub)
        issued = c.cookies.get("prism_reader")

    # Assert
    assert r.status_code == 204, r.text
    assert issued, "a signed-out registration issues a reader, as a signed-out follow does"
    [row] = await _rows(sub["endpoint"])
    assert row["channel"] == "webpush" and row["tz"] == "Europe/London" and row["lang"] == "hi"
    assert row["keys"] == sub["keys"]


async def test_keys_are_stored_in_one_form_and_a_browser_tag_as_its_language(address):
    """Padded or not, a key is one string, so the same subscription always matches itself."""
    sub = _sub(lang="en-US")
    padded = sub | {"keys": {k: v + "=" * (-len(v) % 4) for k, v in sub["keys"].items()}}
    async with _client(address) as c:
        r = await c.post(DEVICES, json=padded)
    assert r.status_code == 204, r.text
    [row] = await _rows(sub["endpoint"])
    assert row["keys"] == sub["keys"] and row["lang"] == "en"


async def test_an_omitted_zone_or_language_is_stored_as_unknown(address):
    """Not defaulted at write: the tick falls back device → account → IST/en (phase 2)."""
    sub = _sub()
    async with _client(address) as c:
        r = await c.post(DEVICES, json=sub)
    assert r.status_code == 204, r.text
    [row] = await _rows(sub["endpoint"])
    assert (row["tz"], row["lang"]) == (None, None)


@pytest.mark.parametrize("host", ["jmt17.google.com", "updates.push.services.mozilla.com", "a.b.push.services.mozilla.com", "web.push.apple.com",
                                  "wns2-par02p.notify.windows.com"])
async def test_each_known_push_service_is_accepted(address, host):
    async with _client(address) as c:
        r = await c.post(DEVICES, json=_sub(host))
    assert r.status_code == 204, r.text


@pytest.mark.parametrize("endpoint", [
    "http://fcm.googleapis.com/fcm/send/x",            # not https
    "https://evil.example/fcm/send/x",                 # not a push service
    "https://fcm.googleapis.com.evil.example/x",       # a suffix is not the host
    "https://evilnotify.windows.com/x",                # a label must end at a dot
    "https://169.254.169.254/latest/meta-data",        # the metadata service
    "https://user@fcm.googleapis.com/x",               # credentials in the URL
    "https://fcm.googleapis.com:8443/x",               # another port
    "https://fcm.googleapis.com/" + "x" * 1100,        # too long
    "https://evil.example/?u=https://fcm.googleapis.com/x",  # a push URL inside another
    "https://fcm.googleapis.com/x\\@evil.example/",    # a backslash
    "https://fcm.googleapis.com/x y",                  # a space
    "https://fcm.googleapis.com/x\n",                  # a trailing newline ($ would pass it)
    "https://push.services.mozilla.com.evil.example/x",  # a known name as a label
    "https://mail.google.com/mail/u/0",                # google.com only under /fcm/send/
])
async def test_an_endpoint_the_sender_should_never_post_to_is_refused(address, endpoint):
    # Arrange
    sub = _sub(endpoint=endpoint)
    async with _client(address) as c:
        # Act
        r = await c.post(DEVICES, json=sub)

    # Assert
    assert r.status_code == 422, r.text
    assert await _rows(endpoint) == []


@pytest.mark.parametrize("keys", [
    {"p256dh": _b64(64), "auth": _b64(16)},           # a P-256 point is 65 bytes
    {"p256dh": _b64(65, b"\x04"), "auth": _b64(15)},  # the auth secret is 16
    {"p256dh": "not base64!", "auth": _b64(16)},
    {"p256dh": (k := _b64(65, b"\x04"))[:40] + "...." + k[40:], "auth": _b64(16)},  # decoding drops the dots
    {"p256dh": _b64(65, b"\x04")},                    # missing
])
async def test_keys_of_the_wrong_shape_are_refused(address, keys):
    async with _client(address) as c:
        r = await c.post(DEVICES, json=_sub(keys=keys))
    assert r.status_code == 422, r.text


@pytest.mark.parametrize("over", [{"tz": "Mars/Olympus"}, {"tz": "../../etc/passwd"}, {"tz": "Asia"},
                                  {"tz": "asia/kolkata"}, {"lang": "xx"}, {"lang": "xx-IN"}])
async def test_an_unknown_zone_or_language_is_refused(address, over):
    async with _client(address) as c:
        r = await c.post(DEVICES, json=_sub(**over))
    assert r.status_code == 422, r.text


async def test_another_sites_page_cannot_register(address):
    sub = _sub()
    async with _client(address, Origin=THEIRS) as c:
        r = await c.post(DEVICES, json=sub)
        issued = c.cookies.get("prism_reader")
    assert r.status_code == 403
    assert issued is None and await _rows(sub["endpoint"]) == []


async def test_registering_again_updates_the_row_and_moves_it_to_the_registering_reader(address):
    """A shared browser that signs out re-registers onto its own reader: the account stops
    being told on it. The endpoint is one row however often it registers."""
    # Arrange
    uid, bearer = await _user()
    sub = _sub(lang="hi")
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        await account.post(DEVICES, json=sub)
    async with _client(address) as signed_out:
        # Act
        r = await signed_out.post(DEVICES, json={"endpoint": sub["endpoint"], "keys": sub["keys"], "tz": "Asia/Dubai"})

    # Assert: the new zone; the language it did not send again is kept
    assert r.status_code == 204, r.text
    [row] = await _rows(sub["endpoint"])
    assert row["reader_id"] != await _account_reader(uid)
    assert (row["tz"], row["lang"]) == ("Asia/Dubai", "hi")


async def test_an_endpoint_without_its_keys_is_neither_moved_nor_forgotten(address, monkeypatch):
    """Knowing an endpoint is not holding the subscription: another reader sending other keys
    gets 409, and a refused signed-out caller with other keys deletes nothing."""
    # Arrange
    import api.routes.me as me

    uid, bearer = await _user()
    sub = _sub()
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        await account.post(DEVICES, json=sub)
    forged = sub | {"keys": {"p256dh": _b64(65, b"\x04"), "auth": _b64(16)}}
    _, other_bearer = await _user()

    # Act
    async with _client(address, Authorization=f"Bearer {other_bearer}") as other:
        moved = await other.post(DEVICES, json=forged)

    async def refused(_ip):
        return "ip"

    monkeypatch.setattr(me, "reader_issue_refused", refused)
    async with _client(address) as signed_out:
        forgotten = await signed_out.post(DEVICES, json=forged)

    # Assert
    assert moved.status_code == 409 and forgotten.status_code == 429
    [row] = await _rows(sub["endpoint"])
    assert row["reader_id"] == await _account_reader(uid) and row["keys"] == sub["keys"]


async def test_a_reader_may_change_the_keys_of_its_own_endpoint(address):
    _, bearer = await _user()
    sub = _sub()
    new_keys = {"p256dh": _b64(65, b"\x04"), "auth": _b64(16)}
    async with _client(address, Authorization=f"Bearer {bearer}") as c:
        await c.post(DEVICES, json=sub)
        r = await c.post(DEVICES, json=sub | {"keys": new_keys})
    assert r.status_code == 204, r.text
    [row] = await _rows(sub["endpoint"])
    assert row["keys"] == new_keys


async def test_past_the_cap_the_oldest_device_is_dropped(address):
    # Arrange
    _, bearer = await _user()
    _, other_bearer = await _user()
    bystander = _sub()
    async with _client(address, Authorization=f"Bearer {other_bearer}") as other:
        await other.post(DEVICES, json=bystander)
    subs = [_sub() for _ in range(MAX_DEVICES_PER_READER + 1)]
    async with _client(address, Authorization=f"Bearer {bearer}") as c:
        # Act
        for s in subs:
            assert (await c.post(DEVICES, json=s)).status_code == 204

    # Assert: only this reader's oldest goes
    assert await _rows(subs[0]["endpoint"]) == []
    assert len(await _rows(bystander["endpoint"])) == 1
    for s in subs[1:]:
        assert len(await _rows(s["endpoint"])) == 1


async def test_a_device_that_registers_again_is_the_newest_and_is_kept(address):
    # Arrange: at the cap, the first device registers again
    _, bearer = await _user()
    subs = [_sub() for _ in range(MAX_DEVICES_PER_READER)]
    async with _client(address, Authorization=f"Bearer {bearer}") as c:
        for s in subs:
            await c.post(DEVICES, json=s)
        await c.post(DEVICES, json=subs[0])
        # Act
        await c.post(DEVICES, json=_sub())

    # Assert: the second-oldest went, not the one still in use
    assert await _rows(subs[0]["endpoint"]) and await _rows(subs[1]["endpoint"]) == []


@pytest.mark.parametrize(("why", "status"), [("ip", 429), ("down", 503)])
async def test_a_signed_out_browser_refused_a_reader_still_leaves_the_account(address, monkeypatch, why, status):
    """After sign-out the cookie is gone, so re-registering issues a reader; if that is
    refused (429/503) the endpoint must still stop telling the account."""
    # Arrange
    import api.routes.me as me

    uid, bearer = await _user()
    sub = _sub()
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        await account.post(DEVICES, json=sub)

    async def refused(_ip):
        return why

    monkeypatch.setattr(me, "reader_issue_refused", refused)
    async with _client(address) as signed_out:
        # Act
        r = await signed_out.post(DEVICES, json=sub)

    # Assert
    assert r.status_code == status
    assert await _rows(sub["endpoint"]) == []


async def test_a_reader_deletes_only_its_own_device(address):
    # Arrange
    _, bearer = await _user()
    _, other_bearer = await _user()
    mine, theirs = _sub(), _sub()
    async with _client(address, Authorization=f"Bearer {other_bearer}") as other:
        await other.post(DEVICES, json=theirs)
    async with _client(address, Authorization=f"Bearer {bearer}") as c:
        await c.post(DEVICES, json=mine)
        # Act
        gone = await c.request("DELETE", DEVICES, json={"endpoint": mine["endpoint"]})
        not_mine = await c.request("DELETE", DEVICES, json={"endpoint": theirs["endpoint"]})

    # Assert
    assert gone.status_code == 204 and not_mine.status_code == 204
    assert await _rows(mine["endpoint"]) == []
    assert len(await _rows(theirs["endpoint"])) == 1


async def test_a_signed_out_delete_creates_no_reader(address):
    async with session_scope() as s:
        before = await s.scalar(text("SELECT count(*) FROM readers"))
    async with _client(address) as c:
        r = await c.request("DELETE", DEVICES, json={"endpoint": _sub()["endpoint"]})
        issued = c.cookies.get("prism_reader")
    async with session_scope() as s:
        after = await s.scalar(text("SELECT count(*) FROM readers"))
    assert r.status_code == 204 and issued is None and after == before


async def test_a_signed_out_browser_deletes_its_own_device_by_its_cookie(address):
    sub = _sub()
    async with _client(address) as c:
        await c.post(DEVICES, json=sub)
        r = await c.request("DELETE", DEVICES, json={"endpoint": sub["endpoint"]})
    assert r.status_code == 204 and await _rows(sub["endpoint"]) == []


async def test_signed_in_but_not_merged_the_browser_still_deletes_its_own_device(address):
    # Arrange: registered signed out; the page signs in and never merges (or the merge was refused)
    _, bearer = await _user()
    sub = _sub()
    async with _client(address) as c:
        await c.post(DEVICES, json=sub)
        # Act
        r = await c.request("DELETE", DEVICES, json={"endpoint": sub["endpoint"]},
                            headers={"Authorization": f"Bearer {bearer}"})

    # Assert
    assert r.status_code == 204 and await _rows(sub["endpoint"]) == []


async def test_another_sites_page_cannot_delete(address):
    sub = _sub()
    async with _client(address) as c:
        await c.post(DEVICES, json=sub)
        r = await c.request("DELETE", DEVICES, json={"endpoint": sub["endpoint"]}, headers={"Origin": THEIRS})
    assert r.status_code == 403 and len(await _rows(sub["endpoint"])) == 1


async def test_signing_in_carries_the_browsers_device_to_the_account(address):
    """The merge deletes the device reader; without the move its subscription would cascade away."""
    # Arrange
    uid, bearer = await _user()
    sub = _sub()
    async with _client(address) as device:
        await device.post(DEVICES, json=sub)
        # Act
        merged = await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})

    # Assert
    assert merged.status_code == 200, merged.text
    [row] = await _rows(sub["endpoint"])
    assert row["reader_id"] == await _account_reader(uid)


async def test_signing_in_keeps_the_account_within_the_device_cap(address):
    # Arrange: the account is at the cap; the browser brings two more
    uid, bearer = await _user()
    held = [_sub() for _ in range(MAX_DEVICES_PER_READER)]
    async with _client(address, Authorization=f"Bearer {bearer}") as account:
        for s in held:
            await account.post(DEVICES, json=s)
    brought = [_sub(), _sub()]
    async with _client(address) as device:
        for s in brought:
            await device.post(DEVICES, json=s)
        # Act
        await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})

    # Assert: the two oldest of the account's go
    async with session_scope() as s:
        n = await s.scalar(text("SELECT count(*) FROM push_devices WHERE reader_id = :r"),
                           {"r": await _account_reader(uid)})
    assert n == MAX_DEVICES_PER_READER
    assert await _rows(held[0]["endpoint"]) == [] and await _rows(held[1]["endpoint"]) == []
    assert all([await _rows(s["endpoint"]) for s in brought])


async def test_the_browser_signing_in_is_never_the_device_the_cap_drops(address):
    # Arrange: this browser registered before all ten of the account's devices
    uid, bearer = await _user()
    mine = _sub()
    async with _client(address) as device:
        await device.post(DEVICES, json=mine)
        async with _client(address, Authorization=f"Bearer {bearer}") as account:
            held = [_sub() for _ in range(MAX_DEVICES_PER_READER)]
            for s in held:
                await account.post(DEVICES, json=s)
        # Act
        await device.post(MERGE, headers={"Authorization": f"Bearer {bearer}"})

    # Assert
    [row] = await _rows(mine["endpoint"])
    assert row["reader_id"] == await _account_reader(uid)
    assert await _rows(held[0]["endpoint"]) == []


async def test_deleting_the_account_deletes_its_devices(address):
    uid, bearer = await _user()
    sub = _sub()
    async with _client(address, Authorization=f"Bearer {bearer}") as c:
        await c.post(DEVICES, json=sub)
    async with session_scope() as s:
        await s.execute(text("DELETE FROM sessions WHERE user_id = :u"), {"u": str(uid)})
        await s.execute(text("DELETE FROM users WHERE id = :u"), {"u": str(uid)})
    assert await _rows(sub["endpoint"]) == []
