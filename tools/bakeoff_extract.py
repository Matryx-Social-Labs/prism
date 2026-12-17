"""Can extraction move to a cheaper model without losing quotes and entities, language by language? (T-013)

Each model runs the production extraction call (tools/bench_extract_facts's harness, arm `off`: today's
prompt and schema with the fact fields pruned, as PRISM_EXTRACT_FACTS=off runs; extract_call_limits(),
REASONING_OFF, the 12,000-character slice) on the same articles, and is read against the incumbent's
answer to the same article on the same day:

  calls      failures by error class — LlmContentBlocked is a REFUSAL, LlmEmptyResponse an empty answer,
             "structured_chat failed after" a schema failure. PRISM_MODEL_FALLBACK is emptied for the
             run, or a refusal would be answered by the fallback and stored as this model's success.
  quality    headline and brief rules; entity Jaccard (canonical slugs) and gist cosine (the gist the
             record matcher embeds, local embedder, no spend) against the incumbent; claims proposed,
             kept by verify_claims, not verbatim, kept in the article's own script
  noise      the incumbent named a second time runs as `<model>#2`: its agreement with the first run is
             the floor every candidate's agreement is read against
  gold       tools/gold_claims' adjudicated quotes found with their speaker, one "k of n" per model
             (59 September claims, mostly English: never read per language)
  tokens     prompt, cached, output and USD per call, from each call's own usage (bench report tables)
  monthly    USD a month at 5k and 50k articles a day, the language mix weighted by production's own
             14-day counts of >=120-word articles (the sample is equal parts per language; production is
             not); refusals and unanswered calls are left out of cost and counted beside it

  set -a; . ~/prism-program/secrets/prod-ro.env; set +a      # PROD_RO_DATABASE_URL, the read-only role
  uv run python -m tools.bakeoff_extract sample --per-language 75 --languages en hi kn ta te bn mr ml
  uv run python -m tools.bakeoff_extract run --budget 5 \
      --models google/gemini-3.1-flash-lite openai/gpt-6-luna anthropic/claude-haiku-5.5 \
               google/gemini-3.1-flash-lite \
      --provider openai/gpt-6-luna=openai/flex anthropic/claude-haiku-5.5=anthropic
  uv run python -m tools.bakeoff_extract report

`--models` starts with the incumbent (PRISM_MODEL_EXTRACT, which keeps PRISM_EXTRACT_PROVIDERS' pin);
naming it again, last, runs the noise floor. Every candidate is pinned to one endpoint with `--provider`
(the calls table prints which provider served each call: OpenRouter may still fall back to another). `--budget` is USD for the whole folder, every model's
earlier calls included. The sample comes from production (the local database is synthetic): articles
fetched in the last 14 days with at least 120 words, equal parts per language, each language spread
over its outlets and then over its short, middle and long thirds; plus the gold-claim articles.
Production sends sports, entertainment, health and science to PRISM_MODEL_EXTRACT_LIGHT, which is the
same model today. Run with production's PRISM_RUNAWAY_GUARD; every row records the guard it ran under.

Files live in ~/prism-bench/bakeoff-extract/ (outside the worktree): articles.jsonl holds article text
and calls-*.jsonl the models' raw output, so neither goes into the repository.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import random
import re
import sys
import unicodedata
from collections import Counter
from datetime import UTC, datetime
from itertools import zip_longest
from pathlib import Path

import asyncpg

from common.config import get_settings
from common.llm import _BLOCKED_NATIVE_REASONS
from common.text import entity_slug
from enrichment.consumer import MAX_EXTRACT_CHARS
from tools import gold_claims
from tools.bench_extract_facts import (
    Runner,
    _append,
    _count,
    _positive,
    _read,
    charged,
    execute,
    interrupted,
)
from tools.replay_attach import _prod_ro_url

DEFAULT_DIR = Path.home() / "prism-bench" / "bakeoff-extract"
SEED = 13
DAYS = 14
STATEMENT_TIMEOUT = "5s"
PER_DAY = (5_000, 50_000)
_GAP = object()


def headline_ok(h: str | None) -> bool:
    h = (h or "").strip()
    return 0 < len(h.split()) <= 12 and not re.search(r'["“”]', h) and not h.endswith(".") and not re.search(r"[ऀ-෿]", h)


def brief_ok(b: str | None) -> bool:
    b = (b or "").strip()
    return len(b) >= 80 and b.count(".") >= 2 and not re.search(r"[ऀ-෿]", b)


def native_script(quote: str) -> bool:
    """True when the quote is mostly outside Latin script — the article's own
    words for a Hindi or Kannada report, rather than an English rendering."""
    letters = [ch for ch in quote if ch.isalpha()]
    return bool(letters) and sum(ord(ch) > 0x24F for ch in letters) / len(letters) > 0.5


def slugs(entities) -> set[str]:
    return {entity_slug(e["name"]) for e in (entities or []) if isinstance(e, dict) and e.get("name")}


# --- sample --------------------------------------------------------------------

CANDIDATES = """
SELECT a.id::text AS id, ri.language, s.slug AS source, a.word_count AS words
FROM articles a
JOIN raw_items ri ON ri.id = a.raw_item_id
JOIN sources s ON s.id = ri.source_id
WHERE a.fetched_at > now() - make_interval(days => $1) AND a.word_count >= 120 AND s.source_type <> 'cve_feed'
"""

TEXTS = """
SELECT a.id::text AS id, left(a.clean_text, $2) AS text, ri.title, ri.published_at, ri.language, s.slug AS source
FROM articles a
JOIN raw_items ri ON ri.id = a.raw_item_id
JOIN sources s ON s.id = ri.source_id
WHERE a.id = ANY($1::uuid[])
"""


def _interleave(lists: list[list]) -> list:
    return [x for group in zip_longest(*lists, fillvalue=_GAP) for x in group if x is not _GAP]


def pick(candidates: list[dict], per_language: int, languages: list[str], seed: int) -> list[dict]:
    """Equal parts per language; within one, outlets in turn, and within an outlet its short, middle and
    long thirds (by the language's own word counts) in turn — so no one outlet or length fills a language."""
    out = []
    for lang in languages:
        rows = sorted((r for r in candidates if r["language"] == lang), key=lambda r: (r["words"], r["id"]))
        rng = random.Random(f"{seed}:{lang}")
        thirds: dict[str, list[list[dict]]] = {}
        for i, r in enumerate(rows):
            thirds.setdefault(r["source"], [[], [], []])[i * 3 // len(rows)].append(r)
        per_source = []
        for src in sorted(thirds):
            bands = thirds[src]
            for band in bands:
                rng.shuffle(band)
            k = rng.randrange(3)
            per_source.append(_interleave(bands[k:] + bands[:k]))
        rng.shuffle(per_source)
        out += _interleave(per_source)[:per_language]
    return out


async def sample(per_language: int, languages: list[str], seed: int, out_dir: Path) -> int:
    if (out_dir / "articles.jsonl").exists():
        raise SystemExit(f"{out_dir / 'articles.jsonl'} exists: a drawn sample is kept, pick another --dir")
    conn = await asyncpg.connect(_prod_ro_url(), timeout=60, server_settings={
        "default_transaction_read_only": "on", "statement_timeout": STATEMENT_TIMEOUT})
    try:
        cands = [dict(r) for r in await conn.fetch(CANDIDATES, DAYS)]
        picked = pick(cands, per_language, languages, seed)
        drawn = {r["id"] for r in picked}
        # A gold article drawn into the sample stays one row: the report scores gold claims by article id.
        gold_ids = sorted({c[0] for c in gold_claims.CLAIMS.values()} - drawn)
        texts = {r["id"]: dict(r) for r in await conn.fetch(TEXTS, sorted(drawn) + gold_ids, MAX_EXTRACT_CHARS)}
    finally:
        await conn.close()
    rows = [{**_article(texts[r["id"]]), "stratum": "sample", "words": r["words"]} for r in picked
            if (texts.get(r["id"]) or {}).get("text")]
    rows += [{**_article(texts[g]), "stratum": "gold"} for g in gold_ids if (texts.get(g) or {}).get("text")]
    if not any(r["stratum"] == "sample" for r in rows):
        raise SystemExit(f"no article drawn ({len(cands)} candidates in {DAYS} days): nothing written")
    _append(out_dir / "articles.jsonl", rows)
    mix = Counter(r["language"] for r in cands if r["language"])
    (out_dir / "mix.json").write_text(json.dumps({"days": DAYS, "drawn_at": datetime.now(UTC).isoformat(
        timespec="seconds"), "seed": seed, "languages": dict(mix.most_common())}, indent=1))
    print(f"  {len(cands)} candidates in {DAYS} days; drew {dict(Counter(r['language'] for r in rows if r['stratum'] == 'sample'))}")
    print(f"  gold-claim articles still in production (beside any drawn): {sum(r['stratum'] == 'gold' for r in rows)} "
          f"of {len(gold_ids)}")
    return 0


def _article(r: dict) -> dict:
    # str(), not isoformat(): enrichment/consumer.py sends the model str(published_at).
    return {"id": r["id"], "language": r["language"], "source": r["source"], "title": r["title"],
            "published_at": str(r["published_at"]) if r["published_at"] else None, "text": r["text"]}


# --- run -----------------------------------------------------------------------


def labelled(models: list[str]) -> list[tuple[str, str]]:
    """(label, model): a model named again runs again as `<model>#2`, `#3` …"""
    seen: Counter = Counter()
    out = []
    for m in models:
        seen[m] += 1
        out.append((m if seen[m] == 1 else f"{m}#{seen[m]}", m))
    return out


def provider_pin(spec: str) -> tuple[str, list[str]]:
    """argparse type= for --provider: model=provider[,provider]."""
    model, sep, tags = spec.partition("=")
    pins = [t.strip() for t in tags.split(",") if t.strip()]
    if not sep or not model.strip() or not pins:
        raise argparse.ArgumentTypeError(f"{spec!r} is not model=provider[,provider]")
    return model.strip(), pins


def calls_path(out_dir: Path, label: str) -> Path:
    return out_dir / f"calls-{label.replace('/', '--')}.jsonl"


def label_of(path: Path) -> str:
    return path.stem.removeprefix("calls-").replace("--", "/")


def spent_elsewhere(out_dir: Path, own: Path, ceiling: float) -> float:
    """The folder's budget: every other model's calls, as Runner counts its own."""
    return sum(charged(r, ceiling) for p in sorted(out_dir.glob("calls-*.jsonl")) if p != own for r in _read(p))


async def run(args: argparse.Namespace) -> int:
    s = get_settings()
    if s.llm_provider == "openrouter" and not s.openrouter_api_key:
        print("  OPENROUTER_API_KEY is empty: no model can be called from this workspace.")
        return 2
    if args.models[0] != s.prism_model_extract:
        print(f"  --models must start with the incumbent, PRISM_MODEL_EXTRACT ({s.prism_model_extract})")
        return 2
    pins = dict(args.provider or [])
    production_pin = [p.strip() for p in s.prism_extract_providers.split(",") if p.strip()] or None
    # Unpinned, OpenRouter picks any host: prices differ 4x between GLM's, and Haiku's Bedrock hosts have
    # no structured output, so a schema failure would be the host's and not the model's.
    if unpinned := sorted({m for m in args.models if m != s.prism_model_extract and m not in pins}):
        print(f"  pin every candidate to one endpoint with --provider model=tag: {unpinned}")
        return 2
    articles = [a for a in _read(args.dir / "articles.jsonl") if not args.languages or a["language"] in args.languages]
    fallback, s.prism_model_fallback = s.prism_model_fallback, ""  # a refusal reaches the table as a refusal
    try:
        for label, model in labelled(args.models):
            path = calls_path(args.dir, label)
            providers = pins.get(model) or production_pin
            runner = Runner(path, model, providers, args.budget, args.ceiling,
                            spent=spent_elsewhere(args.dir, path, args.ceiling))
            print(f"  {label} on {providers or 'any provider'}")
            await execute(runner, articles, ["off"], args.concurrency)
            if runner.stopped:
                print(f"  budget reached at {label}: skipped {dict(runner.skipped)}; later models not run")
                break
            print(f"  spent (counted, whole folder) USD {runner.spent:.4f} of {args.budget}")
    finally:
        s.prism_model_fallback = fallback
    return 0


# --- figures -------------------------------------------------------------------


def refused(row: dict) -> bool:
    """A refusal by any provider's signal: LlmContentBlocked (Gemini, an OpenRouter 403), or an attempt that
    finished on content_filter, carried a refusal message, or a blocked native finish reason."""
    if row.get("ok"):  # a refused first attempt the retry answered: the article was extracted
        return False
    if (row.get("error") or "").startswith("LlmContentBlocked"):
        return True
    return any(a.get("finish_reason") == "content_filter" or a.get("refusal")
               or str(a.get("native_finish_reason") or "").upper() in _BLOCKED_NATIVE_REASONS | {"REFUSAL"}
               for a in row.get("attempts") or [])


def cosine(a: list[float], b: list[float]) -> float:
    norm = math.hypot(*a) * math.hypot(*b)
    return sum(x * y for x, y in zip(a, b, strict=True)) / norm if norm else 0.0


def _norm(s: str) -> str:
    """Casefolded words with punctuation and symbols spaced out — vowel signs (marks) kept: a regex
    \\W strips them, and "सिद्धारमैया" would fall apart into one-letter words."""
    return " ".join("".join(" " if unicodedata.category(ch)[0] in "PSZ" else ch for ch in s.casefold()).split())


def same_speaker(gold: str, said: str) -> bool:
    """More than half of the gold name's words (initials left out) appear in the speaker the model wrote:
    "Delhi Government" is not "Delhi Police"."""
    words = {w for w in _norm(gold).split() if len(w) > 1}
    return bool(words) and 2 * len(words & set(_norm(said).split())) > len(words)


def gold_found(calls: list[dict], gold: dict, articles: dict[str, dict]) -> tuple[int, int, int]:
    """(found, found under the same speaker, n) over the gold claims the labellers said yes to, on every
    article this model was called on — a failed call is a miss, not a smaller n. Found: a claim
    verify_claims keeps whose quote holds the gold quote's opening words (the gold text is cut at "[...]")."""
    from enrichment.claims import verify_claims
    from tools.bench_extract_facts_report import _shared_of

    kept: dict[str, list] = {}
    for c in calls:
        art = articles[c["article"]]
        kept[c["article"]] = verify_claims(_shared_of(c).claims, art["text"] or "", art["language"])[0] if c["ok"] else []
    k = k_speaker = n = 0
    for article, speaker, quote, attributed, _ in gold.values():
        opening = _norm(quote.split("[...]")[0])[:40]
        if not attributed or article not in kept or not opening:
            continue
        n += 1
        hits = [c for c in kept[article] if opening in _norm(c.quote_text)]
        k += bool(hits)
        k_speaker += any(same_speaker(speaker, c.speaker) for c in hits)
    return k, k_speaker, n


def monthly(cost_by_language: dict[str, float], mix: dict[str, int], per_day: int) -> float | None:
    """USD a month: each measured language's cost per article, weighted by its share of production's mix
    over the measured languages. None when no language in the mix was measured."""
    measured = {lang: n for lang, n in mix.items() if lang in cost_by_language}
    total = sum(measured.values())
    if not total:
        return None
    return per_day * 30 * sum(n / total * cost_by_language[lang] for lang, n in measured.items())


# --- report --------------------------------------------------------------------


def _calls(out_dir: Path) -> list[dict]:
    rows = []
    for path in sorted(out_dir.glob("calls-*.jsonl")):
        rows += [{**r, "arm": label_of(path)} for r in _read(path) if not r.get("warmup") and not interrupted(r)]
    return rows


def _gists(rows: list[dict], articles: dict[str, dict]) -> dict[tuple[str, str], list[float]] | None:
    """(label, article) -> the gist vector, or None when the local embedder is not production's."""
    from common.config import Settings
    from common.embeddings import embed_texts_sync
    from correlation.verify import gist_text

    want = Settings.model_fields["prism_embed_model"].default
    if get_settings().prism_embed_model != want:
        print(f"  gist cosine left out: the local embedder is {get_settings().prism_embed_model}, production's is {want}")
        return None
    texts = {(r["arm"], r["article"]): gist_text(r["output"]["shared"], articles[r["article"]]["title"] or "")
             for r in rows if r["ok"] and r["article"] in articles}
    texts = {k: v for k, v in texts.items() if v}
    if not texts:
        return {}
    vectors = embed_texts_sync(list(texts.values()))
    return dict(zip(texts, vectors, strict=True))


def _quality_line(scope: str, label: str, rs: list[dict], inc: dict[str, dict], gists, articles) -> str:
    from enrichment.claims import verify_claims
    from tools.bench_extract_facts_report import _cost, _shared_of, _unpriced, pctl, share

    ok = [r for r in rs if r["ok"]]
    m: Counter = Counter()
    jacc, cos = [], []
    for r in ok:
        sh, art = _shared_of(r), articles[r["article"]]
        m["headline"] += headline_ok(sh.headline)
        m["brief"] += brief_ok(sh.reader_brief)
        kept, rejected = verify_claims(sh.claims, art["text"] or "", art["language"])
        m["claims"] += len(sh.claims)
        m["kept"] += len(kept)
        m["not_verbatim"] += rejected.get("not_verbatim", 0)
        m["native"] += sum(native_script(c.quote_text) for c in kept)
        mine = slugs(r["output"]["shared"].get("entities"))
        m["entities"] += len(mine)
        m["native_names"] += sum(native_script(s) for s in mine)
        other = inc.get(r["article"])
        if other is not None and other is not r:
            theirs = slugs(other["output"]["shared"].get("entities"))
            if mine or theirs:
                jacc.append(len(mine & theirs) / len(mine | theirs))
            a, b = (gists or {}).get((label, r["article"])), (gists or {}).get((other["arm"], r["article"]))
            if a is not None and b is not None:
                cos.append(cosine(a, b))
    n = max(1, len(ok))
    priced = [_cost(r) for r in rs if not _unpriced(r)]
    refusals = sum(map(refused, rs))
    mean = lambda v, places=3: f"{sum(v) / len(v):.{places}f} (n={len(v)})" if v else "-"  # noqa: E731
    secs = [r["secs"] for r in ok]
    return (f"  {scope:4} {label:38} ok {share(len(ok), len(rs))}  refused {share(refusals, len(rs))}  "
            f"headline {share(m['headline'], len(ok))}  brief {share(m['brief'], len(ok))}  "
            f"entities/art {m['entities'] / n:.1f} in own script {share(m['native_names'], m['entities'])}  jaccard {mean(jacc)}  gist cos {mean(cos)}  "
            f"claims/art {m['claims'] / n:.2f} kept {m['kept'] / n:.2f} not-verbatim {m['not_verbatim'] / n:.2f} "
            f"native {share(m['native'], m['kept'])}  USD/art {mean(priced, 5)}  "
            f"secs (answered) p50 {pctl(secs, .5)} p95 {pctl(secs, .95)}")


def _quality_table(rows: list[dict], articles: dict[str, dict], incumbent: str) -> None:
    from tools.bench_extract_facts_report import _by_arm, _scopes

    print(f"\n  QUALITY (stratum sample; agreement against {incumbent} on the same article; "
          f"{incumbent}#2 against it is the noise floor)")
    if not any(r["arm"] == f"{incumbent}#2" for r in rows):
        print(f"  NO NOISE FLOOR: {incumbent}#2 did not run; agreement figures have nothing to be read against")
    gists = _gists(rows, articles)
    inc = {r["article"]: r for r in rows if r["arm"] == incumbent and r["ok"]}
    for scope, rs in _scopes(rows):
        for label, mine in _by_arm(rs).items():
            print(_quality_line(scope, label, mine, inc, gists, articles))


def _money_table(rows: list[dict], mix: dict[str, int], incumbent: str) -> None:
    from tools.bench_extract_facts_report import _by_arm, _unpriced

    print(f"\n  MONTHLY USD (production's {DAYS}-day mix of >=120-word articles, over the languages each model was "
          "priced in; answered failures' spend included, refusals and unanswered calls left out and counted)")
    arms = _by_arm(rows)
    costs = {label: _costs_by_language(rs) for label, rs in arms.items()}
    base = {d: monthly(costs.get(incumbent, {}), mix, d) for d in PER_DAY}
    total = max(1, sum(mix.values()))
    for label, rs in arms.items():
        figures = {d: monthly(costs[label], mix, d) for d in PER_DAY}
        cells = "  ".join(f"{d:,}/day {f:,.2f}" if f is not None else f"{d:,}/day -" for d, f in figures.items())
        # The rerun can read its own article from cache: a "saving" there is the cache, not a model.
        delta = "  ".join(f"vs incumbent {f - base[d]:+,.2f}" for d, f in figures.items()
                          if f is not None and base[d] is not None and label != incumbent and "#" not in label)
        cover = sum(n for lang, n in mix.items() if lang in costs[label]) / total
        print(f"  {label:38} {cells}  {delta}  covers {cover:.0%} of the mix  left out "
              f"{sum(map(_unpriced, rs))} of {len(rs)}")
    _saving_by_language(arms, mix, incumbent)


def _priced_by_language(rs: list[dict]) -> dict[str, list[float]]:
    from tools.bench_extract_facts_report import _cost, _unpriced

    by_lang: dict[str, list[float]] = {}
    for r in rs:
        if not _unpriced(r):
            by_lang.setdefault(r["language"], []).append(_cost(r))
    return by_lang


def _costs_by_language(rs: list[dict]) -> dict[str, float]:
    return {lang: sum(v) / len(v) for lang, v in _priced_by_language(rs).items()}


def _saving_by_language(arms: dict[str, list[dict]], mix: dict[str, int], incumbent: str) -> None:
    """Each language's own monthly change on a switch: its share of production x the cost difference."""
    print("\n  SAVING BY LANGUAGE (USD a month if this language alone switches, a change: minus is a saving; n = priced calls, model vs incumbent)")
    total = max(1, sum(mix.values()))
    inc = _priced_by_language(arms.get(incumbent, []))
    for label, rs in arms.items():
        if label == incumbent or "#" in label:
            continue
        mine = _priced_by_language(rs)
        for lang in sorted(set(mine) & set(inc)):
            delta = sum(mine[lang]) / len(mine[lang]) - sum(inc[lang]) / len(inc[lang])
            cells = "  ".join(f"{d:,}/day {d * 30 * mix.get(lang, 0) / total * delta:+,.2f}" for d in PER_DAY)
            print(f"  {lang:4} {label:38} {cells}  n={len(mine[lang])} vs {len(inc[lang])}  a month")


def report(out_dir: Path) -> int:
    from tools.bench_extract_facts_report import (
        _cache_table,
        _calls_table,
        _provenance,
        _tokens_table,
    )

    articles = {a["id"]: a for a in _read(out_dir / "articles.jsonl")}
    if not (out_dir / "mix.json").exists():
        raise SystemExit(f"{out_dir / 'mix.json'} is missing: it is written by `sample`")
    mix = json.loads((out_dir / "mix.json").read_text())["languages"]
    rows = [r for r in _calls(out_dir) if r["article"] in articles]
    incumbent = get_settings().prism_model_extract
    if not any(r["arm"] == incumbent for r in rows):
        raise SystemExit(f"no calls for the incumbent PRISM_MODEL_EXTRACT={incumbent}: set it to the model the run "
                         "started with")
    sample_rows = [r for r in rows if r["stratum"] == "sample"]
    print(f"  {len(rows)} calls over {len(articles)} articles; sample by language "
          f"{dict(Counter(a['language'] for a in articles.values() if a['stratum'] == 'sample'))}")
    _provenance(rows)
    _calls_table(sample_rows)
    _tokens_table(sample_rows)
    _cache_table(sample_rows)
    _quality_table(sample_rows, articles, incumbent)
    print("\n  GOLD CLAIMS (tools/gold_claims, adjudicated; a kept quote holding the gold opening; all languages "
          "together, never per language; a failed call is a miss)")
    for label in sorted({r["arm"] for r in rows}):
        k, k_speaker, n = gold_found([r for r in rows if r["arm"] == label], gold_claims.CLAIMS, articles)
        print(f"  {label:38} found {k} of {n}, under the same speaker {k_speaker} of {n}")
    _money_table(sample_rows, mix, incumbent)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sample")
    s.add_argument("--per-language", type=_count, required=True)
    s.add_argument("--languages", nargs="+", required=True)
    s.add_argument("--seed", type=int, default=SEED)
    r = sub.add_parser("run")
    r.add_argument("--models", nargs="+", required=True)
    r.add_argument("--provider", nargs="*", type=provider_pin, help="model=provider[,provider]: the OpenRouter endpoint a candidate is pinned to")
    r.add_argument("--languages", nargs="+")
    r.add_argument("--budget", type=_positive, required=True, help="USD for everything in --dir, every model's earlier calls included")
    r.add_argument("--ceiling", type=_positive, default=0.01, help="USD a failed or unpriced call counts at")
    r.add_argument("--concurrency", type=_count, default=4)
    rep = sub.add_parser("report")
    for p in (s, r, rep):
        p.add_argument("--dir", type=Path, default=DEFAULT_DIR)
    a = ap.parse_args()
    if a.cmd == "sample":
        return asyncio.run(sample(a.per_language, a.languages, a.seed, a.dir))
    if a.cmd == "run":
        return asyncio.run(run(a))
    return report(a.dir)


if __name__ == "__main__":
    sys.exit(main())
