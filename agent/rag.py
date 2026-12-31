"""Per-story grounded Q&A (docs/AGENT.md).

Retrieval space = the event's member articles' text, chunked and embedded
per question (the members whose gist is nearest the question, then the
newest; capped; nothing is stored), plus the structured projection. Answers cite sources inline as [n]; cited article
ids are recorded on agent_messages.cited_source_ids. If the grounding set
lacks the answer, the agent says so instead of guessing.
"""

import json
import re
import uuid
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass
from itertools import zip_longest

import numpy as np
from pydantic import ValidationError
from sqlalchemy import RowMapping, text
from sqlalchemy.exc import DBAPIError

from agent.structure import TailSplitter
from api.schemas import PROJECTION_NOT_SERVED, EventProjection
from common import spend
from common.config import get_settings
from common.db import QUERY_CANCELED, session_scope, sqlstate_in_chain
from common.embeddings import embed_query, embed_texts
from common.lenses import PAID_LENS_FIELDS
from common.llm import PRIVATE_PROVIDERS, REASONING_OFF, get_llm, reasoning_payload
from common.logging import get_logger
from common.models import AgentMessage, AgentSession
from common.moderation import REFUSAL, guard_question
from common.observability import fetch_prompt
from common.quota import READER_LENS
from common.text import chunk_text

logger = get_logger(__name__)

_DATA_TAGS = re.compile(r"</?\s*(sources|structured)\s*>", re.IGNORECASE)


def _neutralise_tags(text: str) -> str:
    """An article cannot close the data block it is quoted inside."""
    return _DATA_TAGS.sub(lambda m: m.group(0).replace("<", "‹").replace(">", "›"), text)

TOP_K = 8
# Plus reads the whole story: every development's reports, not this event's
# alone (docs/archive/PLAN-LAUNCH.md §2.3) — "every quote by X across this story", "what
# changed over the week". Twice the chunks, because the set is many times wider.
TOP_K_STORY = 16
# Passages embedded per question: = TOP_K_STORY so no answer loses a slot.
# ~133 ms each locally (~2.1 s), ~3x on Railway (~6 s).
MAX_ASK_PASSAGES = 16
# Passages per embed call: the model lock is released between calls, so a
# search query waits for at most one slice (~0.5 s locally), not the whole Ask.
EMBED_SLICE = 4
# The story-wide member query's bound (T-091): the largest served story (12,661 member
# articles) read in 9.6 s cold. Past it Ask answers from this development, and says so first.
STORY_MEMBERS_TIMEOUT = "4s"
NARROWED_NOTE = (
    "I couldn't search all of this story's reports in time just now, "
    "so this answer draws on this development's reports only.\n\n"
)


class StoryOutOfTime(Exception):
    """The story-wide member query ran past STORY_MEMBERS_TIMEOUT."""


@dataclass
class GroundingChunk:
    number: int
    article_id: uuid.UUID
    source_name: str
    url: str | None
    text: str


async def retrieve_grounding(
    event_id: uuid.UUID, question: str, *, story_wide: bool = False
) -> tuple[list[GroundingChunk], dict, str]:
    """Top-K passages from the event's member articles + structured projection.

    `story_wide` widens the article set to every event in this event's
    judge-built story (correlation/stories.py; a shadow story is not served).
    An event with no story membership reads as itself, so a Plus reader never
    gets LESS than a free one."""
    top_k = TOP_K_STORY if story_wide else TOP_K
    # The gist is embedded with the same model and prefix as the question (enrichment/consumer.py).
    query_vec = await embed_query(question)
    vector_literal = "[" + ",".join(f"{v:.6f}" for v in query_vec) + "]"

    async with session_scope() as session:
        if story_wide:
            rows = await _bounded_member_rows(session, event_id, vector_literal, limit=top_k)
        else:
            rows = await _member_rows(session, event_id, vector_literal, story_wide=False, limit=top_k)
        event_row = None if rows is None else (
            await session.execute(
                text("SELECT title, projection FROM events WHERE id = :eid"),
                {"eid": str(event_id)},
            )
        ).mappings().first()
    if rows is None:
        # Raised outside the scope: inside, the cancel in its context would be counted as a timeout error.
        raise StoryOutOfTime

    stored = (event_row or {}).get("projection") or {}
    projection = {k: v for k, v in stored.items() if k not in PROJECTION_NOT_SERVED}
    title = (event_row or {}).get("title") or ""
    return await _ranked_passages(rows, query_vec, top_k), projection, title


