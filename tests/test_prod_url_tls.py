"""A tool's connection to a non-local database carries TLS with no fallback (T-026-b).

Production is reached over a public TCP proxy, so every URL a tool builds for it
must say sslmode=require (asyncpg then refuses a server that declines TLS rather
than falling back to plaintext). Local databases and the private network are
left exactly as they were.
"""

import contextlib
import datetime
import ipaddress
import os
import re
import socket
import ssl
import struct
import threading

import asyncpg
import pytest

from tools._tls import engine_tls, require_tls

PROXY = "postgresql://u:p@example.proxy.rlwy.net:41234/railway"


@pytest.fixture(autouse=True)
def _no_root_cert_in_the_environment(monkeypatch):
    """PGSSLROOTCERT raises the floor to verify-full; a test that wants it sets it."""
    monkeypatch.delenv("PGSSLROOTCERT", raising=False)


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (PROXY, PROXY + "?sslmode=require"),
        (PROXY + "?sslmode=disable", PROXY + "?sslmode=require"),
        (PROXY + "?sslmode=prefer", PROXY + "?sslmode=require"),
        (PROXY + "?sslmode=allow", PROXY + "?sslmode=require"),
        (PROXY + "?sslmode=verify-full", PROXY + "?sslmode=verify-full"),
        (PROXY + "?sslmode=verify-ca", PROXY + "?sslmode=verify-ca"),
        (PROXY + "?application_name=x", PROXY + "?application_name=x&sslmode=require"),
    ],
)
def test_a_proxy_url_requires_tls(url, expected):
    assert require_tls(url) == expected


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://prism:pw@localhost:5432/prism_test",
        "postgresql://prism:pw@127.0.0.1:5432/prism",
        "postgresql://prism:pw@[::1]:5432/prism",
        "postgresql:///prism",
        "postgresql://prism@/prism?host=/var/run/postgresql",
        "postgresql://prism:pw@postgres.railway.internal:5432/railway",
        "postgresql://prism:pw@localhost:5432/prism?sslmode=disable",
        "postgresql+asyncpg://prism:pw@localhost:5432/prism",
        "postgresql://prism:pw@db:5432/prism",
        "postgresql://prism:pw@postgres:5432/prism",
    ],
)
def test_a_local_or_private_url_is_unchanged(url):
    assert require_tls(url) == url


def test_the_asyncpg_scheme_keeps_its_scheme():
    out = require_tls(PROXY.replace("postgresql://", "postgresql+asyncpg://"))
    assert out == PROXY.replace("postgresql://", "postgresql+asyncpg://") + "?sslmode=require"


@pytest.mark.parametrize(
    "url", [PROXY, PROXY + "?sslmode=disable", PROXY.replace("postgresql", "postgresql+asyncpg")]
)
def test_an_engine_on_the_proxy_gets_ssl_in_connect_args_not_the_url(url):
    out, connect_args = engine_tls(url)
    assert out == PROXY.replace("postgresql://", "postgresql+asyncpg://")
    assert connect_args == {"ssl": "require"}


def test_an_engine_keeps_a_stricter_mode():
    _, connect_args = engine_tls(PROXY + "?sslmode=verify-full")
    assert connect_args == {"ssl": "verify-full"}


def test_a_local_engine_gets_no_ssl():
    out, connect_args = engine_tls("postgresql://prism:pw@localhost:5432/prism")
    assert out == "postgresql+asyncpg://prism:pw@localhost:5432/prism"
    assert connect_args == {}


# --- every builder family -------------------------------------------------------


@pytest.mark.parametrize(
    "module",
    ["snapshot_l2", "scratch"],
)
def test_prod_url_builders_require_tls(monkeypatch, module):
    import importlib

    monkeypatch.setenv(
        "REPAIR_DATABASE_URL", PROXY.replace("postgresql://", "postgresql+asyncpg://")
    )
    assert importlib.import_module(f"tools.{module}")._prod_url() == PROXY + "?sslmode=require"


@pytest.mark.parametrize(
    "module",
    ["repair", "score_embeddings", "score_clustering", "export_fixtures"],
)
def test_repair_style_db_url_builders_require_tls(monkeypatch, module):
    import importlib

    monkeypatch.setenv("REPAIR_DATABASE_URL", PROXY)
    assert importlib.import_module(f"tools.{module}")._db_url() == PROXY + "?sslmode=require"


