"""evals/snapshot: the guard on what it connects to, and the file it writes.

The DB test plants its rows in one transaction on the workspace's _test database,
reads them on that same connection, and rolls back, so nothing is left behind.
"""

import json
import re
import uuid
from urllib.parse import urlparse

import asyncpg
import pytest

from common.config import get_settings
from evals import snapshot
from tools import gold_clips, gold_labels, gold_pairs, gold_same_happening

TEXT_KEYS = {"title", "headline", "text", "show", "url", "summary", "note"}
PLANTED_TEXT = (
    "a headline",
    "body text",
    "a record title",
    "a show",
    "an episode",
    "words",
    "x.example",
)
DSN = "postgresql://postgres:hunter2@db.prod.invalid:5432/railway"


# ── pure rules ──────────────────────────────────────────────────────────────


def test_refusal_allows_only_prism_ro_or_a_test_database():
    assert snapshot._refusal("prism_ro", "railway") is None
    assert snapshot._refusal("postgres", "prism_san_francisco_test") is None
    assert "postgres" in snapshot._refusal("postgres", "railway")
    assert snapshot._refusal("prism_ro_admin", "railway_test_copy") is not None


def test_main_reads_only_prod_ro_url(monkeypatch):
    monkeypatch.delenv(snapshot.ENV, raising=False)
    monkeypatch.setenv("DATABASE_URL", "postgresql://admin:hunter2@elsewhere.invalid/railway")

    async def connect(*_, **__):
        raise AssertionError("connected without PROD_RO_DATABASE_URL")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    with pytest.raises(SystemExit, match=snapshot.ENV) as exc:
        snapshot.main()
    assert "prod-ro.env" in str(exc.value)
    assert "hunter2" not in str(exc.value)


class _Conn:
    """A connection that says it is the superuser on production's database."""

    def __init__(self) -> None:
        self.closed = False

    async def fetchrow(self, _sql: str):
        return ("postgres", "railway")

    async def close(self) -> None:
        self.closed = True


async def test_run_refuses_a_superuser_before_collecting_and_closes(monkeypatch):
    monkeypatch.setenv(snapshot.ENV, DSN)
    conn, seen = _Conn(), {}

    async def connect(*_, **kw):
        seen.update(kw)
        return conn

    async def collect(_conn):
        raise AssertionError("collected through a refused role")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    monkeypatch.setattr(snapshot, "collect", collect)
    with pytest.raises(SystemExit, match="refusing role 'postgres'") as exc:
        await snapshot._run()
    assert conn.closed
    assert "hunter2" not in str(exc.value) and "db.prod.invalid" not in str(exc.value)
    assert seen["server_settings"] == {"default_transaction_read_only": "on"}


async def test_a_connect_failure_never_prints_the_url(monkeypatch):
    monkeypatch.setenv(snapshot.ENV, DSN)

    async def connect(*_, **__):
        raise RuntimeError(f"could not reach {DSN}")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    with pytest.raises(SystemExit) as exc:
        await snapshot._run()
    msg = str(exc.value)
    assert "RuntimeError" in msg
    assert "hunter2" not in msg and "db.prod.invalid" not in msg
    assert exc.value.__cause__ is None and exc.value.__suppress_context__


def test_a_merged_into_cycle_stops_at_the_hop_cap():
    root = snapshot._rooter({"a": "b", "b": "a"})
    with pytest.raises(SystemExit, match=f"within {snapshot.MAX_HOPS} hops"):
        root("a")
    assert snapshot._rooter({"a": "b", "b": None})("a") == "b"


def _meta(**alive) -> list[dict]:
    return [{"kind": "meta", "taken": "2026-12-14", "alive": alive}]


def test_a_snapshot_that_found_under_half_a_set_writes_nothing(tmp_path):
    out = tmp_path / "prod_snapshot.jsonl"
    out.write_text("the checked-in file\n")
    rows = _meta(gold_pairs={"asked": 10, "found": 5}, silver={"asked": 10, "found": 4})
    with pytest.raises(SystemExit, match="silver 4 of 10") as exc:
        snapshot.write(rows, out)
    assert "gold_pairs" not in str(exc.value)  # exactly half is found enough
    assert out.read_text() == "the checked-in file\n"
    assert not list(tmp_path.glob("*.tmp"))
    snapshot.write(_meta(silver={"asked": 10, "found": 5}), out)
    assert json.loads(out.read_text())["alive"]["silver"]["found"] == 5