async def _bounded_member_rows(
    session, event_id: uuid.UUID, vector_literal: str, *, limit: int
) -> Sequence[RowMapping] | None:
    """The story-wide members under STORY_MEMBERS_TIMEOUT; None when it fires. In a savepoint,
    so a cancel rolls back with the setting and the transaction lives on; on success the
    setting holds to the end of the transaction (the event-row lookup after it)."""
    try:
        async with session.begin_nested():
            await session.execute(
                text("SELECT set_config('statement_timeout', :t, true)"), {"t": STORY_MEMBERS_TIMEOUT}
            )
            return await _member_rows(session, event_id, vector_literal, story_wide=True, limit=limit)
    except DBAPIError as exc:
        # pg_cancel_backend is 57014 too: a cancel by hand is somebody's decision, not slowness.
        if not (sqlstate_in_chain(exc, {QUERY_CANCELED}) and "statement timeout" in str(exc)):
            raise
        return None


async def _member_rows(
    session, event_id: uuid.UUID, vector_literal: str, *, story_wide: bool, limit: int
) -> Sequence[RowMapping]:
    """The members with text, nearest gist to the question first, then the newest."""
    scope = (
        """em.event_id IN (
            SELECT :eid
            UNION
            SELECT se2.event_id FROM story_events se1
            JOIN stories st ON st.id = se1.story_id AND st.status <> 'shadow'
            JOIN story_events se2 ON se2.story_id = se1.story_id
            WHERE se1.event_id = :eid
        )"""
        if story_wide
        else "em.event_id = :eid"
    )
    result = await session.execute(
        text(
            f"""
            SELECT a.id AS article_id, a.clean_text, s.name AS source_name, ri.url
            FROM articles a
            JOIN raw_items ri ON ri.id = a.raw_item_id
            JOIN sources s ON s.id = ri.source_id
            WHERE a.id IN (SELECT em.article_id FROM event_memberships em WHERE {scope})
              -- word_count is written with clean_text (len(text.split())): no text is read to filter.
              AND a.word_count > 0
            ORDER BY a.gist_embedding <=> CAST(:vec AS vector) NULLS LAST,
                     ri.published_at DESC NULLS LAST, a.id
            LIMIT :n
            """
        ),
        {"eid": str(event_id), "n": limit, "vec": vector_literal},
    )
    return result.mappings().all()


async def _ranked_passages(rows: Sequence[RowMapping], query: list[float], top_k: int) -> list[GroundingChunk]:
    """Chunk the articles, take passages round-robin (first of each, then
    second…) up to the cap so one long report cannot fill it, embed them, and
    keep the top_k by cosine."""
    per_article = [[(row, p) for p in chunk_text(row["clean_text"])] for row in rows]
    passages = [x for turn in zip_longest(*per_article) for x in turn if x is not None][:MAX_ASK_PASSAGES]
    if not passages:
        return []
    texts = [p for _, p in passages]
    vectors = []
    for i in range(0, len(texts), EMBED_SLICE):
        vectors += await embed_texts(texts[i : i + EMBED_SLICE])
    vectors, query_vec = np.asarray(vectors), np.asarray(query)
    denom = np.linalg.norm(vectors, axis=1) * np.linalg.norm(query_vec)
    # A zero vector scores 0, not NaN (NaN would sort anywhere).
    scores = np.divide(vectors @ query_vec, denom, out=np.zeros(len(texts)), where=denom > 0)
    order = sorted(range(len(passages)), key=lambda i: -scores[i])[:top_k]
    chunks = []
    for n, i in enumerate(order):
        row, passage = passages[i]
        chunks.append(GroundingChunk(n + 1, row["article_id"], row["source_name"], row["url"], passage))
    return chunks


# Explicitly opt fields into Ask. New projection keys are private by default.
_READER_FIELDS = {
    "coverage", "source_count", "role_interests", "event_type", "source_slugs",
    "headlines", "languages", "latest_published_at", "analysed_members",
}