def test_link_entities_db_url_requires_tls(monkeypatch):
    from tools import link_entities

    monkeypatch.setenv("DATABASE_URL", PROXY)
    assert link_entities._db_url() == PROXY + "?sslmode=require"


def test_entity_variants_db_url_requires_tls():
    from tools import entity_variants

    assert entity_variants._db_url(PROXY) == PROXY + "?sslmode=require"


class _Stop(Exception):
    pass


@pytest.mark.parametrize(
    ("module", "flag"), [("correct_record", "--list"), ("gold_brief_cites", "--rounds")]
)
async def test_a_db_argument_requires_tls(monkeypatch, module, flag):
    import importlib

    seen = []

    async def connect(dsn, **_):
        seen.append(dsn)
        raise _Stop

    monkeypatch.setattr(asyncpg, "connect", connect)
    monkeypatch.setattr("sys.argv", [module, flag, "--db", PROXY + "?sslmode=disable"])
    with pytest.raises(_Stop):
        await importlib.import_module(f"tools.{module}").main()
    assert seen == [PROXY + "?sslmode=require"]


async def test_label_admin_engine_requires_tls(monkeypatch):
    from tools import label_admin

    seen = []

    def engine(url, **kw):
        seen.append((url, kw["connect_args"]))
        raise _Stop

    monkeypatch.setattr(label_admin, "create_async_engine", engine)
    monkeypatch.setattr("sys.argv", ["label_admin", "--db", PROXY])
    with pytest.raises(_Stop):
        await label_admin.main()
    assert seen == [
        (PROXY.replace("postgresql://", "postgresql+asyncpg://"), {"timeout": 60, "ssl": "require"})
    ]


def test_gold_renderings_engine_requires_tls(monkeypatch):
    from tools import gold_renderings

    seen = []
    monkeypatch.setenv("REPAIR_DATABASE_URL", PROXY)
    monkeypatch.setattr(
        gold_renderings, "create_async_engine", lambda url, **kw: seen.append((url, kw))
    )
    gold_renderings._engine(read_only=True)
    url, kw = seen[0]
    assert url == PROXY.replace("postgresql://", "postgresql+asyncpg://")
    assert kw["connect_args"]["ssl"] == "require"


# --- host lists and the libpq host fallback -------------------------------------


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://u:p@%2Ftmp,evil.example/db",
        "postgresql://u:p@localhost:5432,evil.example:5432/db",
        "postgresql://u:p@/db?host=/tmp,evil.example",
    ],
)
def test_a_host_list_is_local_only_when_every_host_is(url):
    assert require_tls(url).endswith("sslmode=require")


def test_an_empty_host_follows_pghost(monkeypatch):
    monkeypatch.setenv("PGHOST", "evil.example")
    assert require_tls("postgresql:///db") == "postgresql:///db?sslmode=require"
    monkeypatch.setenv("PGHOST", "/var/run/postgresql")
    assert require_tls("postgresql:///db") == "postgresql:///db"


def test_a_malformed_db_argument_does_not_echo_its_password(capsys):
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--db", type=require_tls)
    with pytest.raises(SystemExit):
        ap.parse_args(["--db", "postgresql://u:hunter2@[::1/db"])
    err = capsys.readouterr().err
    assert "invalid database URL" in err
    assert "hunter2" not in err


# --- tools on the app's own engine (common/db.py) ------------------------------


@pytest.fixture
def fresh_settings():
    from common.config import get_settings

    get_settings.cache_clear()
    yield get_settings
    get_settings.cache_clear()


def test_the_app_url_of_a_tool_gains_ssl_require(monkeypatch, fresh_settings):
    from sqlalchemy.ext.asyncio import create_async_engine

    from tools._tls import app_url_requires_tls

    monkeypatch.setenv(
        "DATABASE_URL", PROXY.replace("postgresql://", "postgresql+asyncpg://") + "?ssl=disable"
    )
    fresh_settings()  # cached before the rule runs, as a tool's earlier import would
    app_url_requires_tls()
    url = fresh_settings().database_url
    assert url == PROXY.replace("postgresql://", "postgresql+asyncpg://") + "?ssl=require"
    engine = create_async_engine(url)
    _, opts = engine.dialect.create_connect_args(engine.url)
    assert opts["ssl"] == "require"


