"""What do the four new extraction fields (identifiers, figures, place, form) cost? Measured, not guessed.

Three arms run the production extraction call on the same articles:

  base   dev 2d8e2e1's schema and prompt, exactly as the model was sent them (a committed
         snapshot in tools/bench_extract_facts_base/: CI clones shallow, so no `git show`)
  off    today's schema and prompt with the four fields pruned (PRISM_EXTRACT_FACTS=off)
  on     today's schema and prompt with them shown (PRISM_EXTRACT_FACTS=on)
  base2  base again under another name: the noise floor of the served fields (entities, quotes,
         dates). It sends base's request byte for byte, so it runs in its own pass after every other
         arm has finished (back to back, the second call could read the whole article from cache)
         and the report prints no cost ratio for it.

Warm-up calls run on a fixed article outside the sample (its text is this docstring), so no measured
call reads a cache its own warm-up filled. A call cut off (Ctrl-C, a cancelled task) is written as
"interrupted": it counts against the budget, runs again on resume and is left out of the report. The
budget reserves the ceiling for every attempt a call in flight may make (extract_call_limits()'s
max_retries). After a hard kill (kill -9), read the provider's
activity page before resuming, because calls in flight were paid and never written.

Same model, provider pin, REASONING_OFF and text slice as enrichment/consumer.py, and its
extract_call_limits() (cap, retries, runaway guard): `run` refuses unless PRISM_RUNAWAY_GUARD=on, so
every arm is measured through the call path production uses once the guard is on (T-012-b).
The model is prism_model_extract only: production sends sports, entertainment, health and science
to prism_model_extract_light, which the bench does not measure. Every attempt's tokens, cached tokens, cost, provider and served model are kept, as is the
validated output, so the report (and the label sheet) can be replayed after enrichment/facts.py
changes without paying again.

  uv run python -m tools.bench_extract_facts sample --per-language 5
        (the TOTAL per language in the folder, not an increment: three sittings are 10, then 20, then 30)
  uv run python -m tools.bench_extract_facts run --arms base on --per-language 5 --budget 0.10
        (--budget caps the whole folder: calls from earlier runs count against it)
  uv run python -m tools.bench_extract_facts report

Files live in ~/prism-bench/extract-facts/ (outside the worktree: archiving a workspace deletes
.cache/ and .context/): articles.jsonl from `sample`, calls.jsonl from `run`, appended and
resumable. The sample is what the enabled feeds carried in one hour, ungated, with blocked
outlets absent — not a random draw from the corpus. articles.jsonl holds the article's own words
and calls.jsonl the model's raw output, a sensitive identifier included: both stay there, outside
the repository. The report shows such a value as "[refused]"; tools/gold_extract_facts writes it
into none of sheet.csv, key.json, audit.csv or the gold file.
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import functools
import hashlib
import itertools
import json
import math
import subprocess
import sys
import time
from collections import Counter, deque
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import feedparser
import httpx
from sqlalchemy import text as sql
from sqlalchemy.exc import ProgrammingError

from common import spend
from common.config import get_settings
from common.db import session_scope
from common.llm import REASONING_OFF, _prune_schema_props, structured_chat
from common.observability import _load_fallback, _LocalPrompt
from enrichment.consumer import MAX_EXTRACT_CHARS, extract_call_limits
from enrichment.fulltext import retrieve_fulltext
from enrichment.schemas import FACT_FIELDS, ArticleExtraction
from ingestion.rss import _client, _entry_datetime, _strip_html

DEFAULT_DIR = Path.home() / "prism-bench" / "extract-facts"
BASE_DIR = Path(__file__).parent / "bench_extract_facts_base"
TRACE = "bench-extract-facts"
CEILING_USD = 0.01
WARMUP_TRIES = 3
SMALL_N = 30  # below this a share is printed as "k of n"
RESAMPLES = 2000
SEED = 7
BIASES = "ungated (the relevance gate never saw these), one hour's news, blocked outlets absent"

# Outside every sample: `run` never measures it, the report and the label sheet never see it.
WARMUP_ARTICLE = {"id": "warmup", "url": "", "source": "bench", "language": "en", "title": "bench warm-up",
                  "published_at": None, "text": __doc__, "stratum": "warmup"}

_BASE_SCHEMA = json.loads((BASE_DIR / "schema.json").read_text(encoding="utf-8"))


class _BaseExtraction(ArticleExtraction):
    """Validates as today's ArticleExtraction; shows the model 2d8e2e1's schema."""

    @classmethod
    def model_json_schema(cls, *args: Any, **kwargs: Any) -> dict[str, Any]:
        return copy.deepcopy(_BASE_SCHEMA)


_BaseExtraction.__name__ = "ArticleExtraction"  # the response_format name production sent

_TODAY_PROMPT = _LocalPrompt("extract-shared", _load_fallback("extract-shared", "chat"), "chat")
# (output model, prompt, prune_fields) — prune sets explicit, never read off PRISM_EXTRACT_FACTS.
ARMS: dict[str, tuple[type[ArticleExtraction], _LocalPrompt, set[str] | None]] = {
    "base": (_BaseExtraction, _LocalPrompt("extract-shared", json.loads((BASE_DIR / "extract-shared.json").read_text(encoding="utf-8")), "chat"), None),
    "off": (ArticleExtraction, _TODAY_PROMPT, {"impacts", *FACT_FIELDS}),
    "on": (ArticleExtraction, _TODAY_PROMPT, {"impacts"}),
}
ARMS["base2"] = ARMS["base"]  # the same call under another name: base's own run-to-run noise floor


@functools.cache
def prefix_sha(arm: str) -> str:
    """sha1 of the arm's system instructions and json.dumps(schema), as structured_chat sends them."""
    output_model, prompt, prune = ARMS[arm]
    messages = prompt.compile(title="", source="", published_at="", text="")
    system = "\n\n".join(m["content"] for m in itertools.takewhile(lambda m: m["role"] == "system", messages))
    schema = output_model.model_json_schema()
    if prune:
        _prune_schema_props(schema, prune)
    return hashlib.sha1((system + json.dumps(schema)).encode()).hexdigest()


