"""Origin detection's database half (T-014): the candidate query and the consumer's shadow step.
Every text here is invented for the test."""

import asyncio
import uuid
from datetime import timedelta
from types import SimpleNamespace

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

import enrichment.consumer as ec
from common import timings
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


async def _found(title: str, raw_item_id: uuid.UUID | None = None, as_of=None) -> list:
    async with session_scope() as s:
        return await find_candidates(s, raw_item_id or uuid.uuid4(), title, ec.MAX_EXTRACT_CHARS, as_of=as_of)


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


async def test_a_root_opening_on_the_same_wire_is_not_a_candidate_without_a_similar_title(made):
    """Title similarity is the only gate: a wire-head branch added ~3% of matches and read every text in the window."""
    await _require_db()
    await _article(made, OTHER_TITLE)
    assert await _found(TITLE) == []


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
    logged, timed = [], []
    monkeypatch.setattr(
        ec,
        "logger",
        SimpleNamespace(
            info=lambda event, **kw: logged.append((event, kw)),
            warning=lambda event, **kw: logged.append((event, kw)),
        ),
    )

    async def _observe(name, ms):
        timed.append(name)

    monkeypatch.setattr(timings, "observe", _observe)

    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) == root
    assert timed.count("origin.detect") == 1, "detection is timed on the pipeline page"
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.detected"]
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

    monkeypatch.setattr(ec, "candidate_heads", _never)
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
    monkeypatch.setattr(ec, "candidate_heads", _no_text_detection)

    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) == root, "a chain, not a star"
    assert seen["extract"] == 0
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.same_url"]


async def _no_text_detection(*_a, **_k):
    raise AssertionError("a same-URL copy ran text detection")


async def test_a_same_url_copy_of_an_origin_less_article_takes_that_article_as_root(made, monkeypatch, shadow):
    await _require_db()
    url = f"https://example.test/{uuid.uuid4().hex}/buses"
    reused = await _article(made, TITLE, COPY, url=url, enriched=True)
    rid = await _raw(made, TITLE, url)
    seen = _stub(monkeypatch)
    monkeypatch.setattr(ec, "candidate_heads", _no_text_detection)

    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) == reused
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.same_url"]


async def test_a_short_article_gets_no_origin(made, monkeypatch, shadow):
    await _require_db()
    await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=" ".join(COPY.split()[:30]))

    async def _never(*_a, **_k):
        raise AssertionError("a text too short to compare ran the candidate query")

    monkeypatch.setattr(ec, "candidate_heads", _never)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) is None
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.short"]


async def test_an_article_with_no_title_is_counted_short_and_not_queried(made, monkeypatch, shadow):
    await _require_db()
    rid = await _raw(made, "")
    seen = _stub(monkeypatch, text=COPY)

    async def _never(*_a, **_k):
        raise AssertionError("an empty title ran the candidate query")

    monkeypatch.setattr(ec, "candidate_heads", _never)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) is None
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.short"]


async def test_a_similar_title_over_another_text_is_counted_none(made, monkeypatch, shadow):
    await _require_db()
    await _article(made, TITLE, body=" ".join(f"unrelated{i} words about another matter" for i in range(20)))
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert await _origin_of(rid) is None
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.none"]


async def test_a_root_stored_during_the_model_call_is_found(made, monkeypatch, shadow):
    """Detection runs just before the insert: a copy read while this one was being extracted counts."""
    await _require_db()
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    chat, root = ec.structured_chat, []

    async def _chat_while_a_root_lands(**kw):
        root.append(await _article(made, TITLE))
        return await chat(**kw)

    monkeypatch.setattr(ec, "structured_chat", _chat_while_a_root_lands)
    await ec.handle_classified_item({"raw_item_id": str(rid)})
    assert seen["extract"] == 1
    assert await _origin_of(rid) == root[0]


async def test_a_slow_candidate_query_times_out_and_the_article_is_kept(made, monkeypatch, shadow):
    await _require_db()
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = _log(monkeypatch)

    async def _slow(session, *_a):
        await session.execute(text("SELECT pg_sleep(5)"))
        return []

    monkeypatch.setattr(ec, "candidate_heads", _slow)
    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) is None
    (line,) = [kw for event, kw in logged if event == "origin_detection_failed"]
    assert "statement timeout" in line["error"] and line["raw_item_id"] == str(rid)
    assert "origin.failed" in seen["counts"]