# ── against the test database ───────────────────────────────────────────────


def _dsn() -> str:
    return re.sub(r"^postgresql\+asyncpg://", "postgresql://", get_settings().database_url)


async def _connect():
    """The one way this test reaches a database: a _test one, or not at all."""
    assert urlparse(_dsn()).path.endswith("_test"), "refusing: not a _test database"
    try:
        c = await asyncpg.connect(_dsn(), timeout=10)
    except (OSError, asyncpg.PostgresError, ValueError):
        pytest.skip("no database")
    db = await c.fetchval("SELECT current_database()")
    if not db.endswith("_test"):
        await c.close()
        pytest.fail(f"refusing to run against {db!r}: not a _test database")
    return c


async def _article(c, event: uuid.UUID | None, match: str = "entity_overlap") -> str:
    src, raw, art = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await c.execute(
        "INSERT INTO sources (id, slug, name, source_type) VALUES ($1, $2, $2, 'rss')",
        src,
        f"snap-{src.hex[:10]}",
    )
    await c.execute(
        "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance) "
        "VALUES ($1, $2, $3, 'a headline', '{}'::jsonb, 'relevant')",
        raw,
        src,
        raw.hex,
    )
    await c.execute(
        "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
        "VALUES ($1, $2, 'body text', 'rss', 2)",
        art,
        raw,
    )
    if event:
        await c.execute(
            "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
            "VALUES ($1, $2, $3, $4, false)",
            uuid.uuid4(),
            event,
            art,
            match,
        )
    return str(art)


async def _window(c) -> str:
    ep, win, slug = uuid.uuid4(), uuid.uuid4(), f"snap-{uuid.uuid4().hex[:10]}"
    await c.execute(
        "INSERT INTO podcast_shows (slug, name, publisher, feed_url) VALUES ($1, 'a show', 'p', 'https://x.example')",
        slug,
    )
    await c.execute(
        "INSERT INTO podcast_episodes (id, show_slug, guid, title, audio_url, published_at) "
        "VALUES ($1, $2, $3, 'an episode', 'https://x.example/a', now())",
        ep,
        slug,
        ep.hex,
    )
    await c.execute(
        "INSERT INTO podcast_windows (id, episode_id, seq, start_s, end_s, text) "
        "VALUES ($1, $2, 0, 0, 30, 'spoken words')",
        win,
        ep,
    )
    return str(win)


async def _plant(c, tmp_path, monkeypatch) -> dict:
    """root R absorbs M (M's member still points at M); X is apart; a4 holds no membership.
    a3 founds X and a5 founds R; a1 founded a record since folded into R (apply() left its
    membership on R, 'merged'); a2 is a plain member of M, so its verdicts are no record's."""
    r, m, x = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    for e in (r, m, x):
        await c.execute("INSERT INTO events (id, title) VALUES ($1, 'a record title')", e)
    await c.execute("UPDATE events SET merged_into = $1 WHERE id = $2", r, m)
    a1, a2, a3, a4 = (
        await _article(c, r, "merged"),
        await _article(c, m),
        await _article(c, x, "new_event"),
        await _article(c, None),
    )
    a5 = await _article(c, r, "new_event")
    # X's founder judged M (now R) 0.7 and R 0.99; a1 judged X 0.6 and R 0.9 (the answer that
    # folded its record into R); a2 founds nothing; R's founder a5 judged X 0.95.
    await c.execute(
        "INSERT INTO event_match_verdicts (article_id, event_id, noul, model, mode) VALUES "
        "($1, $2, 0.7, 'jev', 'pair'), ($1, $3, 0.99, 'jev', 'attach'), "
        "($4, $5, 0.6, 'jev', 'pair'), ($6, $5, 0.1, 'jev', 'attach'), ($4, $3, 0.9, 'jev', 'pair'), "
        "($7, $5, 0.95, 'jev', 'pair')",
        uuid.UUID(a3),
        m,
        r,
        uuid.UUID(a1),
        x,
        uuid.UUID(a2),
        uuid.UUID(a5),
    )
    win = await _window(c)
    await c.execute(
        "INSERT INTO clip_verdicts (event_id, window_id, verdict, model) VALUES ($1, $2, 'event', 'jev')",
        r,
        uuid.UUID(win),
    )
    clips = tmp_path / "gold_clips.jsonl"
    clips.write_text(
        json.dumps(
            {
                "event_id": str(m),
                "window_id": win,
                "score": 0.9,
                "label": "y",
                "title": "an episode",
                "show": "a show",
                "note": "words",
            }
        )
        + "\n"
    )
    monkeypatch.setattr(
        gold_pairs, "GOLD_PAIRS", {(a1, a2): True, (a1, a3): False, (a1, a4): True, (a5, a3): True}
    )
    monkeypatch.setattr(gold_same_happening, "BATCH_3_CROSSLINGUAL", {(a2, a3): True})
    monkeypatch.setattr(gold_same_happening, "SILVER_SAME_LANGUAGE", {(a3, a2): False})
    monkeypatch.setattr(gold_labels, "GOLD", {a1: "g1", a2: "g1", a3: "g2", a4: "g2"})
    monkeypatch.setattr(gold_clips, "GOLD", clips)
    return {"r": str(r), "m": str(m), "x": str(x), "a": (a1, a2, a3, a4, a5), "win": win}