def git_rev() -> str:
    try:
        out = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=Path(__file__).parent, capture_output=True,
                             text=True, check=True, timeout=10)
        return out.stdout.strip() or "unknown"
    except Exception:  # noqa: BLE001 — provenance is best effort, never a reason not to run
        return "unknown"


def _read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    rows = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            raise SystemExit(f"{path}:{n}: not valid JSON — a run was cut off while writing; remove or repair "
                             "that line (it may be a paid call)") from None
    return rows


def _append(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def article_id(url: str) -> str:
    return hashlib.sha1(url.encode()).hexdigest()


# --- sample ------------------------------------------------------------------


async def _feed_entries(client: httpx.AsyncClient, url: str) -> list[dict]:
    """A feed's entries, newest first; [] when it cannot be read (a blocked outlet stays absent)."""
    try:
        response = await client.get(url)
        response.raise_for_status()
    except Exception as e:  # noqa: BLE001 — a dead feed is one of the stated biases
        print(f"  ! {url}: {type(e).__name__}", file=sys.stderr)
        return []
    parsed = await asyncio.to_thread(feedparser.parse, response.text)
    entries = [
        {"url": e.get("link"), "title": e.get("title", "(untitled)"), "body": _strip_html(e.get("summary", "")) or None,
         "published_at": _entry_datetime(e)}
        for e in parsed.entries if e.get("link")
    ]
    oldest = datetime.min.replace(tzinfo=UTC)
    return sorted(entries, key=lambda e: e["published_at"] or oldest, reverse=True)


def pick(entries_by_slug: dict[str, list[dict]], language_of: dict[str, str], per_language: int,
         have: Counter, seen: set[str], languages: list[str] | None = None) -> list[tuple[str, str, dict]]:
    """(slug, language, entry): newest first, round-robin across a language's outlets until
    `per_language` (counting the `have` already sampled); an id in `seen` is never picked twice."""
    queues: dict[str, list[tuple[str, deque]]] = {}
    for slug, entries in entries_by_slug.items():
        lang = language_of.get(slug)
        if lang and (not languages or lang in languages):
            queues.setdefault(lang, []).append((slug, deque(entries)))
    seen = set(seen)
    picked = []
    for lang, outlets in queues.items():
        need = per_language - have[lang]
        while need > 0 and any(q for _, q in outlets):
            for slug, q in outlets:
                while need > 0 and q:
                    entry = q.popleft()
                    if article_id(entry["url"]) not in seen:
                        seen.add(article_id(entry["url"]))
                        picked.append((slug, lang, entry))
                        need -= 1
                        break
    return picked


async def article_row(url: str, source: str, language: str, title: str | None, body: str | None,
                      published_at: Any, stratum: str, group: str | None = None) -> dict:
    """Text as enrichment/consumer.py prepares it (same title fallback, no word floor);
    `text` is exactly the slice the model sees."""
    text, tier, _, meta = await retrieve_fulltext(url, body, title)
    if not text:
        text, tier = title or "", "title"
    if published_at is None and meta:
        published_at = meta.get("published")
    sliced = text[:MAX_EXTRACT_CHARS]
    return {
        "id": article_id(url), "url": url, "source": source, "language": language, "title": title or "",
        "published_at": str(published_at) if published_at else None, "tier": tier, "words": len(text.split()),
        "text": sliced, "text_sha256": hashlib.sha256(sliced.encode()).hexdigest(), "stratum": stratum, "group": group,
    }


def _url_lines(path: Path) -> list[tuple[str, str, str | None]]:
    out = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        parts = [p.strip() for p in line.split("\t")]
        if not parts[0] or parts[0].startswith("#"):
            continue
        if len(parts) < 2 or not parts[1]:
            raise SystemExit(f"{path}:{n}: expected url<TAB>language<TAB>group (group optional)")
        out.append((parts[0], parts[1], parts[2] if len(parts) > 2 and parts[2] else None))
    return out


async def _feeds() -> list[tuple[str, str, str | None]]:
    """(slug, url, language) of every enabled feed. The registry is the `sources` table of
    the database this workspace points at (T-015), so the sample is that table's outlets:
    a database without the feeds gives no article, and `sample` says so."""
    try:
        async with session_scope() as session:
            rows = await session.execute(
                sql("SELECT slug, url, language FROM sources WHERE enabled AND source_type = 'rss' ORDER BY slug"))
            return [tuple(r) for r in rows.all()]
    except ProgrammingError as e:  # a table from before T-015 has no url column
        raise SystemExit(f"  this database's `sources` table is behind dev (uv run alembic upgrade head): {e.orig}") from e


async def sample(per_language: int, languages: list[str] | None, urls: Path | None, out_dir: Path) -> int:
    path = out_dir / "articles.jsonl"
    existing = _read(path)
    seen = {r["id"] for r in existing}
    have = Counter(r["language"] for r in existing if r["stratum"] == "feeds")
    feeds = [f for f in await _feeds() if not languages or f[2] in languages]
    if not feeds:
        print("  no enabled rss source in this database's `sources` table: only --urls can be sampled")
    language_of = {slug: language for slug, _, language in feeds}
    async with _client() as client:  # the collector's own: a feed url from the table never reaches a private address
        fetched = await asyncio.gather(*(_feed_entries(client, url) for _, url, _ in feeds))
    picked = pick(dict(zip([f[0] for f in feeds], fetched, strict=True)), language_of, per_language, have, seen, languages)
    jobs = [article_row(e["url"], slug, lang, e["title"], e["body"], e["published_at"], "feeds") for slug, lang, e in picked]
    seen |= {article_id(e["url"]) for _, _, e in picked}
    for url, lang, group in _url_lines(urls) if urls else []:
        if article_id(url) not in seen:
            seen.add(article_id(url))  # a link given twice, or one a feed gave, is one row and one call
            jobs.append(article_row(url, urlsplit(url).hostname or "", lang, None, None, None, "urls", group))
    results = await asyncio.gather(*jobs, return_exceptions=True)
    errors = [r for r in results if isinstance(r, BaseException)]
    rows = [r for r in results if not isinstance(r, BaseException) and r["words"]]
    if errors:
        print(f"  {len(errors)} articles raised and are left out; first: {type(errors[0]).__name__}: {errors[0]}")
    if empty := len(results) - len(errors) - len(rows):
        print(f"  {empty} articles with no text (the fetch failed) are left out: never paid for")
    _append(path, rows)
    print(f"  {len(rows)} new articles -> {path}; by language {dict(Counter(r['language'] for r in rows))}")
    added = Counter(r["language"] for r in rows if r["stratum"] == "feeds")
    for lang in sorted(have | added):
        print(f"  {lang}: had {have[lang]}, added {added[lang]}, total {have[lang] + added[lang]}")
    print(f"  biases: {BIASES}")
    return 0


# --- run -----------------------------------------------------------------------

_ATTEMPTS: ContextVar[list[dict]] = ContextVar("bench_attempts")


async def _capture(response: Any, stage: str, model: str, **_: Any) -> None:  # **_: record_response grows keywords (source=)
    """Stands in for spend.record_response: one row per attempt, no Redis, no ledger entry."""
    prompt, cached, output, cost = spend.usage_of(response)
    choices = getattr(response, "choices", None) or []
    _ATTEMPTS.get().append({
        "prompt_tokens": prompt, "cached_tokens": cached, "output_tokens": output, "cost": cost,
        "provider": (getattr(response, "model_extra", None) or {}).get("provider"),
        "served_model": getattr(response, "model", None) or model,
        "finish_reason": choices[0].finish_reason if choices else None,
        # A refusal that is not Gemini's (Claude, OpenAI) arrives as an empty answer or a schema failure:
        # these two are how tools/bakeoff_extract tells it from a broken reply after the run is paid.
        "native_finish_reason": (getattr(choices[0], "model_extra", None) or {}).get("native_finish_reason") if choices else None,
        "refusal": bool(getattr(getattr(choices[0], "message", None), "refusal", None)) if choices else False,
    })


@contextmanager
def captured_usage():
    real = spend.record_response
    spend.record_response = _capture
    try:
        yield
    finally:
        spend.record_response = real


def interrupted(row: dict) -> bool:
    """Cut off mid-call: counted against the budget, run again on resume, left out of the report."""
    return (row.get("error") or "").startswith("interrupted:")


def charged(row: dict, ceiling: float) -> float:
    """What a call counts against the budget: a raised or timed-out call, an ok call with no
    attempt recorded, and an attempt with no reported cost, at the ceiling."""
    known = sum(a["cost"] if a["cost"] is not None else ceiling for a in row["attempts"])
    return known if row["ok"] and row["attempts"] else max(ceiling, known)


@dataclass
class Runner:
    path: Path
    model: str
    providers: list[str] | None
    budget: float
    ceiling: float = CEILING_USD
    spent: float = 0.0
    in_flight: int = 0
    stopped: bool = False
    skipped: Counter = field(default_factory=Counter)
    rev: str = ""

    def __post_init__(self) -> None:
        self.rev = git_rev()
        # The budget is for the folder, not the invocation: every earlier run's calls count.
        self.spent += sum(charged(r, self.ceiling) for r in _read(self.path))

    async def call(self, arm: str, article: dict, warmup: bool = False) -> dict | None:
        """One paid call, or None when the budget forbids starting it (and every one after). A call
        cut off (Ctrl-C, a cancelled task) is still written and counted, ok=False, before the
        interruption goes on: its attempts may already be paid for."""
        limits = extract_call_limits()
        # Each call in flight, this one included, may still make every attempt its retries allow, each up to the ceiling.
        if self.stopped or self.spent + (self.in_flight + 1) * self.ceiling * limits["max_retries"] > self.budget:
            self.stopped = True
            self.skipped[arm] += 1
            return None
        self.in_flight += 1
        attempts: list[dict] = []
        t0 = time.monotonic()

        def record(output: dict | None, error: str | None) -> dict:
            row = {
                "article": article["id"], "language": article["language"], "stratum": article["stratum"],
                "arm": arm, "model": self.model, "providers": self.providers, "warmup": warmup,
                "ok": output is not None, "error": error, "secs": round(time.monotonic() - t0, 2),
                "attempts": attempts, "output": output, "at": datetime.now(UTC).isoformat(timespec="seconds"),
                "rev": self.rev, "prefix_sha": prefix_sha(arm), "runaway_guard": limits["runaway_guard"],
            }
            self.spent += charged(row, self.ceiling)
            _append(self.path, [row])
            return row

        try:
            output, error = await self._extract(arm, article, attempts, limits)
        except BaseException as e:
            try:
                record(None, f"interrupted: {type(e).__name__}")
            except BaseException as lost:  # noqa: BLE001 — the interruption, not this, must go on
                print(f"  ! a paid call could not be recorded ({arm}, {article['id']}): {type(lost).__name__}: {lost}; "
                      "read the provider's activity page before resuming", file=sys.stderr)
            raise e
        finally:
            self.in_flight -= 1
        return record(output, error)

    async def _extract(self, arm: str, article: dict, attempts: list[dict],
                       limits: dict) -> tuple[dict | None, str | None]:
        """(validated output, None) or (None, the error); every attempt lands in `attempts`."""
        output_model, prompt, prune = ARMS[arm]
        _ATTEMPTS.set(attempts)
        output, error = None, None
        try:
            extraction = await structured_chat(
                model=self.model,
                messages=prompt.compile(title=article["title"], source=article["source"],
                                        published_at=str(article["published_at"] or "unknown"), text=article["text"]),
                output_model=output_model, trace_name=TRACE, reasoning=REASONING_OFF,
                providers=self.providers, prune_fields=prune, **limits,
            )
            output = extraction.model_dump(mode="json")
        except Exception as e:  # noqa: BLE001 — the failure IS the measurement
            error = f"{type(e).__name__}: {str(e)[:200]}"
        return output, error

    async def warm(self, arms: list[str], article: dict) -> None:
        """Each arm on one article until an attempt reads from cache (at most WARMUP_TRIES), `on`
        first; the first `on` call failing aborts — the provider refuses the larger schema."""
        for arm in sorted(arms, key=lambda a: a != "on"):
            for i in range(WARMUP_TRIES):
                row = await self.call(arm, article, warmup=True)
                if row is None:
                    return
                if arm == "on" and i == 0 and not row["ok"]:
                    raise SystemExit(f"the first `on` call failed, aborting: {row['error']}")
                if any(a["cached_tokens"] > 0 for a in row["attempts"]):
                    break


def select(articles: list[dict], per_language: int | None, languages: list[str] | None,
           strata: list[str] | None) -> list[dict]:
    taken: Counter = Counter()
    out = []
    for a in articles:
        key = (a["stratum"], a["language"])
        if (languages and a["language"] not in languages) or (strata and a["stratum"] not in strata):
            continue
        if per_language and taken[key] >= per_language:
            continue
        taken[key] += 1
        out.append(a)
    return out


def plan(articles: list[dict], arms: list[str], done: set[tuple[str, str]]) -> list[tuple[dict, list[str]]]:
    """Each article's arms still to run, order rotated by its index; `urls` articles run `on` only."""
    work = []
    for i, a in enumerate(articles):
        mine = [x for x in arms if x == "on"] if a["stratum"] == "urls" else list(arms)
        if not mine:
            continue
        k = i % len(mine)
        todo = [x for x in mine[k:] + mine[:k] if (a["id"], x) not in done]
        if todo:
            work.append((a, todo))
    return work


async def execute(runner: Runner, articles: list[dict], arms: list[str], concurrency: int) -> None:
    """Every arm but base2 (an article's arms back to back, articles concurrent); then base2 alone."""
    done = {(r["article"], r["arm"]) for r in _read(runner.path) if not r.get("warmup") and not interrupted(r)}
    first = plan(articles, [x for x in arms if x != "base2"], done)
    then = plan(articles, [x for x in arms if x == "base2"], done)
    print(f"  {len(first)} articles to run, then {len(then)} for base2; {len(done)} (article, arm) already in "
          f"{runner.path.name} are skipped")
    if not (first or then):
        return
    gate = asyncio.Semaphore(concurrency)

    async def one(article: dict, todo: list[str]) -> None:
        async with gate:
            for arm in todo:
                await runner.call(arm, article)

    warm = [x for x in arms if any(x in todo for _, todo in first + then)]
    if "base" in warm:  # base2 shares base's prefix: warming base warms it
        warm = [x for x in warm if x != "base2"]
    with captured_usage():
        await runner.warm(warm, WARMUP_ARTICLE)
        await asyncio.gather(*(one(a, todo) for a, todo in first))
        await asyncio.gather(*(one(a, todo) for a, todo in then))


async def run(args: argparse.Namespace) -> int:
    settings = get_settings()
    if settings.llm_provider == "openrouter" and not settings.openrouter_api_key:
        print("  OPENROUTER_API_KEY is empty: no model can be called from this workspace.")
        return 2
    if settings.prism_runaway_guard != "on":
        print("  PRISM_RUNAWAY_GUARD is not `on`: the bench measures the guarded call path only (T-012-b). "
              "Run again with PRISM_RUNAWAY_GUARD=on.")
        return 2
    if settings.prism_model_extract_light != settings.prism_model_extract:
        print(f"  production sends sports, entertainment, health and science to {settings.prism_model_extract_light}; "
              f"this bench uses prism_model_extract ({settings.prism_model_extract}) only")
    articles = select(_read(args.dir / "articles.jsonl"), args.per_language, args.languages, args.stratum)
    providers = [p.strip() for p in settings.prism_extract_providers.split(",") if p.strip()] or None
    runner = Runner(args.dir / "calls.jsonl", settings.prism_model_extract, providers, args.budget, args.ceiling)
    await execute(runner, articles, args.arms, args.concurrency)
    print(f"  spent (counted) USD {runner.spent:.4f} of {args.budget}")
    if runner.skipped:
        print(f"  budget reached: skipped {dict(runner.skipped)} calls")
    return 0


def _positive(value: str) -> float:
    """A finite USD amount above 0: nan, inf or a negative budget would remove the cap."""
    if not math.isfinite(x := float(value)) or x <= 0:
        raise argparse.ArgumentTypeError(f"{value} is not a finite number above 0")
    return x


def _count(value: str) -> int:
    """A whole number above 0: --concurrency 0 waits forever after the paid warm-up calls."""
    if (n := int(value)) < 1:
        raise argparse.ArgumentTypeError(f"{value} is not a whole number above 0")
    return n


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sample")
    s.add_argument("--per-language", type=int, required=True,
                   help="the TOTAL per language in the folder's feeds sample, not an increment: three sittings "
                        "are 10, then 20, then 30")
    s.add_argument("--languages", nargs="+")
    s.add_argument("--urls", type=Path, help="lines of url<TAB>language<TAB>group (group optional)")
    r = sub.add_parser("run")
    r.add_argument("--arms", nargs="+", choices=list(ARMS), required=True)
    r.add_argument("--per-language", type=int)
    r.add_argument("--languages", nargs="+")
    r.add_argument("--stratum", nargs="+", choices=["feeds", "urls"])
    r.add_argument("--budget", type=_positive, required=True, help="USD for everything in --dir, earlier runs included; a hard stop")
    r.add_argument("--ceiling", type=_positive, default=CEILING_USD, help="USD a failed or unpriced call counts at")
    r.add_argument("--concurrency", type=_count, default=4)
    rep = sub.add_parser("report")
    for p in (s, r, rep):
        p.add_argument("--dir", type=Path, default=DEFAULT_DIR)
    a = ap.parse_args()
    if a.cmd == "sample":
        return asyncio.run(sample(a.per_language, a.languages, a.urls, a.dir))
    if a.cmd == "run":
        return asyncio.run(run(a))
    from tools.bench_extract_facts_report import report  # here: the report imports this module

    return report(a.dir)


if __name__ == "__main__":
    sys.exit(main())