async def test_any_error_in_detection_fails_open_with_its_type(made, monkeypatch, shadow):
    await _require_db()
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = _log(monkeypatch)

    def _broken(_text):
        raise ValueError("bad text")

    monkeypatch.setattr(ec, "strip_dateline", _broken)
    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) is None
    assert seen["extract"] == 1
    (line,) = [kw for event, kw in logged if event == "origin_detection_failed"]
    assert (line["raw_item_id"], line["error_type"], line["error"]) == (str(rid), "ValueError", "bad text")
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.failed"]


async def test_a_cancelled_detection_is_not_swallowed(made, monkeypatch, shadow):
    """CancelledError is a BaseException: a shutdown must still stop the handler, not store the article."""
    await _require_db()
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)

    async def _cancelled(*_a, **_k):
        raise asyncio.CancelledError

    monkeypatch.setattr(ec, "candidate_heads", _cancelled)
    with pytest.raises(asyncio.CancelledError):
        await ec.handle_classified_item({"raw_item_id": str(rid)})
    async with session_scope() as s:
        assert (await s.execute(text("SELECT count(*) FROM articles WHERE raw_item_id = :r"), {"r": str(rid)})).scalar_one() == 0
    assert "origin.failed" not in seen["counts"]


def _log(monkeypatch) -> list:
    logged: list = []
    monkeypatch.setattr(
        ec,
        "logger",
        SimpleNamespace(
            info=lambda event, **kw: logged.append((event, kw)),
            warning=lambda event, **kw: logged.append((event, kw)),
        ),
    )
    return logged


async def test_a_failed_detection_keeps_the_article_and_logs_no_sql_or_parameters(made, monkeypatch, shadow):
    """A database error inside detection: logged by the driver's own message only, and the article is still stored."""
    await _require_db()
    await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = _log(monkeypatch)

    async def _fails(session, raw_item_id, title, *_a):
        await session.execute(text("SELECT 1 / 0 WHERE :title <> :rid"), {"title": title, "rid": str(raw_item_id)})

    monkeypatch.setattr(ec, "candidate_heads", _fails)
    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) is None
    assert seen["extract"] == 1
    (line,) = [kw for event, kw in logged if event == "origin_detection_failed"]
    assert "division by zero" in line["error"] and line["error_type"] == "DBAPIError"
    for leak in (TITLE, "SELECT", "parameters", "sqlalchemy"):  # the driver's message, not SQLAlchemy's wrapper
        assert leak not in line["error"]
    assert "\n" not in line["error"] and len(line["error"]) <= ec.ORIGIN_ERROR_CHARS


async def test_a_copy_of_a_copy_points_at_the_root_never_the_copy(made, monkeypatch, shadow):
    """The star, end to end: A copies R; B, handled after A, points at R."""
    await _require_db()
    root = await _article(made, TITLE)
    first, second = await _raw(made, TITLE), await _raw(made, TITLE)
    _stub(monkeypatch, text=COPY)
    await ec.handle_classified_item({"raw_item_id": str(first)})
    await ec.handle_classified_item({"raw_item_id": str(second)})
    assert await _origin_of(first) == root
    assert await _origin_of(second) == root


async def test_a_root_deleted_before_the_insert_leaves_the_article_with_no_origin(made, monkeypatch, shadow):
    await _require_db()
    root = await _article(made, TITLE)
    rid = await _raw(made, TITLE)
    seen = _stub(monkeypatch, text=COPY)
    logged = _log(monkeypatch)
    detect = ec._origin_of

    async def _detect_then_delete(*a):
        found = await detect(*a)
        async with session_scope() as s:
            await s.execute(text("DELETE FROM articles WHERE id = :i"), {"i": str(root)})
        return found

    monkeypatch.setattr(ec, "_origin_of", _detect_then_delete)
    await ec.handle_classified_item({"raw_item_id": str(rid)})

    assert await _origin_of(rid) is None
    assert [c for c in seen["counts"] if c.startswith("origin.")] == ["origin.detected", "origin.root_gone"]
    assert [kw["origin_id"] for event, kw in logged if event == "origin_root_gone"] == [str(root)]


async def test_an_article_cannot_be_its_own_origin_and_a_deleted_root_frees_its_copy(made):
    await _require_db()
    root = await _article(made, TITLE)
    copy = await _article(made, TITLE, COPY, origin_id=root)
    with pytest.raises(IntegrityError, match="ck_articles_origin_not_self"):
        async with session_scope() as s:
            await s.execute(text("UPDATE articles SET origin_id = id WHERE id = :i"), {"i": str(root)})
    async with session_scope() as s:
        await s.execute(text("DELETE FROM articles WHERE id = :i"), {"i": str(root)})
    async with session_scope() as s:
        kept = (await s.execute(text("SELECT origin_id FROM articles WHERE id = :i"), {"i": str(copy)})).one()
    assert kept.origin_id is None
