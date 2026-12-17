"""A perceptual fingerprint for a report's photo, so two uploads of one picture
read as one picture.

BBC's Tamil, Telugu and Bengali editions each upload the same photograph under
a new id, so no URL check can see the repeat; a reader saw the same face three
times in a story's rail (2026-09-20). dHash: shrink to 9×8 greyscale, compare
each pixel with its right neighbour, 64 bits. Two crops or re-encodes of one
photo land within a few bits of each other; two different photos almost never
do. The image is fetched once, small, and discarded — Prism never stores or
serves it (DESIGN.md § Images).
"""
from __future__ import annotations

import asyncio
import io
import ipaddress
import socket
import time
from urllib.parse import urlparse

import httpcore
import httpx

from common.logging import get_logger

logger = get_logger(__name__)

MAX_BYTES = 3 * 1024 * 1024
MAX_HOPS = 3
UA = "Mozilla/5.0 (compatible; Prism/1.0; +https://readprism.news)"


def public_http_url(url: str) -> bool:
    """True only for an http(s) URL whose host resolves entirely to public
    addresses. The URL comes from a publisher's feed or page metadata, which a
    compromised feed controls, and the worker fetches it from inside the
    deployment — so loopback, private, link-local (cloud metadata) and any
    non-http scheme are refused before a socket is opened."""
    # A bad port, an over-long label (UnicodeError) or a scoped address raises
    # ValueError somewhere in here; any of them is a refusal, never a crash.
    try:
        u = urlparse(url)
        if u.scheme not in ("http", "https") or not u.hostname:
            return False
        return bool(_public_addresses(u.hostname, u.port or (443 if u.scheme == "https" else 80)))
    except (OSError, ValueError):
        return False


def _public_addresses(host: str, port: int) -> list[str]:
    """Every address the host resolves to, IPv4 first, or [] unless all are public.
    Raises OSError/ValueError on a failed lookup or an unparseable address."""
    infos = socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)
    ips = [ipaddress.ip_address(info[4][0]) for info in infos]
    if not ips or not all(ip.is_global for ip in ips):
        return []
    # IPv4 first (a stable sort): one address is tried at a time, so a dead
    # IPv6 route would otherwise cost a connect timeout on every fetch.
    return [str(ip) for ip in sorted(ips, key=lambda ip: ip.version)]


class _VettedAddressBackend(httpcore.AnyIOBackend):
    """Resolves the host once, at connect time, and connects only to an address
    that answer vetted. Without it the hook's lookup and the connect's lookup are
    two answers, and a short-lived DNS name can give public then private (DNS
    rebinding). TLS still names the host: httpcore passes the origin's host,
    not this address, to start_tls, and the Host header is never touched."""

    async def connect_tcp(self, host, port, timeout=None, local_address=None, socket_options=None):
        # One deadline for the lookup and every address, so N dead addresses
        # cost one connect timeout, not N. None stays unbounded.
        deadline = None if timeout is None else time.monotonic() + timeout

        def remaining() -> float | None:
            if deadline is None:
                return None
            if (left := deadline - time.monotonic()) <= 0:
                raise httpcore.ConnectTimeout(f"connect to {host} timed out")
            return left

        try:  # getaddrinfo blocks: in a thread
            ips = await asyncio.wait_for(asyncio.to_thread(_public_addresses, host, port), remaining())
        except TimeoutError as exc:  # before OSError, which it subclasses
            raise httpcore.ConnectTimeout(f"lookup of {host} timed out") from exc
        except (OSError, ValueError) as exc:  # a failed lookup, not a refusal
            raise httpcore.ConnectError(f"lookup of {host} failed") from exc
        if not ips:
            logger.warning("refused_non_public_target", host=host)
            raise httpcore.ConnectError(f"refused non-public target {host}")
        last: Exception | None = None
        for i, ip in enumerate(ips):
            left = remaining()  # outside the try: a spent deadline ends the loop
            # Each address gets its share of what is left, so one that drops
            # packets cannot spend the whole deadline before the next is tried.
            share = None if left is None else left / (len(ips) - i)
            try:
                return await super().connect_tcp(
                    ip, port, timeout=share, local_address=local_address, socket_options=socket_options
                )
            except (httpcore.ConnectError, httpcore.ConnectTimeout) as exc:
                last = exc
        raise last


