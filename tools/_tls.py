"""A tool's database URL carries TLS whenever it leaves the machine (T-026-b).

Production is reached from laptops over Railway's public TCP proxy, so a URL for
any non-local host gets ``sslmode=require``. asyncpg treats ``require`` as
mandatory: a server that declines TLS is a ConnectionError ("rejected SSL
upgrade"), never a plaintext fallback (only ``prefer`` falls back). A weaker mode a
caller passed is replaced; ``verify-ca`` / ``verify-full`` are kept. Local hosts,
unix sockets and Railway's private network (``*.railway.internal``) are returned
unchanged, so local development and the test suite behave as before.
"""

from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit

LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "::1"}
PRIVATE_NETWORK = ".railway.internal"
STRICT_MODES = {"require", "verify-ca", "verify-full"}


def _is_local(host: str) -> bool:
    return host in LOCAL_HOSTS or host.startswith("/") or host.endswith(PRIVATE_NETWORK)


def require_tls(url: str) -> str:
    """The URL, carrying sslmode=require when its host is not local."""
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query))
    if _is_local(unquote(parts.hostname or query.get("host", ""))):
        return url
    if query.get("sslmode") in STRICT_MODES:
        return url
    return urlunsplit(parts._replace(query=urlencode({**query, "sslmode": "require"})))


def engine_tls(url: str) -> tuple[str, dict]:
    """(postgresql+asyncpg URL, connect_args) for create_async_engine.

    SQLAlchemy's asyncpg dialect passes URL query keys to asyncpg.connect as
    keyword arguments, which has no ``sslmode`` keyword, so the mode moves to
    ``connect_args={"ssl": mode}``.
    """
    parts = urlsplit(require_tls(url))
    query = dict(parse_qsl(parts.query))
    mode = query.pop("sslmode", None)
    out = urlunsplit(parts._replace(scheme="postgresql+asyncpg", query=urlencode(query)))
    return out, ({"ssl": mode} if mode else {})
