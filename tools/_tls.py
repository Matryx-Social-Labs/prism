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

Production also proves who it is (T-026-c): a URL with ``sslmode=verify-full&
sslrootcert=<CA file>`` verifies the server certificate and host name against our
own CA, and with ``PGSSLROOTCERT`` set (non-empty) every non-local URL is raised to
``verify-full`` instead of ``require``. ``python -m tools._tls <url>`` checks that without logging in and exits 1
when verification fails or the certificate ends within ``WARN_DAYS``.
"""

import argparse
import os
import socket
import ssl
import struct
import sys
import time
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "db", "postgres"}  # the last two: docker compose
PRIVATE_NETWORK = ".railway.internal"
STRICT_MODES = {"require", "verify-ca", "verify-full"}
VERIFY_MODES = {"verify-ca", "verify-full"}
WARN_DAYS = 30  # the check fails this long before the server certificate ends
CHECK_TIMEOUT = 10
SSL_REQUEST = struct.pack("!ii", 8, 80877103)  # Postgres: "may we speak TLS?", before any login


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
    # With our CA in the environment nothing short of a verified certificate will do.
    kept, floor = (
        (VERIFY_MODES, "verify-full")
        if os.environ.get("PGSSLROOTCERT")
        else (STRICT_MODES, "require")
    )
    other = query.pop("ssl" if key == "sslmode" else "sslmode", None)
    if query.get(key) in kept:
        return url if other is None else _with_query(url, query)
    return _with_query(url, {**query, key: other if other in kept else floor})


def engine_tls(url: str) -> tuple[str, dict]:
    """(postgresql+asyncpg URL, connect_args) for create_async_engine.

    SQLAlchemy's asyncpg dialect passes URL query keys to asyncpg.connect as
    keyword arguments, which has no ``sslmode`` or ``sslrootcert`` keyword, so the
    mode moves to ``connect_args={"ssl": mode}``, and with a root cert to an
    SSLContext verifying it (the host name too only under verify-full).
    """
    url = require_tls(url)
    query = dict(parse_qsl(urlsplit(url).query))
    mode = query.pop("sslmode", None)
    root = query.pop("sslrootcert", None)
    if root and mode in STRICT_MODES:
        mode = _verifying_context(root, check_hostname=mode == "verify-full")
    out = _with_query("postgresql+asyncpg://" + url.partition("://")[2], query)
    return out, ({"ssl": mode} if mode else {})


def _verifying_context(cafile: str, check_hostname: bool) -> ssl.SSLContext:
    # As asyncpg builds it; not create_default_context, which adds VERIFY_X509_STRICT on 3.13.
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = check_hostname
    ctx.load_verify_locations(cafile=cafile)
    return ctx


def app_tls(url: str) -> str:
    """``url`` for the app engine: ``ssl=require`` when not local, ``sslrootcert`` moved to PGSSLROOTCERT.

    The app engine hands every query key to asyncpg.connect, which has no
    ``sslrootcert`` keyword; for a string ssl mode asyncpg reads PGSSLROOTCERT.
    """
    url = require_tls(url, key="ssl")
    query = dict(parse_qsl(urlsplit(url).query))
    root = query.pop("sslrootcert", None)
    if root is None:
        return url
    os.environ["PGSSLROOTCERT"] = root  # process-wide on purpose: the URL's explicit root wins
    return _with_query(url, query)


def app_url_requires_tls() -> None:
    """Make the app's DATABASE_URL carry ``ssl=require`` when it is not local.

    Tools on the app's own engine (common/db.py) read the URL from settings
    (environment or ``.env``); ``ssl`` is the query key SQLAlchemy's asyncpg
    dialect hands to asyncpg.connect. Nothing is written for a local or private
    URL, so ``import tools`` changes nothing there.
    """
    from common.config import Settings, get_settings

    url = Settings().database_url
    tls = app_tls(url)
    if tls != url:
        os.environ["DATABASE_URL"] = tls
        get_settings.cache_clear()


def _verdict(not_after: str, cafile: str, now: float) -> tuple[bool, str]:
    """(enough days left, the line to print) for a certificate's ``notAfter``."""
    end = ssl.cert_time_to_seconds(not_after)
    days = int((end - now) // 86400)
    until = time.strftime("%Y-%m-%d", time.gmtime(end))
    line = f"server certificate verified against {os.path.basename(cafile)}, valid until {until} ({days} days)"
    return (
        days >= WARN_DAYS,
        line if days >= WARN_DAYS else f"{line}: fewer than {WARN_DAYS} days left, renew it",
    )


def main(argv: list[str] | None = None) -> None:
    """Check the server's certificate over the SSLRequest handshake; never logs in. Never echoes the URL."""
    args = argv if argv is not None else sys.argv[1:]
    if not args:
        sys.exit("usage: python -m tools._tls <database URL>")
    try:
        parts = urlsplit(args[0])
        host, port = parts.hostname, parts.port or 5432
    except ValueError:  # e.g. an unencoded / ? # in the password: its message would quote it
        sys.exit("invalid database URL")
    if not host:
        sys.exit("the database URL has no host")
    cafile = dict(parse_qsl(parts.query)).get("sslrootcert") or os.environ.get("PGSSLROOTCERT")
    if not cafile:
        sys.exit("no sslrootcert in the URL and PGSSLROOTCERT is unset")
    try:
        with socket.create_connection((host, port), timeout=CHECK_TIMEOUT) as sock:
            sock.sendall(SSL_REQUEST)
            if sock.recv(1) != b"S":
                sys.exit("the server declined TLS")
            ctx = _verifying_context(cafile, check_hostname=True)
            with ctx.wrap_socket(sock, server_hostname=host) as tls:
                not_after = tls.getpeercert()["notAfter"]
    except OSError as e:  # ssl.SSLError is an OSError
        sys.exit(f"TLS check failed: {type(e).__name__}: {e}")
    ok, line = _verdict(not_after, cafile, time.time())
    if not ok:
        sys.exit(line)
    print(line)


if __name__ == "__main__":
    main()
