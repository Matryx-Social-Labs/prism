"""Enrichment claims a raw item before it pays for the extraction.

Two live deliveries of one raw item (a duplicate on classified.items, a
redelivery) both passed the old opening SELECT and both paid; the unique index
uq_articles_raw_item then dead-lettered the loser as a re-bill.
"""

import asyncio
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

import enrichment.consumer as ec
from common.db import session_scope
from common.stream import _is_transient
from enrichment.schemas import ArticleExtraction

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _seed(relevance: str = "relevant", claimed_s_ago: int | None = None, with_article: bool = False) -> uuid.UUID:
    """A classified raw item on its own source, claimed `claimed_s_ago` seconds ago (None: never)."""
    sid, rid = uuid.uuid4(), uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO sources (id,slug,name,source_type) VALUES (:i,:s,:s,'rss')"),
                        {"i": str(sid), "s": f"claim-{sid.hex[:8]}"})
        await s.execute(
            text("INSERT INTO raw_items (id,source_id,external_id,url,title,body,raw,relevance,classification,"
                 "updated_at,extract_claimed_at) VALUES (:i,:s,:e,:u,'Claim test','Body.','{}'::jsonb,:r,"
                 "'{}'::jsonb, now() - interval '1 hour', now() - make_interval(secs => :ago))"),
            {"i": str(rid), "s": str(sid), "e": rid.hex, "u": f"https://example.test/{rid.hex}",
             "r": relevance, "ago": claimed_s_ago},
        )
        if with_article:
            await s.execute(
                text("INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count) "
                     "VALUES (:i,:r,'x','direct',1)"),
                {"i": str(uuid.uuid4()), "r": str(rid)},
            )
    return rid


async def _row(rid: uuid.UUID) -> dict:
    async with session_scope() as s:
        return dict((await s.execute(
            text("SELECT ri.extract_claimed_at, ri.updated_at, "
                 "(SELECT count(*) FROM articles a WHERE a.raw_item_id = ri.id) AS articles "
                 "FROM raw_items ri WHERE ri.id = :r"), {"r": str(rid)},
        )).mappings().one())


def _stub(monkeypatch, gate: asyncio.Event | None = None) -> dict:
    """Stub the network, the model and Redis; count extractor calls and counters."""
    seen: dict = {"extract": 0, "counts": []}

    async def _chat(**_kw) -> ArticleExtraction:
        seen["extract"] += 1
        if gate is not None:
            await gate.wait()
        return ArticleExtraction.model_validate({"shared": {"headline_summary": "A claim test happened."}})

    async def _fulltext(url, body, title=None):
        return "A claim test happened. " * 20, "direct", None, None

    async def _embed(chunks):
        return [[0.0] * 768 for _ in chunks]

    async def _noop(*_a, **_k):
        return None

    async def _count(name: str, n: int = 1) -> None:
        seen["counts"].append(name)

    async def _seen_before(_key: str, _ttl: int) -> bool:
        return False

    monkeypatch.setattr(ec, "structured_chat", _chat)
    monkeypatch.setattr(ec, "retrieve_fulltext", _fulltext)
    monkeypatch.setattr(ec, "embed_texts", _embed)
    monkeypatch.setattr(ec, "fetch_dhash", _noop)
    monkeypatch.setattr(ec.stream, "publish", _noop)
    monkeypatch.setattr(ec.timings, "count", _count)
    monkeypatch.setattr(ec.timings, "seen_before", _seen_before)
    return seen


async def _require_db() -> None:
    if not await _db_reachable():
        pytest.skip("no database")


async def test_a_relevant_item_without_an_article_is_claimed_and_extracted_once(monkeypatch):
    await _require_db()
    rid = await _seed()
    seen = _stub(monkeypatch)

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    row = await _row(rid)
    assert seen["extract"] == 1
    assert row["extract_claimed_at"] is not None and row["articles"] == 1


async def test_a_second_delivery_while_the_lease_is_live_is_refused_without_paying(monkeypatch):
    await _require_db()
    rid = await _seed(claimed_s_ago=10)
    seen = _stub(monkeypatch)

    with pytest.raises(ec.ExtractionClaimHeld):
        await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert seen["extract"] == 0
    assert seen["counts"] == ["extract.claim_refused"]


async def test_two_concurrent_deliveries_buy_one_extraction(monkeypatch):
    await _require_db()
    rid = await _seed()
    gate = asyncio.Event()
    seen = _stub(monkeypatch, gate)

    async def _release_when_one_is_in_flight() -> None:
        while seen["extract"] == 0:
            await asyncio.sleep(0.01)
        await asyncio.sleep(0.2)  # the twin's claim has had time to be refused
        gate.set()

    results = await asyncio.gather(
        ec.handle_classified_item({"raw_item_id": str(rid)}),
        ec.handle_classified_item({"raw_item_id": str(rid)}),
        _release_when_one_is_in_flight(),
        return_exceptions=True,
    )

    assert seen["extract"] == 1
    assert sum(isinstance(r, ec.ExtractionClaimHeld) for r in results) == 1
    assert (await _row(rid))["articles"] == 1


async def test_a_claim_older_than_the_lease_is_taken_over(monkeypatch):
    await _require_db()
    rid = await _seed(claimed_s_ago=6 * 60)
    seen = _stub(monkeypatch)

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert seen["extract"] == 1 and (await _row(rid))["articles"] == 1


@pytest.mark.parametrize(
    ("relevance", "with_article"), [("relevant", True), ("rejected", False)], ids=["has-article", "rejected"]
)
async def test_an_item_with_nothing_to_extract_returns_quietly(monkeypatch, relevance, with_article):
    await _require_db()
    rid = await _seed(relevance=relevance, claimed_s_ago=10, with_article=with_article)
    seen = _stub(monkeypatch)

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert seen["extract"] == 0 and seen["counts"] == []


async def test_a_refused_claim_is_transient_to_the_stream():
    assert _is_transient(ec.ExtractionClaimHeld("held"))


async def test_the_claim_does_not_touch_updated_at():
    await _require_db()
    rid = await _seed()
    before = (await _row(rid))["updated_at"]

    async with session_scope() as s:
        claimed = await ec._claim(s, rid)

    assert claimed is not None

    row = await _row(rid)
    assert row["updated_at"] == before and row["extract_claimed_at"] is not None


@pytest.mark.parametrize(("repeats", "stored"), [(False, {"canonical_url": "https://example.test/c"}), (True, None)],
                         ids=["direct-keeps-meta", "body-fallback-stores-null"])
async def test_the_page_meta_is_stored_only_for_the_direct_page(monkeypatch, repeats, stored):
    await _require_db()
    rid = await _seed()
    _stub(monkeypatch)

    async def _fulltext(url, body, title=None):
        return "A claim test happened. " * 20, "direct", None, {"canonical_url": "https://example.test/c"}

    async def _repeats_on_site(*_a) -> bool:
        return repeats

    monkeypatch.setattr(ec, "retrieve_fulltext", _fulltext)
    monkeypatch.setattr(ec, "_repeats_on_site", _repeats_on_site)

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    async with session_scope() as s:
        meta = (await s.execute(text("SELECT meta FROM articles WHERE raw_item_id = :r"), {"r": str(rid)})).scalar_one()
    assert meta == stored
