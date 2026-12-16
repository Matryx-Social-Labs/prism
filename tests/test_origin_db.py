"""Origin detection's database half (T-014): the candidate query and the consumer's shadow step.
Every text here is invented for the test."""

import uuid
from datetime import timedelta
from types import SimpleNamespace

import pytest
import pytest_asyncio
from sqlalchemy import text

import enrichment.consumer as ec
from common.config import get_settings
from common.db import session_scope
from enrichment.origin import ORIGIN_MIN_CONTAINMENT, find_candidates
from tests.test_extract_claim import _require_db, _stub

pytestmark = pytest.mark.asyncio(loop_scope="session")

ROOT = """NEW DELHI, Dec 15 (PTI) The state transport department on Monday announced a new schedule for night buses connecting the city with three district towns, officials said.
Under the plan, forty additional buses will run between ten at night and five in the morning, and passengers will be able to book seats through the department's website and at depot counters.
An official said the department had received many requests from shift workers and students who travel late and found few options after the last regular service.
The buses will be fitted with tracking devices and each will carry a conductor trained in first aid, the official added."""

COPY = """New Delhi: The state transport department on Monday announced a new schedule for night buses connecting the city with three district towns, officials said.
Under the plan, forty additional buses will run between ten at night and five in the morning, and passengers will be able to book seats through the department's website and at depot counters.
An official said the department had received many requests from shift workers and students who travel late and found few options after the last regular service.
The buses will be fitted with tracking devices and each will carry a conductor trained in first aid, the official added.
Residents' groups in the eastern suburbs welcomed the move and asked for similar services on two more routes."""

TITLE = "Night buses to connect city with three district towns from Monday"
OTHER_TITLE = "Cricket board names a new selection panel for the winter series"


@pytest_asyncio.fixture(loop_scope="session")
async def made():
    """Source ids this test inserted; everything hanging off them is deleted after."""
    sources: list[str] = []
    yield sources
    async with session_scope() as s:
        for table in ("article_chunks", "enrichments"):
            await s.execute(
                text(
                    f"DELETE FROM {table} WHERE article_id IN (SELECT a.id FROM articles a "
                    "JOIN raw_items ri ON ri.id = a.raw_item_id WHERE ri.source_id = ANY(:s))"
                ),
                {"s": sources},
            )
        await s.execute(
            text(
                "DELETE FROM articles WHERE raw_item_id IN "
                "(SELECT id FROM raw_items WHERE source_id = ANY(:s))"
            ),
            {"s": sources},
        )
        await s.execute(text("DELETE FROM raw_items WHERE source_id = ANY(:s)"), {"s": sources})
        await s.execute(text("DELETE FROM sources WHERE id = ANY(:s)"), {"s": sources})


@pytest.fixture
def shadow(monkeypatch):
    monkeypatch.setenv("PRISM_ORIGIN", "shadow")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


async def _raw(made, title: str, url: str | None = None) -> uuid.UUID:
    """A relevant raw item, not yet extracted, on its own source."""
    sid, rid = uuid.uuid4(), uuid.uuid4()
    made.append(str(sid))
    async with session_scope() as s:
        await s.execute(
            text("INSERT INTO sources (id,slug,name,source_type) VALUES (:i,:s,:s,'rss')"),
            {"i": str(sid), "s": f"origin-{sid.hex[:8]}"},
        )
        await s.execute(
            text(
                "INSERT INTO raw_items (id,source_id,external_id,url,url_canonical,title,raw,relevance,"
                "classification) VALUES (:i,:s,:e,:u,:u,:t,'{}'::jsonb,'relevant','{}'::jsonb)"
            ),
            {
                "i": str(rid),
                "s": str(sid),
                "e": rid.hex,
                "u": url or f"https://example.test/{rid.hex}",
                "t": title,
            },
        )
    return rid


async def _article(
    made,
    title: str,
    body: str = ROOT,
    *,
    hours_ago: float = 1,
    origin_id=None,
    words: int | None = None,
    url: str | None = None,
    enriched: bool = False,
) -> uuid.UUID:
    rid, aid = await _raw(made, title, url), uuid.uuid4()
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count,origin_id,fetched_at) "
                "VALUES (:i,:r,:c,'direct',:w,:o,now() - make_interval(secs => :ago))"
            ),
            {
                "i": str(aid),
                "r": str(rid),
                "c": body,
                "w": len(body.split()) if words is None else words,
                "o": origin_id and str(origin_id),
                "ago": hours_ago * 3600,
            },
        )
        if enriched:
            await s.execute(
                text(
                    "INSERT INTO enrichments (id,article_id,model,raw_model_output) VALUES "
                    "(gen_random_uuid(),:a,'openrouter:test',CAST(:p AS jsonb))"
                ),
                {"a": str(aid), "p": '{"shared": {"headline_summary": "Night buses."}}'},
            )
    return aid


async def _found(
    title: str, wire: str | None = None, raw_item_id: uuid.UUID | None = None, as_of=None
) -> list:
    async with session_scope() as s:
        return await find_candidates(
            s, raw_item_id or uuid.uuid4(), title, wire, ec.MAX_EXTRACT_CHARS, as_of=as_of
        )


async def _origin_of(rid: uuid.UUID):
    async with session_scope() as s:
        return (
            await s.execute(
                text("SELECT origin_id FROM articles WHERE raw_item_id = :r"), {"r": str(rid)}
            )
        ).scalar_one()


