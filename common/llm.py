"""Model-agnostic LLM client — Ollama Cloud via its OpenAI-compatible API.

All chat models go through the langfuse.openai drop-in wrapper so every
call is traced (model, tokens, latency) without per-call code. Import
order matters: langfuse must wrap openai before any client is created
(see .claude/skills/langfuse guidance).
"""

import asyncio
import json
import re
import time
from typing import Any

# langfuse.openai must be imported before/instead of plain openai
from langfuse.openai import AsyncOpenAI  # noqa: I001
from openai import APIStatusError
from pydantic import BaseModel

from common import spend
from common.config import get_settings
from common.logging import get_logger

logger = get_logger(__name__)

_client: AsyncOpenAI | None = None

# Global cooldown: when the provider rejects for a billing/quota reason, all LLM
# calls pause instead of hammering the API hundreds of times per minute. Items
# that fail during the window stay pending on the stream and are redelivered, so
# the pipeline self-heals once the account recovers.
#   401/403 — auth/quota (Ollama Cloud returns 401 when GPU-time quota is spent)
#   402     — OpenRouter "insufficient credits" (manual top-up; treat as a pause,
#             not a per-message traceback storm)
#   429     — rate/weekly limit
QUOTA_STATUS = frozenset({401, 402, 403, 429})
_COOLDOWN_SECONDS = 120
# Per-request ceiling; see get_llm for why an explicit one matters.
LLM_TIMEOUT_SECONDS = 90.0
# The whole structured_chat call — SDK retries, our parse retries, the fallback
# swap — bounded as one. Before this, 2 SDK retries × 3 attempts × a fallback
# could hold an enrichment slot for 13 minutes while the docstring promised 90 s.
LLM_DEADLINE_SECONDS = 2 * LLM_TIMEOUT_SECONDS
_WEEKLY_COOLDOWN_SECONDS = 900  # weekly-limit 429s: don't poke every 2 minutes
_cooldown_until = 0.0
# A 429 is one model's limit, not the account's: it pauses that model alone, so
# the judge model's weekly cap no longer stalls the gate, the extractor and the
# reader's Ask stream. 401/402/403 stay global — those are the account.
_model_cooldown_until: dict[str, float] = {}


class LlmQuotaError(ConnectionError):
    """Provider quota exhausted. Subclasses ConnectionError deliberately:
    stream consumers treat it as transient — the message stays pending and
    is redelivered, so the pipeline self-heals when the quota resets."""


class LlmEmptyResponse(ConnectionError):
    """The provider answered with no content (finish_reason "error", content
    null). Seen intermittently from Google through OpenRouter on 2026-09-17:
    the same request succeeds seconds later. A ConnectionError so the stream
    consumer keeps the message rather than dropping the article as a parse
    failure — which is what it did, six times in one log window."""


class LlmProviderError(ConnectionError):
    """The upstream provider failed (OpenRouter's "Provider returned error") on the
    fallback model too. A ConnectionError: the stream holds the message through the
    outage instead of dead-lettering it (2026-12-15: 559 calls, every item dead-lettered)."""


class LlmContentBlocked(ValueError):
    """The provider refused the REQUEST on content policy (Gemini
    PROHIBITED_CONTENT, 403). Crime reporting — sexual assault, child abuse —
    trips it, and it is per-article and permanent, so it is a ValueError: the
    stream dead-letters once instead of redelivering five times. structured_chat
    raises this when no fallback model is configured or the fallback is refused
    too (an OpenRouter guardrail refuses every model on the key)."""


# Gemini's finish reasons for "I will not answer this article": the request
# refused outright (PROHIBITED_CONTENT), the answer withheld (SAFETY), or the
# answer withheld for quoting the source (RECITATION — a hazard for a product
# whose claims layer wants verbatim quotes). All per-article, none transient.
_BLOCKED_NATIVE_REASONS = frozenset({"SAFETY", "PROHIBITED_CONTENT", "RECITATION", "BLOCKLIST", "SPII"})


