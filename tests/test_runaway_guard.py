"""A runaway extraction: the model fills one string with whitespace escapes until
the output cap, the JSON is cut mid-string, and the retry quoted the first 2,000
characters of that broken output back (T-012-b; production 2026-12-14: 30 of 5,000
extract-shared attempts ended at the cap). The guard is opt-in per call
(`runaway_guard=`), and only extraction passes it, from PRISM_RUNAWAY_GUARD: off keeps
today's fed-back retry; shadow keeps it and logs what a length cut looked like; on
retries the FIRST length cut with the same messages and lowers extraction's cap.
"""

import asyncio
import uuid

import pytest
from pydantic import BaseModel
from structlog.testing import capture_logs

import enrichment.consumer as ec
from common import llm, spend
from common.config import get_settings
from enrichment.schemas import ArticleExtraction
from tests.test_enrichment_text_guard import (
    FEED_BODY,
    STORY_TITLE,
    _db_reachable,
    _purge,
    _raw,
    _source,
)

RUNAWAY = '{"headline": "x", "role": "' + "\\u0009" * 40 + "\\t\\n" * 5  # cut mid-string, as at the cap
GOOD = '{"headline": "the real one"}'
CUT = (RUNAWAY, "length", 5985)


class Tiny(BaseModel):
    headline: str


class _Choice:
    def __init__(self, content, finish_reason):
        self.message = type("M", (), {"content": content})()
        self.finish_reason = finish_reason


class _Resp:
    def __init__(self, content, finish_reason, output_tokens):
        self.choices = [_Choice(content, finish_reason)]
        self.usage = type("U", (), {"prompt_tokens": 10, "completion_tokens": output_tokens,
                                    "prompt_tokens_details": None, "model_extra": {}})()


class _FakeLLM:
    """Replays canned (content, finish_reason, output_tokens) and records the messages sent."""

    def __init__(self, replies):
        self.replies, self.seen = list(replies), []
        self.chat = type("C", (), {"completions": self})()

    async def create(self, **kwargs):
        self.seen.append(kwargs["messages"])
        return _Resp(*self.replies.pop(0))


async def _noop(*a, **k):
    return None


@pytest.fixture(autouse=True)
def _quiet(monkeypatch):
    monkeypatch.setattr(llm, "_respect_cooldown", lambda: asyncio.sleep(0))
    monkeypatch.setattr(spend, "record_response", _noop)
    yield
    get_settings.cache_clear()


async def _run(monkeypatch, replies, **kw):
    fake = _FakeLLM(replies)
    monkeypatch.setattr(llm, "get_llm", lambda: fake)
    with capture_logs() as logs:
        try:
            out = await llm.structured_chat(model="m", messages=[{"role": "user", "content": "go"}],
                                            output_model=Tiny, trace_name="extract-shared", **kw)
        except ValueError as e:
            out = e
    return out, fake.seen, logs


def _fed_back(seen, n=1) -> list[dict]:
    return seen[n][len(seen[n - 1]):]


def _cuts(logs) -> list[dict]:
    return [e for e in logs if e["event"] == "structured_output_length_cut"]


@pytest.mark.asyncio
async def test_off_feeds_a_length_cut_reply_back_and_logs_no_length_cut(monkeypatch):
    out, seen, logs = await _run(monkeypatch, [CUT, (GOOD, "stop", 20)], runaway_guard="off")

    assert out.headline == "the real one"
    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    assert not _cuts(logs)
    failed = [e for e in logs if e["event"] == "structured_output_parse_failed"]
    assert failed and failed[0]["finish_reason"] == "length"


@pytest.mark.asyncio
async def test_a_call_that_does_not_opt_in_is_off_even_when_the_setting_is_on(monkeypatch):
    monkeypatch.setenv("PRISM_RUNAWAY_GUARD", "on")
    get_settings.cache_clear()

    _, seen, logs = await _run(monkeypatch, [CUT, (GOOD, "stop", 20)])

    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    assert not _cuts(logs)