async def test_a_root_is_found_by_a_similar_title(made):
    await _require_db()
    root = await _article(made, TITLE)
    found = await _found("Night buses to connect the city with three district towns")
    assert [c.id for c in found] == [root]
    assert len(found[0].shingles) >= 40


async def test_a_root_opening_on_the_same_wire_is_found_without_a_similar_title(made):
    await _require_db()
    root = await _article(made, OTHER_TITLE)
    assert [c.id for c in await _found(TITLE, "PTI")] == [root]
    assert await _found(TITLE) == [], "no wire on the new article: the head is not a reason"


async def test_another_wires_head_alone_is_not_a_candidate(made):
    await _require_db()
    await _article(made, OTHER_TITLE, ROOT.replace("(PTI)", "(ANI)"))
    assert await _found(TITLE, "PTI") == []


async def test_its_own_raw_item_old_articles_copies_and_short_texts_are_not_candidates(made):
    await _require_db()
    root = await _article(made, TITLE)
    await _article(made, TITLE, hours_ago=49)
    await _article(made, TITLE, origin_id=root)
    await _article(made, TITLE, words=10)
    own = await _raw(made, TITLE)
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count) "
                "VALUES (gen_random_uuid(),:r,:c,'direct',80)"
            ),
            {"r": str(own), "c": ROOT},
        )
    assert [c.id for c in await _found(TITLE, raw_item_id=own)] == [root]


async def test_as_of_a_past_time_only_the_48_hours_before_it_count_copies_included(made):
    """tools/gold_origin samples the past: what was read before that article, roots or not."""
    await _require_db()
    async with session_scope() as s:
        now = (await s.execute(text("SELECT now()"))).scalar_one()
    before = await _article(made, TITLE, hours_ago=10)
    copy = await _article(made, TITLE, hours_ago=20, origin_id=before)
    await _article(made, TITLE, hours_ago=1)  # read after as_of
    await _article(made, TITLE, hours_ago=60)  # more than 48 h before as_of
    found = await _found(TITLE, as_of=now - timedelta(hours=5))
    assert {c.id for c in found} == {before, copy}


async def test_a_devanagari_title_is_found_by_similarity(made):
    """pg_trgm splits on what the database's locale calls a letter: a C locale would find nothing."""
    await _require_db()
    root = await _article(made, "दिल्ली में रात की बसें तीन जिलों तक चलेंगी")
    assert [c.id for c in await _found("दिल्ली में रात की नई बसें तीन जिलों तक")] == [root]


async def test_the_best_title_match_survives_the_limit(made):
    """Fifty weaker matches read earlier must not push the best one off the list."""
    await _require_db()
    for _ in range(50):
        await _article(made, "Night buses for the city", hours_ago=5)
    best = await _article(made, TITLE, hours_ago=1)
    found = await _found(TITLE)
    assert len(found) == 50 and found[0].id == best


async def test_shadow_stores_the_origin_and_still_calls_the_model(made, monkeypatch, shadow):
    await _require_db()
    root = await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = []
    monkeypatch.setattr(
        ec,
        "logger",
        SimpleNamespace(
            info=lambda event, **kw: logged.append((event, kw)),
            warning=lambda event, **kw: logged.append((event, kw)),
        ),
    )

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) == root
    assert seen["extract"] == 1, "shadow changes no spend"
    (line,) = [kw for event, kw in logged if event == "origin_detected"]
    assert line["origin_id"] == str(root) and line["wire"] is None
    assert (
        line["cont_dup"] >= ORIGIN_MIN_CONTAINMENT
        and {"coverage_origin", "shingles_own", "shingles_origin"} <= line.keys()
    )


async def test_off_stores_no_origin_and_runs_no_candidate_query(made, monkeypatch):
    await _require_db()
    assert get_settings().prism_origin == "off"
    await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)

    async def _never(*_a, **_k):
        raise AssertionError("the candidate query ran with the flag off")

    monkeypatch.setattr(ec, "find_candidates", _never)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) is None
    assert seen["extract"] == 1


async def test_a_same_url_copy_takes_the_root_of_the_article_it_reuses(made, monkeypatch, shadow):
    await _require_db()
    url = f"https://example.test/{uuid.uuid4().hex}/buses"
    root = await _article(made, OTHER_TITLE)
    await _article(made, TITLE, COPY, origin_id=root, url=url, enriched=True)
    rid = await _raw(made, TITLE, url)
    seen = _stub(monkeypatch)

    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) == root, "a chain, not a star"
    assert seen["extract"] == 0


async def test_a_short_article_gets_no_origin(made, monkeypatch, shadow):
    await _require_db()
    await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    _stub(monkeypatch, text=" ".join(COPY.split()[:30]))

    async def _never(*_a, **_k):
        raise AssertionError("a text too short to compare ran the candidate query")

    monkeypatch.setattr(ec, "find_candidates", _never)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) is None


async def test_a_failed_detection_keeps_the_article_with_no_origin(made, monkeypatch, shadow):
    """A database error inside detection: logged, and the article is still stored."""
    await _require_db()
    await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = []
    monkeypatch.setattr(
        ec,
        "logger",
        SimpleNamespace(
            info=lambda event, **kw: logged.append((event, kw)),
            warning=lambda event, **kw: logged.append((event, kw)),
        ),
    )

    async def _fails(session, *_a):
        await session.execute(text("SELECT 1 / 0"))

    monkeypatch.setattr(ec, "find_candidates", _fails)
    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) is None
    assert seen["extract"] == 1
    (line,) = [kw for event, kw in logged if event == "origin_detection_failed"]
    assert "division by zero" in line["error"]