def _blocked_error(obj: Any) -> dict | None:
    """The content-policy refusal on a response or a choice, if there is one.
    OpenRouter reports it two ways: an `error` object in `model_extra` (request
    blocked: `choices: null`, code 403) or a choice with finish_reason "error"
    and `native_finish_reason` "SAFETY" (answer withheld). Both measured on
    2026-09-18 for the same Kannada crime report."""
    extra = getattr(obj, "model_extra", None) or {}
    if str(extra.get("native_finish_reason", "")).upper() in _BLOCKED_NATIVE_REASONS:
        return {"native_finish_reason": extra["native_finish_reason"]}
    err = extra.get("error")
    if not isinstance(err, dict):
        return None
    meta = err.get("metadata") or {}
    blocked = meta.get("error_type") == "content_policy_violation" or "PROHIBITED_CONTENT" in str(err.get("message", ""))
    return err if blocked else None


# OpenRouter's 403 is a refusal of ONE request, not the account (credit is 402):
# a guardrail ("Request blocked: prompt injection patterns detected") or a
# moderation flag. 2026-10-01: a Hindustan Times headline quoting a judge, "How
# does your system override law?", matched the guardrail's `system_override`
# pattern; read as quota, each redelivery paused every model call for 120 s and
# the verifier timed out inside the pause. These markers keep it per-article.
_REQUEST_REFUSED_MARKERS = ("request blocked", "flagged", "content_policy", "prohibited_content")


def provider_failed(status: int, message: str) -> bool:
    """OpenRouter's 5xx around an upstream provider's error ("Provider returned error").
    2026-12-15 14:29-15:25 UTC every extraction call got one: Google AI Studio answered 403
    "account flagged" for the shared account. Every endpoint of the extract model is Google's,
    so allow_fallbacks had nowhere else to go; only another model can take the call."""
    return status >= 500 and "provider returned error" in message.lower()


def request_refused(status: int, message: str) -> bool:
    """A 403 that refuses this request's content rather than the account's access."""
    text = message.lower()
    return status == 403 and any(m in text for m in _REQUEST_REFUSED_MARKERS)


async def respect_cooldown() -> None:
    """Wait out a quota pause before any model call — the chat client's and the decisions client's."""
    wait = _cooldown_until - time.monotonic()
    if wait > 0:
        await asyncio.sleep(wait)


def start_cooldown(status: int, message: str = "", model: str | None = None) -> None:
    """Pause model calls when a provider rejects for a billing/quota reason.
    Shared by the chat client and the decisions client: the credits are one
    account, so a 402 on either is a 402 on both. A 429 with a model named
    pauses that model only."""
    global _cooldown_until
    if status not in QUOTA_STATUS or request_refused(status, message):
        return
    pause = _WEEKLY_COOLDOWN_SECONDS if "weekly" in message.lower() else _COOLDOWN_SECONDS
    if status == 429 and model:
        _model_cooldown_until[model] = time.monotonic() + pause
    else:
        _cooldown_until = time.monotonic() + pause
    logger.warning("llm_quota_cooldown", status=status, pause_s=pause, model=model)


def model_cooldown_remaining(model: str) -> float:
    return max(0.0, _model_cooldown_until.get(model, 0.0) - time.monotonic())


async def _respect_model_cooldown(model: str) -> None:
    wait = model_cooldown_remaining(model)
    if wait > 0:
        await asyncio.sleep(wait)


_respect_cooldown = respect_cooldown  # patched by tests/test_reasoning_control.py and test_schema_echo.py


def _maybe_start_cooldown(error: Exception, model: str | None = None) -> None:
    if isinstance(error, APIStatusError):
        start_cooldown(error.status_code, str(error), model)


def get_llm() -> AsyncOpenAI:
    global _client
    if _client is None:
        settings = get_settings()
        if settings.llm_provider == "openrouter":
            base_url = settings.openrouter_base_url
            api_key = settings.openrouter_api_key or "missing-openrouter-key"
            # Optional attribution shown on the OpenRouter dashboard.
            headers = {"HTTP-Referer": settings.prism_web_url, "X-Title": "Prism"}
        else:  # ollama fallback
            base_url = settings.ollama_base_url
            api_key = settings.ollama_api_key or "ollama"
            headers = None
        # EXPLICIT TIMEOUT. The client default is 600s, and a hung call holds an
        # enrichment concurrency slot for all of it. With 12 slots and a stream
        # batch of 12, a handful of slow calls stalls the whole batch — which is
        # what a cold-start measurement on 2026-09-03 showed: the relevance gate
        # approved ~6,000 items/hour while enrichment consumed ~180, a 33x gap
        # that grew the queue ~5,800/hour and never drained.
        #
        # 90s is well past a normal extract (a few seconds) and well short of the
        # batch stall. A call that exceeds it raises, the message stays pending on
        # the stream and is redelivered, so the work is retried rather than lost.
        _client = AsyncOpenAI(
            base_url=base_url, api_key=api_key, default_headers=headers,
            timeout=LLM_TIMEOUT_SECONDS, max_retries=1,
        )
    return _client