def public_transport() -> httpx.AsyncHTTPTransport:
    """A transport whose every connection goes to an address the check vetted.
    Pooled keep-alive connections are reused only for the host they were vetted
    for. Passing it as `transport=` also turns off proxies from the environment,
    which would resolve the host themselves."""
    transport = httpx.AsyncHTTPTransport()
    # httpx takes no network backend, so the pool's is replaced; an httpx that
    # renames it must fail here, never fetch unpinned.
    if not hasattr(transport._pool, "_network_backend"):
        raise RuntimeError("httpx's pool has no _network_backend; the address pin cannot be installed")
    transport._pool._network_backend = _VettedAddressBackend()
    return transport


async def refuse_non_public(request: httpx.Request) -> None:
    """httpx request hook: runs for the first request AND every redirect hop,
    so a client built with `event_hooks={"request": [refuse_non_public]}` can
    follow redirects and still never reach a private address."""
    if not await asyncio.to_thread(public_http_url, str(request.url)):  # getaddrinfo blocks
        raise httpx.RequestError(f"refused non-public target {request.url.host}", request=request)


def dhash_bytes(data: bytes) -> str | None:
    """64-bit difference hash as 16 hex chars, or None if the bytes are not an image."""
    try:
        from PIL import Image

        with Image.open(io.BytesIO(data)) as im:
            im = im.convert("L").resize((9, 8), Image.Resampling.LANCZOS)
            px = im.tobytes()  # "L" is one byte a pixel, row by row; getdata goes in Pillow 14
    except (OSError, ValueError):  # not an image, a truncated one or an oversized PNG text chunk: no hash
        return None
    except Exception as exc:  # noqa: BLE001 — still no hash, but a broken hasher must be heard
        if type(exc).__name__ != "DecompressionBombError":  # by name: not an OSError, and only nameable once the try's import has run
            logger.warning("image_hash_error", error=type(exc).__name__, detail=str(exc)[:120])
        return None
    bits = 0
    for row in range(8):
        for col in range(8):
            left, right = px[row * 9 + col], px[row * 9 + col + 1]
            bits = (bits << 1) | (1 if left > right else 0)
    return f"{bits:016x}"


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


async def fetch_dhash(url: str, http: httpx.AsyncClient | None = None) -> str | None:
    """Fetch the image (bounded) and hash it. None on any failure — a photo
    without a hash is simply shown as before."""
    own = http is None
    # Redirects are followed by hand so every hop passes the same address check.
    http = http or httpx.AsyncClient(timeout=httpx.Timeout(8.0, connect=4.0), follow_redirects=False, transport=public_transport())
    try:
        for _ in range(MAX_HOPS + 1):
            if not await asyncio.to_thread(public_http_url, url):  # getaddrinfo blocks
                logger.info("image_hash_refused", url=url[:120])
                return None
            async with http.stream("GET", url, headers={"User-Agent": UA}, follow_redirects=False) as r:
                if r.status_code in (301, 302, 303, 307, 308) and r.headers.get("location"):
                    url = str(r.url.join(r.headers["location"]))
                    continue
                if r.status_code != 200:
                    return None
                buf = bytearray()
                async for chunk in r.aiter_bytes(64 * 1024):
                    buf.extend(chunk)
                    if len(buf) > MAX_BYTES:
                        return None
            return dhash_bytes(bytes(buf))
        return None
    except Exception as exc:  # noqa: BLE001
        logger.debug("image_hash_failed", url=url[:120], error=str(exc)[:80])
        return None
    finally:
        if own:
            await http.aclose()
