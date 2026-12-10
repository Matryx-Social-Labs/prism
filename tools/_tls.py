"""A tool's database URL carries TLS whenever it leaves the machine (T-026-b).

Production is reached from laptops over Railway's public TCP proxy, so a URL for
any non-local host gets ``sslmode=require``. asyncpg treats ``require`` as
mandatory: a server that declines TLS is a ConnectionError ("rejected SSL
upgrade"), never a plaintext fallback (only ``prefer`` falls back). A weaker mode a
caller passed is replaced; ``verify-ca`` / ``verify-full`` are kept. Local hosts,
unix sockets and Railway's private network (``*.railway.internal``) are returned
unchanged, so local development and the test suite behave as before. A host list
(``a,b`` in the address or ``?host=``) is local only when every host in it is; an
empty host is whatever libpq's ``PGHOST`` says.
"""

import argparse
import os
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "db", "postgres"}  # the last two: docker compose
PRIVATE_NETWORK = ".railway.internal"
STRICT_MODES = {"require", "verify-ca", "verify-full"}


def _with_query(url: str, query: dict) -> str:
    # Not urlunsplit: it drops the "//" of an empty host (postgresql:///db).
    head = url.partition("?")[0]
    return f"{head}?{urlencode(query)}" if query else head


def _is_local(host: str) -> bool:
    return host in LOCAL_HOSTS or host.startswith("/") or host.endswith(PRIVATE_NETWORK)


def _host(part: str) -> str:
    """One ``host[:port]`` of an address, without its port."""
    part = unquote(part)
    if part.startswith("["):
        return part[1 : part.index("]")].lower()
    return part.partition(":")[0].lower()


def _all_local(parts, query: dict) -> bool:
    hosts = [_host(h) for h in parts.netloc.rpartition("@")[2].split(",")]
    hosts += [unquote(h) for h in query.get("host", "").split(",")]
    hosts = [h for h in hosts if h] or [h for h in os.environ.get("PGHOST", "").split(",") if h]
    return all(_is_local(h) for h in hosts)


def require_tls(url: str, key: str = "sslmode") -> str:
    """The URL, carrying ``<key>=require`` when any of its hosts is not local.

    ``key`` is ``sslmode`` for asyncpg DSNs and ``ssl`` for SQLAlchemy URLs. The
    other dialect's key is dropped (its strict mode carried across): asyncpg reads
    an unknown ``ssl`` in a DSN as a server setting and the login fails.
    Usable as an argparse ``type=``: a malformed URL is reported without echoing
    it (it holds a password).
    """
    try:
        parts = urlsplit(url)
        query = dict(parse_qsl(parts.query))
        if _all_local(parts, query):
            return url
    except ValueError:
        raise argparse.ArgumentTypeError("invalid database URL") from None
    other = query.pop("ssl" if key == "sslmode" else "sslmode", None)
    if query.get(key) in STRICT_MODES:
        return url if other is None else _with_query(url, query)
    return _with_query(url, {**query, key: other if other in STRICT_MODES else "require"})


def engine_tls(url: str) -> tuple[str, dict]:
    """(postgresql+asyncpg URL, connect_args) for create_async_engine.

    SQLAlchemy's asyncpg dialect passes URL query keys to asyncpg.connect as
    keyword arguments, which has no ``sslmode`` keyword, so the mode moves to
    ``connect_args={"ssl": mode}``.
    """
    url = require_tls(url)
    query = dict(parse_qsl(urlsplit(url).query))
    mode = query.pop("sslmode", None)
    out = _with_query("postgresql+asyncpg://" + url.partition("://")[2], query)
    return out, ({"ssl": mode} if mode else {})


def app_url_requires_tls() -> None:
    """Make the app's DATABASE_URL carry ``ssl=require`` when it is not local.

    Tools on the app's own engine (common/db.py) read the URL from settings
    (environment or ``.env``); ``ssl`` is the query key SQLAlchemy's asyncpg
    dialect hands to asyncpg.connect. Nothing is written for a local or private
    URL, so ``import tools`` changes nothing there.
    """
    from common.config import Settings, get_settings

    url = Settings().database_url
    tls = require_tls(url, key="ssl")
    if tls != url:
        os.environ["DATABASE_URL"] = tls
        get_settings.cache_clear()
