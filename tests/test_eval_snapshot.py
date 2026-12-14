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


async def _article(c, event: uuid.UUID | None) -> str:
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
            "VALUES ($1, $2, $3, 'entity_overlap', false)",
            uuid.uuid4(),
            event,
            art,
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
    """root R absorbs M (M's member still points at M); X is apart; a4 holds no membership."""
    r, m, x = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    for e in (r, m, x):
        await c.execute("INSERT INTO events (id, title) VALUES ($1, 'a record title')", e)
    await c.execute("UPDATE events SET merged_into = $1 WHERE id = $2", r, m)
    a1, a2, a3, a4 = (
        await _article(c, r),
        await _article(c, m),
        await _article(c, x),
        await _article(c, None),
    )
    await c.execute(
        "INSERT INTO event_match_verdicts (article_id, event_id, noul, model, mode) VALUES "
        "($1, $2, 0.7, 'jev', 'pair'), ($1, $3, 0.99, 'jev', 'attach')",
        uuid.UUID(a3),
        m,
        r,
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
    monkeypatch.setattr(gold_pairs, "GOLD_PAIRS", {(a1, a2): True, (a1, a3): False, (a1, a4): True})
    monkeypatch.setattr(gold_same_happening, "BATCH_3_CROSSLINGUAL", {(a2, a3): True})
    monkeypatch.setattr(gold_same_happening, "SILVER_SAME_LANGUAGE", {})
    monkeypatch.setattr(gold_labels, "GOLD", {a1: "g1", a2: "g1", a3: "g2", a4: "g2"})
    monkeypatch.setattr(gold_clips, "GOLD", clips)
    return {"r": str(r), "m": str(m), "x": str(x), "a": (a1, a2, a3, a4), "win": win}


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
    a1, a2, a3, a4 = p["a"]
    pairs = {
        (r["set"], r["a"], r["b"]): (r["label"], r["together"], r["merge_noul"])
        for r in rows
        if r["kind"] == "pair"
    }
    assert pairs == {
        ("gold_pairs", a1, a2): (True, True, None),  # together only through M -> R
        ("gold_pairs", a1, a3): (
            False,
            False,
            0.7,
        ),  # a3 judged against M, whose root is a1's; the attach row is not a pair verdict
        ("gold_pairs", a1, a4): (True, None, None),  # a4 is lost, not apart
        ("batch3", a2, a3): (True, False, 0.7),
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
    assert meta["alive"]["gold_pairs"] == {"asked": 4, "found": 3}
    assert meta["alive"]["gold_clips"] == {"asked": 1, "found": 1}
    assert not [k for r in rows for k in r if k in TEXT_KEYS]