def _prompt_projection(projection: dict, plan: str) -> dict:
    """Apply this turn's access even on a narrower retrieval after a timeout."""
    allowed = {READER_LENS}
    fields = _READER_FIELDS.copy()
    if plan == "plus":
        allowed.update(PAID_LENS_FIELDS)
        fields.update(PAID_LENS_FIELDS.values())
    visible = {k: v for k, v in projection.items() if k in fields}
    for key in ("lens_briefs", "lens_points", "lens_cites"):
        values = projection.get(key)
        if isinstance(values, dict):
            visible[key] = {k: v for k, v in values.items() if k in allowed}
    # Keep the record schema's nested allowlists too. Malformed stored data
    # must never fall back to the raw projection.
    try:
        return EventProjection.model_validate(visible).model_dump()
    except ValidationError:
        return {}


async def answer_stream(
    *,
    event_id: uuid.UUID,
    session_id: uuid.UUID,
    question: str,
    plan: str = "free",
) -> AsyncIterator[dict]:
    """Yield SSE-ready events: {type: token|citations|done|error, ...}.

    `plan` picks the model: Plus gets prism_model_agent; free and anonymous get
    prism_model_agent_free, which answers the same grounded prompt at about a
    sixth of the cost (BUSINESS-MODEL.md §4). Citations and refusals are the
    same contract on both."""
    # Guardrail: reject explicit/harmful/injection/spam before spending the agent.
    guard = await guard_question(question)
    if not guard.allowed:
        async for event in _decline(session_id, question, REFUSAL):
            yield event
        return

    # A Plus reader never gets less than a free one: past the bound, this development's
    # reports answer, and the reader is told so before anything else (not an error).
    note = ""
    try:
        chunks, projection, title = await retrieve_grounding(event_id, question, story_wide=plan == "plus")
    except StoryOutOfTime:
        logger.info("ask_story_out_of_time", event_id=str(event_id))
        note = NARROWED_NOTE
        chunks, projection, title = await retrieve_grounding(event_id, question)

    if not chunks:
        where = "development" if note else "story"
        refusal = f"This {where} has no retrievable sources yet, so I can't answer grounded questions about it."
        async for event in _decline(session_id, question, note + refusal):
            yield event
        return

    # The sources and the projection ride in the reader's turn between
    # <sources>/<structured> tags, framed by the system rules as data that is
    # never an instruction (audit C1: they were spliced into the system role,
    # where a hostile article read as one of the rules). An article that
    # contains the closing tag itself would end the data block early, so the
    # tags are neutralised in the text before it goes in.
    sources_block = "\n\n".join(
        f"[{c.number}] ({c.source_name}) {_neutralise_tags(c.text)}" for c in chunks
    )
    prompt = fetch_prompt("agent-qa")
    messages = prompt.compile(
        event_title=_neutralise_tags(title),
        structured=_neutralise_tags(json.dumps(_prompt_projection(projection, plan), default=str)[:3000]),
        sources=sources_block,
        question=question,
    )

    settings = get_settings()
    client = get_llm()
    full_text = note
    if note:
        yield {"type": "token", "text": note}
    # The prose streams; the JSON tail after `===` is held back and delivered
    # whole (agent/structure.py). `full_text` is the prose only.
    splitter = TailSplitter()
    try:
        model = settings.prism_model_agent if plan == "plus" else settings.prism_model_agent_free
        response = await client.chat.completions.create(
            model=model,
            messages=messages,
            stream=True,
            # An answer is a paragraph with citations; the provider's default
            # ceiling was reserved against the balance on every question.
            max_tokens=3000,
            # Thinking shares max_tokens. glm-5.3-flash spent 2,224 of the 3,000
            # thinking on "who is involved and what did they say?" and 7 of 50
            # eval answers came back EMPTY (tools/eval_ask.py, 2026-09-20).
            # Off where allowed, minimal where mandatory.
            # The question is the reader's own words: providers that neither
            # retain nor train on it only (common/llm.PRIVATE_PROVIDERS).
            extra_body={
                "reasoning": reasoning_payload(model, REASONING_OFF),
                # The final chunk then carries the answer's usage and cost (common/spend).
                **({"provider": PRIVATE_PROVIDERS, "usage": {"include": True}} if settings.llm_provider == "openrouter" else {}),
            },
            name="agent-qa",
            metadata={
                "stage": "agent",
                "event_id": str(event_id),
                "langfuse_session_id": str(session_id),
            },
        )
        usage_part = None
        async for part in response:
            if getattr(part, "usage", None) is not None:
                usage_part = part
            delta = part.choices[0].delta.content if part.choices else None
            if delta:
                for out in splitter.feed(delta):
                    full_text += out
                    yield {"type": "token", "text": out}
        rest = splitter.flush()
        if rest:
            full_text += rest
            yield {"type": "token", "text": rest}
        if usage_part is not None:
            await spend.record_response(usage_part, "agent-qa", model)
    except Exception:
        logger.exception("agent_completion_failed", event_id=str(event_id))
        yield {"type": "error", "message": "The agent is unavailable right now. Please retry."}
        return

    structure = splitter.structure()
    # A table row's citations count as much as the prose's: the reader sees them.
    marks = full_text + "".join(r.n for r in (structure.rows if structure else []))
    cited = _extract_citations(marks, chunks)
    await _persist_turn(session_id, question, full_text, [c.article_id for c in cited])
    if structure:
        yield {"type": "structure", **structure.model_dump()}
    # One entry per ARTICLE (the source list), carrying every chunk number the
    # answer used for it, so a [3] that is the same report as [1] still opens it.
    numbers = _numbers_by_article(marks, chunks)
    yield {
        "type": "citations",
        "citations": [
            {
                "number": c.number,
                "numbers": numbers.get(c.article_id, [c.number]),
                "article_id": str(c.article_id),
                "source_name": c.source_name,
                "url": c.url,
            }
            for c in cited
        ],
    }
    yield {"type": "done"}