# No thinking aloud: the ceiling is spent on the answer. For the stages whose
# output is a JSON record of the article, not a judgement. Measured 2026-09-17
# on one gate call: qwen3.7-plus 758 output tokens (690 of them reasoning,
# 13.3s) by default, 64 tokens and 2.0s with this; qwen3.7-flash 743 -> 51;
# gemini-3.1-flash-lite reasons nothing either way.
REASONING_OFF: dict[str, Any] = {"enabled": False}
# These OpenRouter endpoints reject `enabled: false`. Sending the known-good
# minimal setting on the first request avoids one paid-stage round trip and one
# noisy 400 for every gate/classify/extract call. Unknown models still use the
# defensive 400 fallback below.
_MANDATORY_REASONING_MODELS = frozenset({
    "google/gemini-3.5-flash",
    "z-ai/glm-5.3-flash",
})


# Providers that cache only what a request marks. Gemini's implicit cache kept
# about half of extraction's fixed prefix (2,450 of 4,380 tokens, whatever the
# traffic); the same prefix marked was read whole from cache on 20 of 20 calls
# and a call fell from $0.00069 to $0.00046 (2026-09-29, gemini-3.1-flash-lite
# on AI Studio flex). OpenRouter honours the mark on one system message only —
# it folds them into Gemini's single systemInstruction — so the prompt's own
# system messages and the schema travel as ONE message. Z.AI, Together and the
# other GLM hosts cache a repeated prefix on their own.
_MARKED_CACHE_MODELS = ("google/", "anthropic/")


def _cached_prefix(model: str, system_messages: list[dict[str, Any]], *, private: bool = False) -> dict[str, Any]:
    """Everything before the first variable token, as one system message. Never
    marked on a private call: a reader's words are not left in a provider cache."""
    text = "\n\n".join(m["content"] for m in system_messages)
    if model.startswith(_MARKED_CACHE_MODELS) and not private:
        return {"role": "system", "content": [{"type": "text", "text": text, "cache_control": {"type": "ephemeral"}}]}
    return {"role": "system", "content": text}


def reasoning_payload(model: str, reasoning: dict[str, Any]) -> dict[str, Any]:
    """The `reasoning` body for this model: "off" becomes "minimal" where off is refused."""
    if reasoning == REASONING_OFF and model in _MANDATORY_REASONING_MODELS:
        return {"effort": "minimal"}
    return reasoning


_reasoning_payload = reasoning_payload

# A reader's own words (an Ask question, and the guard that reads it) go only to
# providers that neither retain nor train on them. Measured 2026-09-24 on the
# three models that see reader text (qwen3.7-plus, glm-5.3-flash,
# gemini-3.1-flash-lite): each still answers, Plus and the guard keep their
# provider, free Ask stays on the same providers at the same median latency.
# Pipeline calls read published news and do not need it.
PRIVATE_PROVIDERS: dict[str, Any] = {"data_collection": "deny"}