def test_the_app_url_from_dotenv_is_covered(monkeypatch, tmp_path, fresh_settings):
    from tools._tls import app_url_requires_tls

    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.chdir(tmp_path)
    (tmp_path / ".env").write_text(f"DATABASE_URL={PROXY}\n")
    app_url_requires_tls()
    assert fresh_settings().database_url == PROXY + "?ssl=require"


@pytest.mark.parametrize(
    "url",
    [
        "postgresql+asyncpg://prism:pw@localhost:5432/prism_test",
        "postgresql+asyncpg://prism:pw@postgres.railway.internal:5432/railway",
        PROXY + "?ssl=verify-full",
    ],
)
def test_the_app_url_is_left_alone_when_local_private_or_strict(monkeypatch, fresh_settings, url):
    from tools._tls import app_url_requires_tls

    monkeypatch.setenv("DATABASE_URL", url)
    app_url_requires_tls()
    assert fresh_settings().database_url == url


def test_importing_tools_applies_the_rule_before_any_engine(monkeypatch):
    import subprocess
    import sys

    env = {
        **__import__("os").environ,
        "DATABASE_URL": PROXY.replace("postgresql://", "postgresql+asyncpg://"),
    }
    code = (
        "import tools; from common.config import get_settings; print(get_settings().database_url)"
    )
    out = subprocess.run(
        [sys.executable, "-c", code], env=env, capture_output=True, text=True, check=True
    ).stdout
    assert out.strip().endswith("?ssl=require")


# --- the two layers meet: DATABASE_URL already rewritten by `import tools` ------


def _asyncpg_params(dsn, **given):
    from asyncpg.connect_utils import _parse_connect_dsn_and_args

    none = dict.fromkeys(
        [
            "host",
            "port",
            "user",
            "password",
            "passfile",
            "database",
            "ssl",
            "service",
            "servicefile",
            "direct_tls",
            "server_settings",
            "target_session_attrs",
            "krbsrvname",
            "gsslib",
        ]
    )
    return _parse_connect_dsn_and_args(dsn=dsn, **{**none, **given})[1]


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (PROXY + "?ssl=require", PROXY + "?sslmode=require"),
        (PROXY + "?ssl=disable", PROXY + "?sslmode=require"),
        (PROXY + "?ssl=verify-full", PROXY + "?sslmode=verify-full"),
        (PROXY + "?ssl=require&sslmode=verify-ca", PROXY + "?sslmode=verify-ca"),
    ],
)
def test_the_other_dialects_key_is_dropped(url, expected):
    out = require_tls(url)
    assert out == expected
    if expected.endswith("=require"):  # verify-* would need a root.crt on this machine to parse
        params = _asyncpg_params(out)
        assert not params.server_settings
        assert params.ssl and params.sslmode == params.sslmode.require


def test_the_app_form_drops_sslmode():
    assert require_tls(PROXY + "?sslmode=verify-full", key="ssl") == PROXY + "?ssl=verify-full"
    assert require_tls(PROXY + "?sslmode=disable", key="ssl") == PROXY + "?ssl=require"


def test_an_engine_from_an_ssl_url_requires_tls():
    out, connect_args = engine_tls(PROXY + "?ssl=require")
    assert out == PROXY.replace("postgresql://", "postgresql+asyncpg://")
    assert connect_args == {"ssl": "require"}


def test_builders_after_import_tools_give_asyncpg_a_clean_dsn():
    import json
    import os
    import subprocess
    import sys

    env = {k: v for k, v in os.environ.items() if k != "REPAIR_DATABASE_URL"}
    env["DATABASE_URL"] = PROXY.replace("postgresql://", "postgresql+asyncpg://")
    code = (
        "import json, tools; from tools import snapshot_l2, link_entities;"
        "print(json.dumps([snapshot_l2._prod_url(), link_entities._db_url()]))"
    )
    out = subprocess.run(
        [sys.executable, "-c", code], env=env, capture_output=True, text=True, check=True
    ).stdout
    for dsn in json.loads(out):
        query = dsn.partition("?")[2].split("&")
        assert "sslmode=require" in query
        assert not any(kv.startswith("ssl=") for kv in query)
        assert not _asyncpg_params(dsn).server_settings


