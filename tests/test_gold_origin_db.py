"""tools/gold_origin's sample() on the _test database (T-014): the read-only URL the tool
takes from PROD_RO_DATABASE_URL is pointed at the test database. Every text is invented."""

import json
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text

from common.config import get_settings
from common.db import session_scope
from enrichment.consumer import MAX_EXTRACT_CHARS
from tests.test_extract_claim import _require_db
from tests.test_origin_db import COPY, ROOT
from tools import gold_origin as g

pytestmark = pytest.mark.asyncio(loop_scope="session")

TITLE = "Ferry service to link four island villages with the harbour from Tuesday"


@pytest_asyncio.fixture(loop_scope="session")
async def made():
    sources: list[str] = []
    yield sources
    async with session_scope() as s:
        for sql in (
            "DELETE FROM articles WHERE raw_item_id IN (SELECT id FROM raw_items WHERE source_id = ANY(:s))",
            "DELETE FROM raw_items WHERE source_id = ANY(:s)",
            "DELETE FROM sources WHERE id = ANY(:s)",
        ):
            await s.execute(text(sql), {"s": sources})


async def _article(made, publisher: str | None, body: str, hours_ago: float) -> str:
    sid, rid, aid = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    made.append(str(sid))
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sources (id,slug,name,source_type,publisher) VALUES (:i,:s,:s,'rss',:p)"),
            {"i": str(sid), "s": f"gold-{sid.hex[:8]}", "p": publisher},
        )
        await s.execute(
            text(
                "INSERT INTO raw_items (id,source_id,external_id,url,url_canonical,title,raw,relevance,"
                "classification) VALUES (:i,:s,:e,:u,:u,:t,'{}'::jsonb,'relevant','{}'::jsonb)"
            ),
            {"i": str(rid), "s": str(sid), "e": rid.hex, "u": f"https://example.test/{rid.hex}", "t": TITLE},
        )
        await s.execute(
            text(
                "INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count,fetched_at) "
                "VALUES (:i,:r,:c,'direct',:w,now() - make_interval(secs => :ago))"
            ),
            {"i": str(aid), "r": str(rid), "c": body, "w": len(body.split()), "ago": hours_ago * 3600},
        )
    return str(aid)


async def test_sample_keeps_cross_publisher_pairs_only_and_writes_sheets_that_match_the_key(made, monkeypatch, tmp_path):
    await _require_db()
    monkeypatch.setenv("PROD_RO_DATABASE_URL", get_settings().database_url)  # the _test database (tests/conftest.py)
    house = f"Island Herald {uuid.uuid4().hex[:6]}"
    root = await _article(made, house, ROOT, hours_ago=3)
    edition = await _article(made, house, COPY, hours_ago=2)  # a sub-edition: one publisher, another source
    other = await _article(made, None, COPY, hours_ago=1)  # no publisher: its slug stands in

    await g.sample(tmp_path, 1, g.WALK, 7)

    key = json.loads((tmp_path / "key.json").read_text())
    ours = {root, edition, other}
    assert key["walked"] >= len(ours), "--walk 0 walks the whole window"
    pairs = {(p["new_id"], p["candidate_id"]): pid for pid, p in key["pairs"].items() if p["new_id"] in ours}
    assert set(pairs) == {(other, root), (other, edition)}, "the sub-edition's copy of its own house is folded"
    sheet_a = {r["pair_id"]: r for r in map(json.loads, (tmp_path / "sheets" / "sheet_a.jsonl").read_text().splitlines())}
    sheet_b = {r["pair_id"]: r for r in map(json.loads, (tmp_path / "sheets" / "sheet_b.jsonl").read_text().splitlines())}
    assert set(sheet_a) == set(sheet_b) == set(key["pairs"])
    texts = {root: ROOT, edition: COPY, other: COPY}
    for (new, cand), pid in pairs.items():
        assert (sheet_a[pid]["text_a"], sheet_a[pid]["text_b"]) == (texts[new][:MAX_EXTRACT_CHARS], texts[cand][:MAX_EXTRACT_CHARS])
        assert (sheet_b[pid]["text_a"], sheet_b[pid]["text_b"]) == (sheet_a[pid]["text_b"], sheet_a[pid]["text_a"])
    assert key["pairs"][pairs[(other, edition)]]["cont_dup"] == 1.0
    assert (tmp_path / "sheets" / "instructions.md").read_text() == g.INSTRUCTIONS

    with pytest.raises(SystemExit, match="exists"):
        await g.sample(tmp_path, 1, g.WALK, 7)


async def test_the_sampler_sets_a_statement_timeout_on_every_statement(monkeypatch, tmp_path):
    await _require_db()
    monkeypatch.setenv("PROD_RO_DATABASE_URL", get_settings().database_url)  # the _test database (tests/conftest.py)
    seen = []

    async def walked(factory, *_):
        async with factory() as s:
            seen.append((await s.execute(text("SHOW statement_timeout"))).scalar_one())
        raise SystemExit("stop after the check")

    monkeypatch.setattr(g, "_walked", walked)
    with pytest.raises(SystemExit, match="stop"):
        await g.sample(tmp_path, 1, g.WALK, 7)
    assert seen == ["10s"]