async def _structured_chat[T: BaseModel](
    *,
    model: str,
    messages: list[dict[str, str]],
    output_model: type[T],
    trace_name: str,
    metadata: dict[str, Any] | None = None,
    langfuse_prompt: Any = None,
    temperature: float | None = None,
    max_tokens: int = 8192,
    max_retries: int = 2,
    prune_fields: set[str] | None = None,
    reasoning: dict[str, Any] | None = None,
    private: bool = False,
    providers: list[str] | None = None,
    runaway_guard: str = "off",
) -> T:
    """Chat completion constrained to a JSON schema, validated into a Pydantic model.

    Belt and braces: the schema is embedded in the prompt (providers like
    Ollama Cloud don't reliably enforce response_format json_schema — models
    were observed inventing field names) AND passed as response_format for
    providers that do enforce it. Parsing tolerates markdown fences; a retry
    feeds the validation error back to the model, except an echoed schema (the
    correction alone) and, under runaway_guard="on", the first reply cut at the
    output cap (the same messages again).

    runaway_guard (off | shadow | on, T-012-b) is opt-in per call: shadow and on
    log `structured_output_length_cut` for a reply cut at max_tokens; on retries
    the first such cut without quoting the broken output back.

    prune_fields drops optional properties from the schema shown to the model
    (across the top level and every $def) so it doesn't spend output tokens
    generating fields the caller discards. Only pass fields that have a default
    on the model — validation still fills them in.

    reasoning is OpenRouter's control over thinking tokens, which on most
    providers share max_tokens and are billed. A structured extraction gains
    nothing from a model thinking aloud first: pass REASONING_OFF and the
    ceiling is spent on the JSON. A model that marks reasoning mandatory
    rejects "off" and gets the smallest effort instead, so the choice never
    costs an article.

    private routes the request only to providers that neither retain nor train
    on it (PRIVATE_PROVIDERS): pass it whenever a reader's own words are in it.

    providers pins the OpenRouter endpoints to try, in order, falling back to
    the default routing if all of them fail. It exists for caching: a provider
    caches a prompt prefix per endpoint, and a model served from eight endpoints
    (Gemini: Vertex global/EU/US, AI Studio, each standard/flex/priority) rarely
    lands on a warm one — production extraction hit the cache on 1 of 55 calls
    until it was pinned (2026-09-27).
    """
    client = get_llm()
    schema = output_model.model_json_schema()
    if prune_fields:
        _prune_schema_props(schema, prune_fields)
    schema_msg = {
        "role": "system",
        "content": (
            "Respond with a single JSON object only — no prose, no markdown fences. "
            "It must match this JSON Schema exactly (use these exact property names; "
            "include every required property):\n" + json.dumps(schema)
        ),
    }
    # The schema goes right after the prompt's own system messages, BEFORE the
    # article. Everything in front of the first variable token is identical on
    # every call, so the provider can cache it: measured on 40 live articles
    # (2026-09-27, extraction on gemini-3.1-flash-lite) the ~8,000-token prefix
    # was served from cache on 32 of 40 calls and a call fell from $0.00298 to
    # $0.00175, with identical validity, headlines, entities and verbatim
    # quotes. Appended after the article (as it was) the prefix ended at the
    # article and nothing was cached. Dropping this in-prompt copy in favour
    # of response_format alone was tried the same day and LOST: the prefix got
    # too short to cache and the call cost $0.00226.
    first_variable = next((i for i, m in enumerate(messages) if m.get("role") != "system"), len(messages))
    kwargs: dict[str, Any] = {
        "model": model,
        "messages": [_cached_prefix(model, [*messages[:first_variable], schema_msg], private=private), *messages[first_variable:]],
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": output_model.__name__, "schema": schema},
        },
        "max_tokens": max_tokens,  # headroom so a large nested JSON isn't truncated mid-string
        "name": trace_name,
        "metadata": metadata or {},
    }
    if langfuse_prompt is not None:
        kwargs["langfuse_prompt"] = langfuse_prompt
    if temperature is not None:
        kwargs["temperature"] = temperature
    if get_settings().llm_provider == "openrouter":
        # usage.include: OpenRouter returns the call's cost and cached tokens,
        # which the spend ledger (common/spend.py) records per stage.
        body: dict[str, Any] = {"usage": {"include": True}}
        if reasoning is not None:
            body["reasoning"] = _reasoning_payload(model, reasoning)
        routing: dict[str, Any] = {}
        if providers:
            routing = {"order": providers, "allow_fallbacks": True}
        if private:
            routing = {**routing, **PRIVATE_PROVIDERS}
        if routing:
            body["provider"] = routing
        if body:
            kwargs["extra_body"] = body

    last_err: Exception | None = None
    retried_clean = False
    for attempt in range(max_retries):
        await _respect_cooldown()
        await _respect_model_cooldown(kwargs["model"])
        try:
            response = await client.chat.completions.create(**kwargs)
        except APIStatusError as e:
            if e.status_code == 400 and "extra_body" in kwargs and "reasoning" in str(e).lower():
                # A model that marks reasoning mandatory (glm-5.3-flash, gpt-5-nano)
                # rejects "off"; it accepts the smallest effort, which measured at
                # ~40-70 output tokens against 230-460 with the default.
                logger.info("reasoning_control_rejected", model=model, trace=trace_name)
                kwargs["extra_body"] = {**kwargs["extra_body"], "reasoning": {"effort": "minimal"}}
                response = await client.chat.completions.create(**kwargs)
            else:
                if request_refused(e.status_code, str(e)):
                    if _swap_to_fallback(kwargs, reasoning, trace_name):
                        continue
                    raise LlmContentBlocked(f"{kwargs['model']} refused: {str(e)[:200]}") from e
                if provider_failed(e.status_code, str(e)) and _swap_to_fallback(
                    kwargs, reasoning, trace_name, event="llm_provider_error_fallback", error=str(e)[:300],
                ):
                    continue
                if provider_failed(e.status_code, str(e)):
                    raise LlmProviderError(f"{kwargs['model']}: {str(e)[:300]}") from e
                _maybe_start_cooldown(e, kwargs["model"])
                if e.status_code in QUOTA_STATUS:
                    raise LlmQuotaError(f"llm quota exhausted ({e.status_code})") from e
                raise
        except Exception as e:
            _maybe_start_cooldown(e, kwargs["model"])
            raise
        await spend.record_response(response, trace_name, kwargs["model"], source=kwargs["metadata"].get("source_slug"))
        choices = response.choices or []
        if not choices:
            # OpenRouter occasionally returns a syntactically valid completion
            # envelope with `choices: null`. It is the same provider failure as
            # an empty choice, not a permanent article/schema error. Keeping it a
            # ConnectionError lets the stream retry instead of dead-lettering.
            if _blocked_error(response):
                if _swap_to_fallback(kwargs, reasoning, trace_name):
                    continue
                raise LlmContentBlocked(f"{kwargs['model']} refused the request on content policy")
            last_err = LlmEmptyResponse("empty response (no choices)")
            logger.warning(
                "llm_empty_response",
                attempt=attempt + 1,
                trace=trace_name,
                finish_reason="missing_choices",
                model=kwargs["model"],
                # OpenRouter puts the upstream failure (429, 502, moderation) in
                # an `error` object beside the null choices; without it a burst
                # of these is indistinguishable from a dead model.
                error=str((getattr(response, "model_extra", None) or {}).get("error"))[:300],
            )
            await asyncio.sleep(2)
            continue
        choice = choices[0]
        content = choice.message.content or ""
        if not content.strip():
            # OpenRouter reports the refusal either on the choice or beside it.
            if _blocked_error(choice) or _blocked_error(response):
                if _swap_to_fallback(kwargs, reasoning, trace_name):
                    continue
                raise LlmContentBlocked(f"{kwargs['model']} refused the request on content policy")
            # Not a parse failure: the provider gave nothing. Try once more
            # after a beat, then hand the message back to the stream.
            last_err = LlmEmptyResponse(f"empty response (finish_reason={choice.finish_reason})")
            err = (getattr(choice, "model_extra", None) or {}).get("error") or (getattr(response, "model_extra", None) or {}).get("error")
            logger.warning(
                "llm_empty_response", attempt=attempt + 1, trace=trace_name, finish_reason=choice.finish_reason,
                model=kwargs["model"], error=str(err)[:300],
            )
            await asyncio.sleep(2)
            continue
        try:
            parsed = _parse_json_loose(content)
        except Exception as e:
            parsed, e_parse = None, e
        else:
            e_parse = None

        # The single most common failure (50 of 129 observed in production): the
        # model returns the SCHEMA WE SENT rather than an instance of it. The
        # generic path handles that badly twice over — it reports the symptom
        # ("shared: Field required") instead of the cause, and it appends the
        # echoed schema back into the conversation, so the retry sees the schema
        # one more time and tends to echo it again. Name it instead, and do not
        # quote it back.
        if parsed is not None and _looks_like_json_schema(parsed):
            last_err = ValueError("model returned the JSON Schema instead of an instance of it")
            logger.warning(
                "structured_output_schema_echoed",
                attempt=attempt + 1,
                max_retries=max_retries,
                trace=trace_name,
            )
            kwargs["messages"] = [
                *kwargs["messages"],
                {
                    "role": "user",
                    "content": (
                        "You returned the JSON Schema itself. Do not repeat the schema. "
                        "Return a single JSON object that is an INSTANCE of it: real values "
                        "for this article, no '$defs', no 'properties', no 'type' metadata."
                    ),
                },
            ]
            continue

        try:
            return output_model.model_validate(parsed if e_parse is None else _parse_json_loose(content))
        except Exception as e:  # invalid JSON or schema mismatch
            last_err = e
            logger.warning(
                "structured_output_parse_failed",
                attempt=attempt + 1,
                max_retries=max_retries,
                trace=trace_name,
                error=str(e)[:300],
                finish_reason=choice.finish_reason,
            )
            # Cut at the output cap (a runaway: whitespace escapes until max_tokens,
            # T-012-b). Quoting it back teaches the model nothing and is paid as input,
            # so on "on" the first cut is retried clean; a second one is fed back.
            if choice.finish_reason == "length" and runaway_guard != "off":
                clean = runaway_guard == "on" and not retried_clean
                logger.warning(
                    "structured_output_length_cut",
                    mode=runaway_guard,
                    attempt=attempt + 1,
                    trace=trace_name,
                    model=kwargs["model"],
                    output_tokens=spend.usage_of(response)[2],
                    feedback_chars=0 if clean else min(len(content), 2000),
                    whitespace_escapes=sum(content.count(s) for s in ("\\u0009", "\\t", "\\n")),
                    # each escape holds exactly one backslash
                    trailing_whitespace_run=_TRAILING_WS_ESCAPES.search(content).group().count("\\"),
                )
                if clean:
                    retried_clean = True
                    continue
            # Feed the failure back so the retry can correct field names/shape.
            kwargs["messages"] = [
                *kwargs["messages"],
                {"role": "assistant", "content": content[:2000]},
                {
                    "role": "user",
                    "content": f"That JSON failed validation: {e}. "
                    "Return a corrected JSON object matching the schema exactly.",
                },
            ]
    if isinstance(last_err, LlmEmptyResponse):
        raise last_err
    raise ValueError(f"structured_chat failed after {max_retries} attempts: {last_err}")