@pytest.mark.asyncio
async def test_shadow_feeds_back_as_off_and_logs_the_length_cut_counts(monkeypatch):
    _, seen, logs = await _run(monkeypatch, [CUT, (GOOD, "stop", 20)], runaway_guard="shadow")

    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    [cut] = _cuts(logs)
    assert (cut["mode"], cut["trace"], cut["model"], cut["attempt"]) == ("shadow", "extract-shared", "m", 1)
    assert cut["output_tokens"] == 5985
    assert cut["feedback_chars"] == len(RUNAWAY)
    assert cut["whitespace_escapes"] == 40 + 10
    assert cut["trailing_whitespace_run"] == 40 + 10
    assert RUNAWAY not in str(cut), "the log carries counts, never the text"


@pytest.mark.asyncio
async def test_the_trailing_run_counts_only_the_escapes_at_the_end(monkeypatch):
    tail = '{"headline": "a\\tb", "role": "' + "\\n" * 3

    _, _, logs = await _run(monkeypatch, [(tail, "length", 9), (GOOD, "stop", 20)], runaway_guard="shadow")

    [cut] = _cuts(logs)
    assert (cut["whitespace_escapes"], cut["trailing_whitespace_run"]) == (4, 3)


@pytest.mark.asyncio
async def test_on_retries_a_length_cut_with_the_same_messages(monkeypatch):
    out, seen, logs = await _run(monkeypatch, [CUT, (GOOD, "stop", 20)], runaway_guard="on")

    assert seen[1] == seen[0], "the broken output was fed back"
    assert out.headline == "the real one"
    [cut] = _cuts(logs)
    assert (cut["mode"], cut["feedback_chars"]) == ("on", 0)


@pytest.mark.asyncio
async def test_on_retries_only_the_first_length_cut_clean_then_feeds_back(monkeypatch):
    out, seen, logs = await _run(monkeypatch, [CUT, CUT, CUT], runaway_guard="on", max_retries=3)

    assert seen[1] == seen[0], "the first cut was fed back"
    assert [m["role"] for m in _fed_back(seen, 2)] == ["assistant", "user"], "the second cut was not fed back"
    assert isinstance(out, ValueError)
    assert [(c["attempt"], c["feedback_chars"]) for c in _cuts(logs)] == [
        (1, 0), (2, len(RUNAWAY)), (3, len(RUNAWAY))]


@pytest.mark.asyncio
async def test_on_still_feeds_back_a_parse_failure_that_was_not_a_length_cut(monkeypatch):
    _, seen, logs = await _run(monkeypatch, [(RUNAWAY, "stop", 9), (GOOD, "stop", 20)], runaway_guard="on")

    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    assert not _cuts(logs)


@pytest.mark.asyncio(loop_scope="session")
@pytest.mark.parametrize("mode,limits", [
    ("off", (6000, 2, "off")), ("shadow", (6000, 2, "shadow")), ("on", (4000, 3, "on"))])
async def test_the_extraction_call_passes_the_guard_its_cap_and_its_retries(monkeypatch, mode, limits):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setenv("PRISM_RUNAWAY_GUARD", mode)
    get_settings.cache_clear()
    seen = {}

    async def _chat(**kw):
        seen.update(kw)
        return ArticleExtraction.model_validate({"shared": {"headline_summary": "A drive in Ujjain."}})

    async def _fulltext(url, body, title=None):
        return FEED_BODY, "body", None, None

    async def _embed(chunks):
        return [[0.0] * 768 for _ in chunks]

    monkeypatch.setattr(ec, "structured_chat", _chat)
    monkeypatch.setattr(ec, "retrieve_fulltext", _fulltext)
    monkeypatch.setattr(ec, "embed_texts", _embed)
    monkeypatch.setattr(ec.stream, "publish", _noop)
    tag = uuid.uuid4().hex[:8]
    async with ec.session_scope() as s:
        sid = await _source(s, tag)
        rid = await _raw(s, sid, f"https://example.test/{tag}/runaway", STORY_TITLE, FEED_BODY)
    try:
        await ec.handle_classified_item({"raw_item_id": str(rid)})
    finally:
        await _purge(sid)

    assert (seen["max_tokens"], seen["max_retries"], seen["runaway_guard"]) == limits
