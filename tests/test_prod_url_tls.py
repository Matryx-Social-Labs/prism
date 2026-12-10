"""A tool's connection to a non-local database carries TLS with no fallback (T-026-b).

Production is reached over a public TCP proxy, so every URL a tool builds for it
must say sslmode=require (asyncpg then refuses a server that declines TLS rather
than falling back to plaintext). Local databases and the private network are
left exactly as they were.
"""

import asyncpg
import pytest

from tools._tls import engine_tls, require_tls

PROXY = "postgresql://u:p@example.proxy.rlwy.net:41234/railway"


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
    ],
)
def test_a_local_or_private_url_is_unchanged(url):
    assert require_tls(url) == url


def test_the_asyncpg_scheme_keeps_its_scheme():
    out = require_tls(PROXY.replace("postgresql://", "postgresql+asyncpg://"))
    assert out == PROXY.replace("postgresql://", "postgresql+asyncpg://") + "?sslmode=require"


@pytest.mark.parametrize("url", [PROXY, PROXY + "?sslmode=disable", PROXY.replace("postgresql", "postgresql+asyncpg")])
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

    monkeypatch.setenv("REPAIR_DATABASE_URL", PROXY.replace("postgresql://", "postgresql+asyncpg://"))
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


@pytest.mark.parametrize(("module", "flag"), [("correct_record", "--list"), ("gold_brief_cites", "--rounds")])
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
    assert seen == [(PROXY.replace("postgresql://", "postgresql+asyncpg://"), {"timeout": 60, "ssl": "require"})]


def test_gold_renderings_engine_requires_tls(monkeypatch):
    from tools import gold_renderings

    seen = []
    monkeypatch.setenv("REPAIR_DATABASE_URL", PROXY)
    monkeypatch.setattr(gold_renderings, "create_async_engine", lambda url, **kw: seen.append((url, kw)))
    gold_renderings._engine(read_only=True)
    url, kw = seen[0]
    assert url == PROXY.replace("postgresql://", "postgresql+asyncpg://")
    assert kw["connect_args"]["ssl"] == "require"