async def test_snapshot_follows_merged_into_and_writes_no_text(tmp_path, monkeypatch):
    c = await _connect()
    tr = c.transaction()
    await tr.start()
    try:
        p = await _plant(c, tmp_path, monkeypatch)
        out = tmp_path / "prod_snapshot.jsonl"
        snapshot.write(await snapshot.collect(c), out)
    finally:
        await tr.rollback()
        await c.close()

    rows = [json.loads(line) for line in out.read_text().splitlines()]
    a1, a2, a3, a4, a5 = p["a"]
    pairs = {
        (r["set"], r["a"], r["b"]): (r["label"], r["together"], r["merge_noul"])
        for r in rows
        if r["kind"] == "pair"
    }
    # merge._known: a 'new_event' founder's answer about the other's CURRENT record, never
    # one about a record since folded (a3's 0.7 on M); a1's 0.6 on X was about its old record.
    assert pairs == {
        ("gold_pairs", a1, a2): (True, True, 0.9),  # together: a1's answer that folded it into R
        ("gold_pairs", a1, a3): (False, False, 0.99),  # a3 on R only
        ("gold_pairs", a1, a4): (True, None, None),  # a4 is lost, not apart
        ("gold_pairs", a5, a3): (True, False, 0.95),  # both orders (0.95, 0.99): the lower
        # a2 founds no record, so its 0.1 is not a pair answer
        ("batch3", a2, a3): (True, False, 0.99),
        ("silver", a3, a2): (False, False, 0.99),  # the same answer joined a->b
    }
    assert {r["article"]: r["event"] for r in rows if r["kind"] == "cluster"} == {
        a1: p["r"],
        a2: p["r"],
        a3: p["x"],
        a4: None,
    }
    assert [
        (r["event"], r["window"], r["label"], r["verdict"]) for r in rows if r["kind"] == "clip"
    ] == [(p["m"], p["win"], "y", "event")]
    meta = rows[0]
    assert meta["kind"] == "meta"
    assert meta["alive"]["gold_pairs"] == {"asked": 5, "found": 4}
    assert meta["alive"]["gold_clips"] == {"asked": 1, "found": 1}
    assert not [k for r in rows for k in r if k in TEXT_KEYS]
    written = out.read_text()
    assert not [t for t in PLANTED_TEXT if t in written]
    assert not list(tmp_path.glob("*.tmp"))  # written beside the target, then renamed over it


async def test_the_connection_the_tool_opens_refuses_a_write(monkeypatch):
    await (await _connect()).close()  # a _test database, or skip
    monkeypatch.setenv(snapshot.ENV, _dsn())
    conn = await snapshot._open()
    tr = conn.transaction()
    await tr.start()
    try:
        with pytest.raises(asyncpg.ReadOnlySQLTransactionError):
            await conn.execute("INSERT INTO events (id, title) VALUES ($1, 'x')", uuid.uuid4())
    finally:
        await tr.rollback()
        await conn.close()
