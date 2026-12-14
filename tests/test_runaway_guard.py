"""A runaway extraction: the model fills one string with whitespace escapes until
the output cap, the JSON is cut mid-string, and the retry quoted the first 2,000
characters of that broken output back (T-012-b; production 2026-12-14: 30 of 5,000
extract-shared attempts ended at the cap). PRISM_RUNAWAY_GUARD: off keeps today's
fed-back retry; shadow keeps it and logs what a length cut looked like; on retries a
length cut with the same messages and lowers extraction's cap.
"""

import asyncio

import pytest
from pydantic import BaseModel
from structlog.testing import capture_logs

from common import llm, spend
from common.config import get_settings
from enrichment.consumer import extract_max_tokens

RUNAWAY = '{"headline": "x", "role": "' + "\\u0009" * 40 + "\\t\\n" * 5  # cut mid-string, as at the cap
GOOD = '{"headline": "the real one"}'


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


@pytest.fixture
def guard(monkeypatch):
    def _set(mode: str) -> None:
        monkeypatch.setenv("PRISM_RUNAWAY_GUARD", mode)
        get_settings.cache_clear()

    monkeypatch.setattr(llm, "_respect_cooldown", lambda: asyncio.sleep(0))
    monkeypatch.setattr(spend, "record_response", _noop)
    yield _set
    get_settings.cache_clear()


async def _run(monkeypatch, first_finish="length"):
    fake = _FakeLLM([(RUNAWAY, first_finish, 5985), (GOOD, "stop", 20)])
    monkeypatch.setattr(llm, "get_llm", lambda: fake)
    with capture_logs() as logs:
        out = await llm.structured_chat(model="m", messages=[{"role": "user", "content": "go"}],
                                        output_model=Tiny, trace_name="extract-shared")
    return out, fake.seen, logs


def _fed_back(seen) -> list[dict]:
    return seen[1][len(seen[0]):]


@pytest.mark.asyncio
async def test_off_feeds_a_length_cut_reply_back_and_logs_no_length_cut(monkeypatch, guard):
    guard("off")

    out, seen, logs = await _run(monkeypatch)

    assert out.headline == "the real one"
    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    assert not [e for e in logs if e["event"] == "structured_output_length_cut"]
    failed = [e for e in logs if e["event"] == "structured_output_parse_failed"]
    assert failed and failed[0]["finish_reason"] == "length"


@pytest.mark.asyncio
async def test_shadow_feeds_back_as_off_and_logs_the_length_cut_counts(monkeypatch, guard):
    guard("shadow")

    _, seen, logs = await _run(monkeypatch)

    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    [cut] = [e for e in logs if e["event"] == "structured_output_length_cut"]
    assert cut["mode"] == "shadow"
    assert cut["trace"] == "extract-shared"
    assert cut["output_tokens"] == 5985
    assert cut["feedback_chars"] == len(RUNAWAY)
    assert cut["whitespace_escapes"] == 40 + 10
    assert RUNAWAY not in str(cut), "the log carries counts, never the text"


@pytest.mark.asyncio
async def test_on_retries_a_length_cut_with_the_same_messages(monkeypatch, guard):
    guard("on")

    out, seen, logs = await _run(monkeypatch)

    assert seen[1] == seen[0], "the broken output was fed back"
    assert out.headline == "the real one"
    assert [e["mode"] for e in logs if e["event"] == "structured_output_length_cut"] == ["on"]


@pytest.mark.asyncio
async def test_on_still_feeds_back_a_parse_failure_that_was_not_a_length_cut(monkeypatch, guard):
    guard("on")

    _, seen, logs = await _run(monkeypatch, first_finish="stop")

    assert [m["role"] for m in _fed_back(seen)] == ["assistant", "user"]
    assert not [e for e in logs if e["event"] == "structured_output_length_cut"]


@pytest.mark.parametrize("mode,cap", [("off", 6000), ("shadow", 6000), ("on", 4000)])
def test_extraction_lowers_its_output_cap_only_when_the_guard_is_on(guard, mode, cap):
    guard(mode)

    assert extract_max_tokens() == cap