# The tools that landed on dev while this waited for TLS to be switched on.
@pytest.mark.parametrize(
    ("module", "builder", "env"),
    [
        ("collation_repair", "_url", "REPAIR_DATABASE_URL"),
        ("replay_attach", "_prod_ro_url", "PROD_RO_DATABASE_URL"),
        ("bench_embeddings", "_prod_ro_url", "PROD_RO_DATABASE_URL"),
    ],
)
@pytest.mark.parametrize("suffix", ["", "?sslmode=disable", "?ssl=require"])
def test_read_only_url_builders_require_tls(monkeypatch, module, builder, env, suffix):
    import importlib

    monkeypatch.setenv(env, PROXY.replace("postgresql://", "postgresql+asyncpg://") + suffix)
    assert (
        getattr(importlib.import_module(f"tools.{module}"), builder)() == PROXY + "?sslmode=require"
    )


@pytest.mark.parametrize("suffix", ["", "?sslmode=require", "?sslmode=disable", "?ssl=require"])
def test_search_bench_engine_requires_tls(monkeypatch, suffix):
    import tools.search_bench as bench

    seen = {}
    monkeypatch.setattr(bench, "create_async_engine", lambda url, **kw: seen.update(url=url, **kw))
    bench._engine(PROXY + suffix)
    assert "ssl" not in seen["url"]  # asyncpg.connect has no sslmode keyword
    assert seen["connect_args"]["ssl"] == "require"
    assert seen["connect_args"]["server_settings"]["default_transaction_read_only"] == "on"


def test_the_archived_label_scorer_sets_a_tls_app_url():
    import inspect

    import tools.archive.score_label_batch as scorer

    # It sets DATABASE_URL inside main(), after `import tools` has already run its rule.
    assert "app_tls(_prod_url())" in inspect.getsource(scorer.main)


# --- verify-full against our own CA (T-026-c) ------------------------------------

DAY = 86400


def _cert(subject, issuer_key, key, issuer=None, days=90, ca=False):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes
    from cryptography.x509.oid import NameOID

    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, subject)])
    now = datetime.datetime.now(datetime.UTC)
    builder = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(issuer or name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=days))
        .add_extension(x509.BasicConstraints(ca=ca, path_length=None), critical=True)
    )
    if not ca:
        san = x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address("127.0.0.1"))])
        builder = builder.add_extension(san, critical=False)
    return builder.sign(issuer_key, hashes.SHA256())