async def structured_chat[T: BaseModel](**kwargs: Any) -> T:
    """`_structured_chat` under one deadline for the whole call. A TimeoutError
    is transient to the stream consumers (the message is redelivered), so a
    hung provider costs LLM_DEADLINE_SECONDS of one slot, never more."""
    try:
        async with asyncio.timeout(LLM_DEADLINE_SECONDS):
            return await _structured_chat(**kwargs)
    except TimeoutError:
        logger.warning("llm_deadline_exceeded", trace=kwargs.get("trace_name"), model=kwargs.get("model"),
                       deadline_s=LLM_DEADLINE_SECONDS)
        raise


def _swap_to_fallback(
    kwargs: dict[str, Any], reasoning: dict[str, Any] | None, trace_name: str,
    event: str = "llm_content_blocked_fallback", **log: Any,
) -> bool:
    """Re-aim a blocked or provider-failed request at prism_model_fallback, once.
    False when there is no fallback or the request is already on it."""
    fallback = get_settings().prism_model_fallback
    if not fallback or kwargs["model"] == fallback:
        return False
    logger.info(event, trace=trace_name, blocked_model=kwargs["model"], model=fallback, **log)
    kwargs["model"] = fallback
    if reasoning is not None and get_settings().llm_provider == "openrouter":
        kwargs["extra_body"] = {**kwargs.get("extra_body", {}), "reasoning": _reasoning_payload(fallback, reasoning)}
    return True


