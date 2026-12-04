"""What do the four new extraction fields (identifiers, figures, place, form) cost? Measured, not guessed.

Three arms run the production extraction call on the same articles:

  base   dev 2d8e2e1's schema and prompt, exactly as the model was sent them (a committed
         snapshot in tools/bench_extract_facts_base/: CI clones shallow, so no `git show`)
  off    today's schema and prompt with the four fields pruned (PRISM_EXTRACT_FACTS=off)
  on     today's schema and prompt with them shown (PRISM_EXTRACT_FACTS=on)

Same model, provider pin, max_tokens, REASONING_OFF and text slice as enrichment/consumer.py.
The model is prism_model_extract only: production sends sports, entertainment, health and science
to prism_model_extract_light, which the bench does not measure. Every attempt's tokens, cached tokens, cost, provider and served model are kept, as is the
validated output, so the report (and the label sheet) can be replayed after enrichment/facts.py
changes without paying again.

  uv run python -m tools.bench_extract_facts sample --per-language 5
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
import hashlib
import itertools
import json
import math
import os
import random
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

from common import spend
from common.config import get_settings
from common.llm import REASONING_OFF, structured_chat
from common.observability import _load_fallback, _LocalPrompt
from enrichment import facts
from enrichment.claims import verify_claims
from enrichment.consumer import MAX_EXTRACT_CHARS
from enrichment.fulltext import retrieve_fulltext
from enrichment.schemas import (
    ARTICLE_FORMS,
    EVENT_TYPES,
    FACT_FIELDS,
    FIGURE_BOUNDS,
    IDENTIFIER_KINDS,
    ArticleExtraction,
    SharedExtraction,
)
from ingestion.rss import FEEDS, USER_AGENT, _entry_datetime, _strip_html
from ingestion.seed import SOURCES
from tools.bakeoff_extract import slugs

DEFAULT_DIR = Path.home() / "prism-bench" / "extract-facts"
BASE_DIR = Path(__file__).parent / "bench_extract_facts_base"
TRACE = "bench-extract-facts"
MAX_TOKENS = 6000  # enrichment/consumer.py
CEILING_USD = 0.01
WARMUP_TRIES = 3
SMALL_N = 30  # below this a share is printed as "k of n"
RESAMPLES = 2000
SEED = 7
BIASES = "ungated (the relevance gate never saw these), one hour's news, blocked outlets absent"

_BASE_SCHEMA = json.loads((BASE_DIR / "schema.json").read_text())


class _BaseExtraction(ArticleExtraction):
    """Validates as today's ArticleExtraction; shows the model 2d8e2e1's schema."""

    @classmethod
    def model_json_schema(cls, *args: Any, **kwargs: Any) -> dict[str, Any]:
        return copy.deepcopy(_BASE_SCHEMA)


_BaseExtraction.__name__ = "ArticleExtraction"  # the response_format name production sent

_TODAY_PROMPT = _LocalPrompt("extract-shared", _load_fallback("extract-shared", "chat"), "chat")
# (output model, prompt, prune_fields) — prune sets explicit, never read off PRISM_EXTRACT_FACTS.
ARMS: dict[str, tuple[type[ArticleExtraction], _LocalPrompt, set[str] | None]] = {
    "base": (_BaseExtraction, _LocalPrompt("extract-shared", json.loads((BASE_DIR / "extract-shared.json").read_text()), "chat"), None),
    "off": (ArticleExtraction, _TODAY_PROMPT, {"impacts", *FACT_FIELDS}),
    "on": (ArticleExtraction, _TODAY_PROMPT, {"impacts"}),
}


def _read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    rows = []
    for n, line in enumerate(path.read_text().splitlines(), 1):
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
    with path.open("a") as f:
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
    for n, line in enumerate(path.read_text().splitlines(), 1):
        parts = [p.strip() for p in line.split("\t")]
        if not parts[0] or parts[0].startswith("#"):
            continue
        if len(parts) < 2 or not parts[1]:
            raise SystemExit(f"{path}:{n}: expected url<TAB>language<TAB>group (group optional)")
        out.append((parts[0], parts[1], parts[2] if len(parts) > 2 and parts[2] else None))
    return out


async def sample(per_language: int, languages: list[str] | None, urls: Path | None, out_dir: Path) -> int:
    path = out_dir / "articles.jsonl"
    existing = _read(path)
    seen = {r["id"] for r in existing}
    have = Counter(r["language"] for r in existing if r["stratum"] == "feeds")
    language_of = {s["slug"]: s["language"] for s in SOURCES}
    feeds = [f for f in FEEDS if f.enabled and (not languages or language_of.get(f.slug) in languages)]
    async with httpx.AsyncClient(timeout=60, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as client:
        fetched = await asyncio.gather(*(_feed_entries(client, f.url) for f in feeds))
    picked = pick(dict(zip([f.slug for f in feeds], fetched, strict=True)), language_of, per_language, have, seen, languages)
    jobs = [article_row(e["url"], slug, lang, e["title"], e["body"], e["published_at"], "feeds") for slug, lang, e in picked]
    for url, lang, group in _url_lines(urls) if urls else []:
        if article_id(url) not in seen:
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
    print(f"  biases: {BIASES}")
    return 0


# --- run -----------------------------------------------------------------------

_ATTEMPTS: ContextVar[list[dict]] = ContextVar("bench_attempts")


async def _capture(response: Any, stage: str, model: str) -> None:
    """Stands in for spend.record_response: one row per attempt, no Redis, no ledger entry."""
    prompt, cached, output, cost = spend.usage_of(response)
    choices = getattr(response, "choices", None) or []
    _ATTEMPTS.get().append({
        "prompt_tokens": prompt, "cached_tokens": cached, "output_tokens": output, "cost": cost,
        "provider": (getattr(response, "model_extra", None) or {}).get("provider"),
        "served_model": getattr(response, "model", None) or model,
        "finish_reason": choices[0].finish_reason if choices else None,
    })


@contextmanager
def captured_usage():
    real = spend.record_response
    spend.record_response = _capture
    try:
        yield
    finally:
        spend.record_response = real


def charged(row: dict, ceiling: float) -> float:
    """What a call counts against the budget: a raised or timed-out call, and an attempt
    with no reported cost, at the ceiling."""
    known = sum(a["cost"] if a["cost"] is not None else ceiling for a in row["attempts"])
    return known if row["ok"] else max(ceiling, known)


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

    def __post_init__(self) -> None:
        # The budget is for the folder, not the invocation: every earlier run's calls count.
        self.spent += sum(charged(r, self.ceiling) for r in _read(self.path))

    async def call(self, arm: str, article: dict, warmup: bool = False) -> dict | None:
        """One paid call, or None when the budget forbids starting it (and every one after). A call
        cut off (Ctrl-C, a cancelled task) is still written and counted, ok=False, before the
        interruption goes on: its attempts may already be paid for."""
        if self.stopped or self.spent + self.in_flight * self.ceiling >= self.budget:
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
                "attempts": attempts, "output": output,
            }
            self.spent += charged(row, self.ceiling)
            _append(self.path, [row])
            return row

        try:
            output, error = await self._extract(arm, article, attempts)
        except BaseException as e:
            record(None, f"interrupted: {type(e).__name__}")
            raise
        finally:
            self.in_flight -= 1
        return record(output, error)

    async def _extract(self, arm: str, article: dict, attempts: list[dict]) -> tuple[dict | None, str | None]:
        """(validated output, None) or (None, the error); every attempt lands in `attempts`."""
        output_model, prompt, prune = ARMS[arm]
        _ATTEMPTS.set(attempts)
        output, error = None, None
        try:
            extraction = await structured_chat(
                model=self.model,
                messages=prompt.compile(title=article["title"], source=article["source"],
                                        published_at=str(article["published_at"] or "unknown"), text=article["text"]),
                output_model=output_model, trace_name=TRACE, max_tokens=MAX_TOKENS, reasoning=REASONING_OFF,
                providers=self.providers, prune_fields=prune,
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
    done = {(r["article"], r["arm"]) for r in _read(runner.path) if not r.get("warmup")}
    work = plan(articles, arms, done)
    print(f"  {len(work)} articles to run; {len(done)} (article, arm) already in {runner.path.name} are skipped")
    if not work:
        return
    gate = asyncio.Semaphore(concurrency)

    async def one(article: dict, todo: list[str]) -> None:
        async with gate:
            for arm in todo:
                await runner.call(arm, article)

    with captured_usage():
        await runner.warm([x for x in arms if any(x in todo for _, todo in work)], work[0][0])
        await asyncio.gather(*(one(a, todo) for a, todo in work))


async def run(args: argparse.Namespace) -> int:
    settings = get_settings()
    if settings.llm_provider == "openrouter" and not settings.openrouter_api_key:
        print("  OPENROUTER_API_KEY is empty: no model can be called from this workspace.")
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


# --- report --------------------------------------------------------------------


def share(k: int, n: int) -> str:
    if n == 0:
        return "0 of 0"
    return f"{k} of {n}" if n < SMALL_N else f"{k / n:.0%} (n={n})"


def pctl(values: list[float], q: float) -> float | None:
    """Nearest-rank percentile."""
    if not values:
        return None
    s = sorted(values)
    return s[max(0, math.ceil(q * len(s)) - 1)]


def _unpriced(row: dict) -> bool:
    """An attempt reported no cost: the row is left out of every cost figure, never counted as 0."""
    return any(a["cost"] is None for a in row["attempts"])


def _cost(row: dict) -> float:
    return sum(a["cost"] for a in row["attempts"])


def _unpriced_note(k: int) -> str:
    return f"  unpriced left out: {k}" if k else ""


def _scopes(rows: list[dict]) -> list[tuple[str, list[dict]]]:
    return [("all", rows), *((lang, [r for r in rows if r["language"] == lang])
                             for lang in sorted({r["language"] for r in rows}))]


def _by_arm(rows: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in rows:
        out.setdefault(r["arm"], []).append(r)
    return dict(sorted(out.items()))


def _calls_table(calls: list[dict]) -> None:
    print("\n  CALLS (failures by error class; retried = more than one attempt)")
    for scope, rows in _scopes(calls):
        for arm, rs in _by_arm(rows).items():
            n = len(rs)
            fails = Counter((r["error"] or "").split(":")[0] for r in rs if not r["ok"])
            retried = sum(len(r["attempts"]) > 1 for r in rs)
            length = sum(any(a["finish_reason"] == "length" for a in r["attempts"]) for r in rs)
            providers = Counter(a["provider"] for r in rs for a in r["attempts"])
            models = Counter(a["served_model"] for r in rs for a in r["attempts"])
            print(f"  {scope:4} {arm:4} calls {n}  failed {share(sum(fails.values()), n)} {dict(fails)}  "
                  f"retried {share(retried, n)}  length {share(length, n)}  providers {dict(providers)}  models {dict(models)}")


def _tokens_table(calls: list[dict]) -> None:
    print("\n  TOKENS p50 / p95 / p99 (prompt, cached: first attempt; output, cost: all attempts summed)")
    for scope, rows in _scopes(calls):
        for arm, rs in _by_arm(rows).items():
            paid = [r for r in rs if r["attempts"]]
            columns = {
                "prompt": [r["attempts"][0]["prompt_tokens"] for r in paid],
                "cached": [r["attempts"][0]["cached_tokens"] for r in paid],
                "output": [sum(a["output_tokens"] for a in r["attempts"]) for r in paid],
                "cost": [_cost(r) for r in paid if not _unpriced(r)],
            }
            cells = "  ".join(f"{k} {pctl(v, .5)} / {pctl(v, .95)} / {pctl(v, .99)}" for k, v in columns.items())
            print(f"  {scope:4} {arm:4} n={len(paid)}  {cells}{_unpriced_note(sum(map(_unpriced, paid)))}")


def modal_cached(rows: list[dict]) -> int:
    hits = Counter(r["attempts"][0]["cached_tokens"] for r in rows if r["attempts"] and r["attempts"][0]["cached_tokens"] > 0)
    return hits.most_common(1)[0][0] if hits else 0


def cache_counts(rows: list[dict], modal: int) -> Counter:
    """First attempts only: full (at least the arm's modal non-zero cached_tokens), partial, zero."""
    out: Counter = Counter()
    for r in rows:
        if r["attempts"]:
            c = r["attempts"][0]["cached_tokens"]
            out["zero" if c == 0 else "full" if c >= modal else "partial"] += 1
    return out


def _cache_table(calls: list[dict]) -> None:
    print("\n  CACHE (first attempts; full = the arm's modal non-zero cached_tokens)")
    modal = {arm: modal_cached(rs) for arm, rs in _by_arm(calls).items()}
    for scope, rows in _scopes(calls):
        for arm, rs in _by_arm(rows).items():
            c = cache_counts(rs, modal[arm])
            n = sum(c.values())
            print(f"  {scope:4} {arm:4} modal {modal[arm]}  full {share(c['full'], n)}  "
                  f"partial {share(c['partial'], n)}  zero {share(c['zero'], n)}")


def _pure(row: dict) -> bool:
    """Every attempt served by the requested model, at a pinned provider, with a reported cost."""
    pins = {p.split("/")[0] for p in row.get("providers") or []}
    # ponytail: OpenRouter names a provider ("Google AI Studio") where the pin is a slug ("google-ai-studio/flex").
    return all(
        (a["served_model"] or "").startswith(row["model"]) and a["cost"] is not None
        and (not pins or (a["provider"] or "").lower().replace(" ", "-") in pins)
        for a in row["attempts"]
    )


def paired(calls: list[dict], arm: str, ref: str = "base") -> dict:
    """sum(arm cost) / sum(ref cost) over articles that succeeded in both, leaving out any served
    off the requested model or provider; bootstrap-by-article 95% interval."""
    by = {(r["article"], r["arm"]): r for r in calls}
    pairs, left_out, failed_either = [], 0, 0
    for article in sorted({r["article"] for r in calls if r["arm"] == arm}):
        x, y = by.get((article, arm)), by.get((article, ref))
        if not (x and y):
            continue
        if not (x["ok"] and y["ok"]):
            failed_either += 1
            continue
        if not (_pure(x) and _pure(y)):
            left_out += 1
            continue
        pairs.append((_cost(x), _cost(y)))

    def ratio(ps: list[tuple[float, float]]) -> float:
        den = sum(b for _, b in ps)
        return sum(a for a, _ in ps) / den if den else math.nan

    rng = random.Random(SEED)
    boots = sorted(ratio([rng.choice(pairs) for _ in pairs]) for _ in range(RESAMPLES)) if pairs else []
    lo, hi = (boots[int(0.025 * RESAMPLES)], boots[int(0.975 * RESAMPLES) - 1]) if boots else (None, None)
    return {"ratio": ratio(pairs) if pairs else None, "lo": lo, "hi": hi, "n": len(pairs), "left_out": left_out,
            "failed_either": failed_either}


def _f(v: float | None) -> str:
    return "-" if v is None or math.isnan(v) else f"{v:.3f}"


def _cost_table(calls: list[dict]) -> None:
    print("\n  COST (mean USD per article, ok calls; paired ratio = sum over sum, bootstrap 95%)")
    for scope, rows in _scopes(calls):
        for arm, rs in _by_arm(rows).items():
            ok = [r for r in rs if r["ok"]]
            priced = [_cost(r) for r in ok if not _unpriced(r)]
            mean = f"{sum(priced) / len(priced):.5f}" if priced else "-"
            print(f"  {scope:4} {arm:4} mean {mean} (n={len(priced)}){_unpriced_note(len(ok) - len(priced))}")
        for arm in ("on", "off"):
            p = paired(rows, arm)
            if p["n"] or p["left_out"] or p["failed_either"]:
                print(f"  {scope:4} {arm}/base {_f(p['ratio'])} [{_f(p['lo'])}, {_f(p['hi'])}] "
                      f"(n={p['n']} articles; left out {p['left_out']}: another model or provider, or no cost; "
                      f"failed in either arm {p['failed_either']})")


# --- items ---------------------------------------------------------------------


def _shared_of(row: dict) -> SharedExtraction:
    return ArticleExtraction.model_validate(row["output"]).shared


def _identifier_items(shared: SharedExtraction, folded: tuple[str, ...]) -> list[dict]:
    """verify_facts's walk, reason by position: a repeat of a passing value is `duplicate`,
    a passing value past MAX_IDENTIFIERS is `over_cap`."""
    out, seen, passed = [], set(), 0
    for ident in shared.identifiers:
        value = facts._norm(ident.value).casefold()
        reason = "empty" if not value else "duplicate" if value in seen else facts._identifier_reject(value, folded)
        if reason is None:
            seen.add(value)
            passed += 1
            reason = "over_cap" if passed > facts.MAX_IDENTIFIERS else None
        shown = "[refused]" if reason == "identifier_sensitive" else ident.value  # never written where a person reads
        kind = "other" if reason is None and ident.kind not in IDENTIFIER_KINDS else ident.kind  # as verify_facts stores it
        out.append({"kind": "identifier", "identifier_kind": kind, "value": shown, "kept": reason is None,
                    "reason": reason})
    return out


def _figure_items(shared: SharedExtraction, hay: tuple[str, ...]) -> list[dict]:
    out, passed = [], 0  # verify_facts does not de-duplicate figures
    for fig in shared.figures:
        reason = facts._figure_reject(fig, hay)
        if reason is None:
            passed += 1
            reason = "over_cap" if passed > facts.MAX_FIGURES else None
        if reason is None and fig.bound not in FIGURE_BOUNDS:
            fig = fig.model_copy(update={"bound": None})  # as verify_facts stores it
        out.append({"kind": "figure", **fig.model_dump(mode="json"), "kept": reason is None, "reason": reason})
    return out


def items(call_row: dict, article_row: dict) -> list[dict]:
    """One dict per identifier, figure, place, occurred_at and form in a call's stored output,
    with `kept` and the reject reason enrichment/facts.py gives it. No model call."""
    if not call_row.get("output"):
        return []
    shared = _shared_of(call_row)
    hay = (facts._norm(article_row["title"]), facts._norm(article_row["text"]))
    folded = tuple(h.casefold() for h in hay)
    out = [*_identifier_items(shared, folded), *_figure_items(shared, hay)]
    if shared.place is not None:
        kept = facts._place(shared, folded, Counter())
        out.append({"kind": "place", **(kept or shared.place).model_dump(mode="json"), "kept": kept is not None,
                    "reason": None if kept else "place_not_verbatim"})
    if shared.occurred_at is not None:
        out.append({"kind": "date", "occurred_at": shared.occurred_at, "kept": True, "reason": None})
    if shared.form is not None:
        ok = facts._token(shared.form) in ARTICLE_FORMS
        out.append({"kind": "form", "form": shared.form, "kept": ok, "reason": None if ok else "form_off_list"})
    return out


def _items_table(calls: list[dict], articles: dict[str, dict]) -> None:
    print("\n  FACTS from the `on` arm (proposed, kept, reject reasons)")
    rows = [r for r in calls if r["arm"] == "on" and r["ok"] and r["article"] in articles]
    for scope, rs in _scopes(rows):
        its = [i for r in rs for i in items(r, articles[r["article"]])]
        for kind in ("identifier", "figure", "place"):
            k = [i for i in its if i["kind"] == kind]
            kept = sum(i["kept"] for i in k)
            reasons = Counter(i["reason"] for i in k if not i["kept"])
            print(f"  {scope:4} {kind:10} proposed {len(k)} in {len(rs)} articles  kept {share(kept, len(k))}  {dict(reasons)}")


def _content_table(calls: list[dict], articles: dict[str, dict]) -> None:
    print("\n  EVENT TYPE, ENTITIES, CLAIMS per arm (Jaccard of entity slugs against base; off is the noise floor)")
    for scope, rows in _scopes([r for r in calls if r["ok"] and r["article"] in articles]):
        shared = {(r["article"], r["arm"]): _shared_of(r) for r in rows}
        base = {a: slugs(s.model_dump()["entities"]) for (a, arm), s in shared.items() if arm == "base"}
        for arm, rs in _by_arm(rows).items():
            mine = [(r, shared[(r["article"], arm)]) for r in rs]
            types = [facts._token(s.event_type) for _, s in mine]
            other = sum(t == "other" or t not in EVENT_TYPES for t in types)
            ents = {r["article"]: slugs(s.model_dump()["entities"]) for r, s in mine}
            jacc = [len(e & base[a]) / len(e | base[a]) for a, e in ents.items() if a in base and (e or base[a])]
            proposed = sum(len(s.claims) for _, s in mine)
            kept = sum(len(verify_claims(s.claims, articles[r["article"]]["text"], r["language"])[0]) for r, s in mine)
            jtxt = f"{sum(jacc) / len(jacc):.2f} (n={len(jacc)})" if jacc and arm != "base" else "-"
            print(f"  {scope:4} {arm:4} event_type off-list or other {share(other, len(rs))}  entities/article "
                  f"{sum(map(len, ents.values())) / max(1, len(rs)):.1f} (n={len(rs)})  jaccard vs base {jtxt}  "
                  f"claims kept {share(kept, proposed)}")


def _agreement_table(calls: list[dict], articles: dict[str, dict]) -> None:
    rows = [r for r in calls if r["arm"] == "on" and r["ok"] and articles.get(r["article"], {}).get("group")]
    if not rows:
        return
    groups: dict[str, list[list[dict]]] = {}
    for r in rows:
        figs = [i for i in items(r, articles[r["article"]]) if i["kind"] == "figure" and i["kept"]]
        groups.setdefault(articles[r["article"]]["group"], []).append(figs)
    agree = n = 0
    for reports in groups.values():
        for x, y in itertools.combinations(reports, 2):
            for f, g in itertools.product(x, y):
                if f["quantity"] == g["quantity"]:
                    n += 1
                    agree += f["counts"].strip().casefold() == g["counts"].strip().casefold()
    print(f"\n  URL GROUPS: two reports giving the same quantity agree on `counts` {share(agree, n)} "
          f"({len(groups)} groups)")


def report(out_dir: Path) -> int:
    os.environ["PRISM_EXTRACT_FACTS"] = "on"  # so verify_facts never blanks the four fields
    get_settings.cache_clear()
    articles = {r["id"]: r for r in _read(out_dir / "articles.jsonl")}
    every = _read(out_dir / "calls.jsonl")
    calls = [r for r in every if not r.get("warmup")]
    print(f"  {len(calls)} calls ({len(every) - len(calls)} warm-up calls left out) over {len(articles)} articles")
    if orphans := sum(r["article"] not in articles for r in calls):
        print(f"  {orphans} calls whose article is not in articles.jsonl: counted in calls, tokens, cache and "
              "cost; left out of facts, content and URL groups")
    print(f"  sample biases: {BIASES}; `urls` articles run `on` only")
    for stratum in ("feeds", "urls"):
        rows = [r for r in calls if r["stratum"] == stratum]
        if rows:
            print(f"\n  ===== stratum: {stratum} =====")
            tiers = Counter(a["tier"] for a in articles.values() if a["stratum"] == stratum)
            print(f"  articles by tier {dict(sorted(tiers.items()))}")
            _calls_table(rows)
            _tokens_table(rows)
            _cache_table(rows)
            _cost_table(rows)
            _items_table(rows, articles)
            _content_table(rows, articles)
    _agreement_table(calls, articles)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sample")
    s.add_argument("--per-language", type=int, required=True)
    s.add_argument("--languages", nargs="+")
    s.add_argument("--urls", type=Path, help="lines of url<TAB>language<TAB>group (group optional)")
    r = sub.add_parser("run")
    r.add_argument("--arms", nargs="+", choices=list(ARMS), required=True)
    r.add_argument("--per-language", type=int)
    r.add_argument("--languages", nargs="+")
    r.add_argument("--stratum", nargs="+", choices=["feeds", "urls"])
    r.add_argument("--budget", type=float, required=True, help="USD for everything in --dir, earlier runs included; a hard stop")
    r.add_argument("--ceiling", type=float, default=CEILING_USD, help="USD a failed or unpriced call counts at")
    r.add_argument("--concurrency", type=int, default=4)
    rep = sub.add_parser("report")
    for p in (s, r, rep):
        p.add_argument("--dir", type=Path, default=DEFAULT_DIR)
    a = ap.parse_args()
    if a.cmd == "sample":
        return asyncio.run(sample(a.per_language, a.languages, a.urls, a.dir))
    if a.cmd == "run":
        return asyncio.run(run(a))
    return report(a.dir)


if __name__ == "__main__":
    sys.exit(main())
