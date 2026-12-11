"""The fetch connects to an address the public-address check saw (T-015-b).

The hook resolves the host and refuses a private answer; the connect used to
resolve it again, so a short-lived DNS name could answer public to the check and
private to the connect (DNS rebinding). The pinned transport resolves once, at
connect time, and connects to one of the addresses it vetted.
"""

import socket
import threading

import httpcore
import httpx
import pytest

from common import imagehash
from common.imagehash import fetch_dhash, public_transport, refuse_non_public

PUBLIC_V4 = "93.184.215.14"
PUBLIC_V6 = "2606:2800:21f:cb07:6820:80da:af6b:8b2c"
HOST = "feed.example.test"


def _info(ip: str, port: int = 443):
    if ":" in ip:
        return (socket.AF_INET6, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (ip, port, 0, 0))
    return (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (ip, port))


def _resolver(monkeypatch, *answers: list[str]):
    """getaddrinfo that gives answers[0] on the first call, answers[1] on the second, …
    and records the thread each call ran on."""
    calls: list[threading.Thread] = []

    def getaddrinfo(host, port, *a, **kw):
        assert host == HOST
        calls.append(threading.current_thread())
        return [_info(ip, port) for ip in answers[min(len(calls), len(answers)) - 1]]

    monkeypatch.setattr(imagehash.socket, "getaddrinfo", getaddrinfo)
    return calls


def _connects(monkeypatch, result=None):
    """Record every address the real backend is asked to connect to; never touch the network."""
    seen: list[str] = []

    async def connect_tcp(self, host, port, **kw):
        seen.append(host)
        if result is None:
            raise httpcore.ConnectError(f"test: no network ({host})")
        return result

    monkeypatch.setattr(httpcore.AnyIOBackend, "connect_tcp", connect_tcp)
    return seen


async def test_a_host_that_answers_public_then_private_is_never_connected(monkeypatch):
    calls = _resolver(monkeypatch, [PUBLIC_V4], ["127.0.0.1"])
    seen = _connects(monkeypatch)

    async with httpx.AsyncClient(
        transport=public_transport(), event_hooks={"request": [refuse_non_public]}
    ) as c:
        with pytest.raises(httpx.ConnectError, match="refused non-public target"):
            await c.get(f"https://{HOST}/rss")

    assert len(calls) == 2  # the hook saw public; the connect saw private and refused
    assert seen == []
    assert all(t is not threading.main_thread() for t in calls)  # getaddrinfo blocks: off the loop


async def test_one_private_address_among_public_ones_refuses_the_whole_connect(monkeypatch):
    _resolver(monkeypatch, [PUBLIC_V4, "10.0.0.7"])
    seen = _connects(monkeypatch)

    async with httpx.AsyncClient(transport=public_transport()) as c:
        with pytest.raises(httpx.ConnectError, match="refused non-public target"):
            await c.get(f"https://{HOST}/rss")

    assert seen == []


async def test_the_connect_goes_to_vetted_addresses_ipv4_first(monkeypatch):
    _resolver(monkeypatch, [PUBLIC_V6, PUBLIC_V4])
    seen = _connects(monkeypatch)

    async with httpx.AsyncClient(transport=public_transport()) as c:
        with pytest.raises(httpx.ConnectError):
            await c.get(f"https://{HOST}/rss")

    assert seen == [PUBLIC_V4, PUBLIC_V6]  # a dead IPv4 falls through to the next vetted address


async def test_tls_still_names_the_host_not_the_address(monkeypatch):
    names: list[str] = []

    class Stream(httpcore.AsyncNetworkStream):
        async def start_tls(self, ssl_context, server_hostname=None, timeout=None):
            names.append(server_hostname)
            raise httpcore.ConnectError("test: stop after the handshake starts")

        async def aclose(self):
            pass

    _resolver(monkeypatch, [PUBLIC_V4])
    seen = _connects(monkeypatch, result=Stream())

    async with httpx.AsyncClient(transport=public_transport()) as c:
        with pytest.raises(httpx.ConnectError):
            await c.get(f"https://{HOST}/rss")

    assert seen == [PUBLIC_V4]
    assert names == [HOST]


async def test_the_image_fetch_is_pinned_too(monkeypatch):
    _resolver(monkeypatch, [PUBLIC_V4], ["169.254.169.254"])
    seen = _connects(monkeypatch)

    assert await fetch_dhash(f"https://{HOST}/a.jpg") is None
    assert seen == []


def test_the_transport_refuses_to_build_without_its_pin(monkeypatch):
    class Unpinnable:
        _pool = object()  # an httpx whose pool no longer has _network_backend

    monkeypatch.setattr(imagehash.httpx, "AsyncHTTPTransport", Unpinnable)
    with pytest.raises(RuntimeError, match="address pin cannot be installed"):
        public_transport()