def _looks_like_json_schema(obj: Any) -> bool:
    """True when `obj` is the schema rather than an instance of it.

    Keyed on markers that a real extraction cannot carry: `$defs` and `$schema`
    are schema-only, and a top-level `properties` dict alongside `type: "object"`
    is the shape of a schema node. An ArticleExtraction instance has none of them.
    """
    if not isinstance(obj, dict):
        return False
    if "$defs" in obj or "$schema" in obj:
        return True
    return obj.get("type") == "object" and isinstance(obj.get("properties"), dict)


def _prune_schema_props(schema: dict[str, Any], fields: set[str]) -> None:
    """Remove named properties from every object node in a JSON Schema, incl.
    the $defs pydantic emits for nested models. Mutates in place. A $def nothing
    references any more (ExtractedImpact once `impacts` is gone) is deleted too,
    to a fixed point: it sits in the cached prefix as tokens paid on every call
    and describes a shape the model is no longer asked for."""
    defs = schema.get("$defs") or {}
    for node in [schema, *defs.values()]:
        props = node.get("properties")
        if isinstance(props, dict):
            for f in fields:
                props.pop(f, None)
        req = node.get("required")
        if isinstance(req, list):
            node["required"] = [r for r in req if r not in fields]

    def referenced(name: str) -> bool:
        rest = ({k: v for k, v in schema.items() if k != "$defs"}, {k: v for k, v in defs.items() if k != name})
        return f'"#/$defs/{name}"' in json.dumps(rest)

    while orphans := [name for name in defs if not referenced(name)]:
        for name in orphans:
            del defs[name]