async def _decline(session_id: uuid.UUID, question: str, answer: str) -> AsyncIterator[dict]:
    """An answer that cites nothing: recorded as the turn, streamed as one token."""
    await _persist_turn(session_id, question, answer, [])
    yield {"type": "token", "text": answer}
    yield {"type": "citations", "citations": []}
    yield {"type": "done"}


def _numbers_by_article(answer: str, chunks: list[GroundingChunk]) -> dict[uuid.UUID, list[int]]:
    """Every referenced chunk number, grouped under its article."""
    referenced = {int(n) for n in re.findall(r"\[(\d{1,2})\]", answer)}
    out: dict[uuid.UUID, list[int]] = {}
    for c in chunks:
        if c.number in referenced:
            out.setdefault(c.article_id, []).append(c.number)
    return out


def _extract_citations(answer: str, chunks: list[GroundingChunk]) -> list[GroundingChunk]:
    referenced = {int(n) for n in re.findall(r"\[(\d{1,2})\]", answer)}
    by_number = {c.number: c for c in chunks}
    seen_articles: set[uuid.UUID] = set()
    out: list[GroundingChunk] = []
    for n in sorted(referenced):
        chunk = by_number.get(n)
        if chunk and chunk.article_id not in seen_articles:
            seen_articles.add(chunk.article_id)
            out.append(chunk)
    return out


async def _persist_turn(
    session_id: uuid.UUID, question: str, answer: str, cited_article_ids: list[uuid.UUID]
) -> None:
    async with session_scope() as session:
        session.add(AgentMessage(session_id=session_id, role="user", content=question))
        session.add(
            AgentMessage(
                session_id=session_id,
                role="assistant",
                content=answer,
                cited_source_ids=cited_article_ids or None,
            )
        )


async def ensure_session(
    event_id: uuid.UUID,
    session_id: uuid.UUID | None,
    user_ref: str | None = None,
) -> uuid.UUID:
    """Resume this event's agent session, or open one.

    `user_ref` was hardcoded to the string 'default' for every session ever
    created, so Ask usage could not be attributed to anyone — which makes
    per-user metering impossible and is a stated prerequisite for charging for
    it. NULL now means genuinely anonymous, which is a different fact from
    'default' and can be told apart from it in the existing rows.
    """
    async with session_scope() as session:
        if session_id is not None:
            # Serialize sign-in claims until commit. A competing reader sees
            # the winning owner before deciding which session to meter.
            existing = await session.get(AgentSession, session_id, with_for_update=True)
            if existing is not None and existing.event_id == event_id:
                if existing.user_ref == user_ref:
                    return session_id
                if existing.user_ref is None and user_ref:
                    existing.user_ref = user_ref
                    return session_id
        new_session = AgentSession(event_id=event_id, user_ref=user_ref)
        session.add(new_session)
        await session.flush()
        return new_session.id