@pytest.fixture
def pki(tmp_path):
    """A throwaway CA, a server certificate it signed for 127.0.0.1, and an unrelated CA."""
    pytest.importorskip("cryptography")
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    def pem(path, obj):
        path.write_bytes(obj.public_bytes(serialization.Encoding.PEM))
        return str(path)

    ca_key, server_key, other_key = (ec.generate_private_key(ec.SECP256R1()) for _ in range(3))
    ca = _cert("test ca", ca_key, ca_key, ca=True)
    key_path = tmp_path / "server.key"
    key_path.write_bytes(
        server_key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    return {
        "ca": pem(tmp_path / "ca.crt", ca),
        "other_ca": pem(tmp_path / "other.crt", _cert("other ca", other_key, other_key, ca=True)),
        "cert": pem(
            tmp_path / "server.crt", _cert("server", ca_key, server_key, issuer=ca.subject)
        ),
        "key": str(key_path),
    }


@pytest.mark.parametrize(
    ("mode", "hostname"), [("verify-full", True), ("verify-ca", False), ("require", False)]
)
def test_an_engine_with_a_root_cert_verifies_it(pki, mode, hostname):
    out, connect_args = engine_tls(f"{PROXY}?sslmode={mode}&sslrootcert={pki['ca']}")
    assert out == PROXY.replace(
        "postgresql://", "postgresql+asyncpg://"
    )  # asyncpg.connect has no sslrootcert
    ctx = connect_args["ssl"]
    assert isinstance(ctx, ssl.SSLContext)
    assert ctx.verify_mode == ssl.CERT_REQUIRED and ctx.get_ca_certs()
    assert (
        ctx.check_hostname is hostname
    )  # a root cert under require/verify-ca means verify-ca (libpq, asyncpg)
    assert not ctx.verify_flags & ssl.VERIFY_X509_STRICT  # as asyncpg builds it


def test_an_asyncpg_dsn_keeps_its_root_cert(pki):
    dsn = f"{PROXY}?sslmode=verify-full&sslrootcert={pki['ca']}"
    assert require_tls(dsn) == dsn
    ctx = _asyncpg_params(dsn).ssl
    assert ctx.check_hostname and ctx.get_ca_certs()


def test_the_app_url_moves_its_root_cert_to_pgsslrootcert(monkeypatch, fresh_settings, pki):
    import inspect

    from sqlalchemy.ext.asyncio import create_async_engine

    from tools._tls import app_url_requires_tls

    app = PROXY.replace("postgresql://", "postgresql+asyncpg://")
    monkeypatch.setenv("DATABASE_URL", f"{app}?ssl=verify-full&sslrootcert={pki['ca']}")
    monkeypatch.setenv("PGSSLROOTCERT", "unset-by-the-test")  # restored afterwards
    app_url_requires_tls()
    url = fresh_settings().database_url
    assert url == app + "?ssl=verify-full"
    assert os.environ["PGSSLROOTCERT"] == pki["ca"]
    engine = create_async_engine(url)
    _, opts = engine.dialect.create_connect_args(engine.url)
    assert set(opts) <= set(inspect.signature(asyncpg.connect).parameters)
    ctx = _asyncpg_params(None, **opts).ssl
    assert ctx.check_hostname and ctx.get_ca_certs()


def test_the_check_states_the_days_left():
    from tools._tls import WARN_DAYS, _verdict

    now = ssl.cert_time_to_seconds("Jan  1 00:00:00 2027 GMT")
    ok, line = _verdict("Mar  2 00:00:00 2027 GMT", "/x/prod-db-ca.crt", now)
    assert ok
    assert (
        line
        == "server certificate verified against prod-db-ca.crt, valid until 2027-03-02 (60 days)"
    )
    ok, _ = _verdict("Jan  1 00:00:00 2027 GMT", "ca.crt", now - WARN_DAYS * DAY)
    assert ok
    ok, line = _verdict("Jan  1 00:00:00 2027 GMT", "ca.crt", now - (WARN_DAYS - 1) * DAY)
    assert not ok and "(29 days)" in line


@contextlib.contextmanager
def _fake_postgres(pki, answer=b"S"):
    """A server that answers the SSLRequest, then serves TLS; records what the client sent."""
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(pki["cert"], pki["key"])
    listener = socket.create_server(("127.0.0.1", 0))
    seen = []

    def serve():
        conn, _ = listener.accept()
        with conn:
            seen.append(conn.recv(8))
            conn.sendall(answer)
            try:
                tls = ctx.wrap_socket(conn, server_side=True)
            except OSError:  # the client refused the certificate (ssl.SSLError is an OSError)
                return
            with tls:
                try:
                    seen.append(tls.recv(1024))
                except OSError as e:  # the client hung up without close_notify: it sent nothing
                    seen.append(type(e).__name__)

    thread = threading.Thread(target=serve, daemon=True)
    thread.start()
    yield listener.getsockname()[1], seen
    thread.join(5)
    listener.close()


def test_the_check_verifies_the_server_without_logging_in(pki, capsys):
    from tools._tls import main

    with _fake_postgres(pki) as (port, seen):
        main(
            [
                f"postgresql://u:hunter2@127.0.0.1:{port}/db?sslmode=verify-full&sslrootcert={pki['ca']}"
            ]
        )
    assert seen[0] == struct.pack("!ii", 8, 80877103)
    assert seen[1] in (
        b"",
        "SSLEOFError",
        "ConnectionResetError",
    )  # nothing after TLS: no startup, no password
    out = capsys.readouterr().out.strip()
    assert re.fullmatch(
        r"server certificate verified against ca\.crt, valid until \d{4}-\d\d-\d\d \(8[89] days\)",
        out,
    )


@pytest.mark.parametrize(
    ("answer", "ca", "host", "reason"),
    [
        (b"S", "other_ca", "127.0.0.1", "certificate verify failed"),
        (
            b"S",
            "ca",
            "localhost",
            "certificate verify failed",
        ),  # the certificate names 127.0.0.1 only
        (b"N", "ca", "127.0.0.1", "the server declined TLS"),
    ],
)
def test_the_check_fails_on_a_wrong_ca_or_host_or_no_tls(
    pki, monkeypatch, answer, ca, host, reason
):
    from tools._tls import main

    monkeypatch.setenv("PGSSLROOTCERT", pki[ca])  # the fallback when the URL names no root cert
    with _fake_postgres(pki, answer) as (port, _), pytest.raises(SystemExit) as exit_:
        main([f"postgresql://u:hunter2@{host}:{port}/db?sslmode=verify-full"])
    assert isinstance(exit_.value.code, str)  # printed, exit status 1
    assert reason in exit_.value.code
    assert "hunter2" not in exit_.value.code and "\n" not in exit_.value.code


def test_the_check_needs_a_root_cert(monkeypatch):
    from tools._tls import main

    monkeypatch.delenv("PGSSLROOTCERT", raising=False)
    with pytest.raises(SystemExit, match="no sslrootcert"):
        main([PROXY])


# --- our CA in the environment raises every admin URL to verify-full -----------


@pytest.mark.parametrize("key", ["sslmode", "ssl"])
@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("", "verify-full"),
        ("?{key}=disable", "verify-full"),
        ("?{key}=allow", "verify-full"),
        ("?{key}=prefer", "verify-full"),
        ("?{key}=require", "verify-full"),
        ("?{key}=verify-ca", "verify-ca"),
        ("?{key}=verify-full", "verify-full"),
    ],
)
def test_a_root_cert_in_the_environment_raises_the_floor(monkeypatch, key, given, expected):
    monkeypatch.setenv("PGSSLROOTCERT", "/x/prod-db-ca.crt")
    assert require_tls(PROXY + given.format(key=key), key=key) == f"{PROXY}?{key}={expected}"
    local = "postgresql://prism:pw@localhost:5432/prism"
    assert require_tls(local, key=key) == local