def _parse_json_loose(content: str) -> Any:
    """Parse model output as JSON, tolerating markdown fences and prose."""
    text = content.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text
        text = text.rsplit("```", 1)[0].strip()
    def _braces() -> Any:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return pg_safe(json.loads(text[start : end + 1]))
        raise ValueError("no JSON object in model output")

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        return _braces()
    # A BARE SCALAR IS NOT AN INSTANCE OF A MODEL, and returning one here short-
    # circuits the brace scan below. Observed live: the extract model answered
    # `-8.039215789473683` and `-1e-05` — a stray sentiment value with the object
    # nowhere in sight — and pydantic then reported "Input should be a valid
    # dictionary", which reads like a schema mismatch rather than "the model did
    # not answer". Falling through lets an object embedded in prose still be
    # found, and where there is none the error names the real problem.
    if not isinstance(parsed, dict):
        try:
            return _braces()
        except Exception:
            raise ValueError(
                f"model returned a bare {type(parsed).__name__}, not a JSON object"
            ) from None
    return pg_safe(parsed)


_LONE_SURROGATE = re.compile(r"[\ud800-\udfff]")
# The whitespace escapes a runaway ends on (as text, not control characters).
_TRAILING_WS_ESCAPES = re.compile(r"(?:\\u0009|\\t|\\n)*\Z")


def pg_safe(value: Any) -> Any:
    """A copy with what PostgreSQL text/JSONB refuses removed: NUL and lone
    surrogates (U+D800–U+DFFF).

    JSON permits ``\\u0000`` and an unpaired ``\\ud800`` in strings; PostgreSQL
    does not. Models have emitted NUL inside summaries and entity names, and a
    fetched page's JSON-LD can carry either, dead-lettering the item at commit
    time after it was paid for. Every other character is preserved.
    """
    if isinstance(value, str):
        return _LONE_SURROGATE.sub("", value.replace("\x00", ""))
    if isinstance(value, list):
        return [pg_safe(item) for item in value]
    if isinstance(value, dict):
        return {key: pg_safe(item) for key, item in value.items()}
    return value


async def plain_chat(
    *,
    model: str,
    messages: list[dict[str, str]],
    trace_name: str,
    metadata: dict[str, Any] | None = None,
    langfuse_prompt: Any = None,
) -> str:
    client = get_llm()
    kwargs: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "name": trace_name,
        "metadata": metadata or {},
    }
    if langfuse_prompt is not None:
        kwargs["langfuse_prompt"] = langfuse_prompt
    await _respect_cooldown()
    await _respect_model_cooldown(model)
    try:
        response = await client.chat.completions.create(**kwargs)
    except Exception as e:
        _maybe_start_cooldown(e)
        raise
    return response.choices[0].message.content or ""