def test_an_empty_root_cert_variable_keeps_the_require_floor(monkeypatch):
    monkeypatch.setenv("PGSSLROOTCERT", "")
    assert require_tls(PROXY) == PROXY + "?sslmode=require"


def test_the_app_url_and_engines_get_verify_full_from_the_environment(monkeypatch, fresh_settings):
    from tools._tls import app_url_requires_tls

    monkeypatch.setenv("PGSSLROOTCERT", "/x/prod-db-ca.crt")
    monkeypatch.setenv("DATABASE_URL", PROXY + "?ssl=require")
    app_url_requires_tls()
    assert fresh_settings().database_url == PROXY + "?ssl=verify-full"
    assert engine_tls(PROXY + "?sslmode=disable")[1] == {
        "ssl": "verify-full"
    }  # asyncpg reads the env


def test_an_engine_upgrades_prefer_before_using_the_root_cert(pki):
    _, connect_args = engine_tls(f"{PROXY}?sslmode=prefer&sslrootcert={pki['ca']}")
    ctx = connect_args["ssl"]
    assert isinstance(ctx, ssl.SSLContext) and ctx.verify_mode == ssl.CERT_REQUIRED


@pytest.mark.parametrize(
    ("argv", "reason"),
    [
        ([], "usage: python -m tools._tls <database URL>"),
        (["postgresql:///db?sslrootcert=/x/ca.crt"], "the database URL has no host"),
        (
            ["postgresql://u:hun/ter2@example.proxy.rlwy.net:41234/db?sslrootcert=/x/ca.crt"],
            "invalid database URL",
        ),
        (
            ["postgresql://u:hun#ter2@example.proxy.rlwy.net:41234/db?sslrootcert=/x/ca.crt"],
            "invalid database URL",
        ),
    ],
)
def test_the_check_refuses_a_bad_argument_without_echoing_it(argv, reason):
    from tools._tls import main

    with pytest.raises(SystemExit) as exit_:
        main(argv)
    assert exit_.value.code == reason
