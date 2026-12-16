"""The report of a tools/bench_extract_facts run: calls, tokens, cache, cost, facts, served fields.
Reads the stored calls only: no model call, nothing spent."""

from __future__ import annotations

import itertools
import math
import random
from collections import Counter
from collections.abc import Callable
from pathlib import Path

from enrichment import facts
from enrichment.claims import verify_claims
from enrichment.consumer import EXTRACT_MAX_TOKENS_GUARDED
from enrichment.schemas import (
    ARTICLE_FORMS,
    EVENT_TYPES,
    ArticleExtraction,
    SharedExtraction,
)
from tools.bakeoff_extract import slugs
from tools.bench_extract_facts import BIASES, RESAMPLES, SEED, SMALL_N, _read, interrupted

# --- report --------------------------------------------------------------------

# A row written before the bench stored its guard: the bench then called structured_chat unguarded.
GUARD_UNKNOWN = "unknown (before the field; ran unguarded)"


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


# common/llm.py's failures after every attempt answered (and was recorded). Any other failure (the
# deadline, a raise before a response) may hold an attempt with no usage: its cost is unknown.
ANSWERED_FAILURES = ("ValueError: structured_chat failed after", "LlmEmptyResponse:")


def _unpriced(row: dict) -> bool:
    """An attempt reported no cost, or a failed call may hold one that never answered: the row is
    left out of every cost figure, never counted as 0."""
    unanswered = not row["ok"] and not (row["error"] or "").startswith(ANSWERED_FAILURES)
    return unanswered or not row["attempts"] or any(a["cost"] is None for a in row["attempts"])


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
    print("\n  TOKENS p50 / p95 / p99 (prompt, cached: first attempt; output, cost: all attempts summed; "
          f"largest = one finished reply's output, against the guarded cap {EXTRACT_MAX_TOKENS_GUARDED})")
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
            finished = [a["output_tokens"] for r in paid for a in r["attempts"] if a["finish_reason"] == "stop"]
            print(f"  {scope:4} {arm:4} n={len(paid)}  {cells}  largest {max(finished, default='-')} "
                  f"(n={len(finished)} finished){_unpriced_note(sum(map(_unpriced, paid)))}")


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
            least = min((r["attempts"][0]["prompt_tokens"] for r in rs if r["attempts"]), default="-")
            print(f"  {scope:4} {arm:4} modal {modal[arm]}  min prompt {least}  full {share(c['full'], n)}  "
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


def _clean(x: dict, y: dict) -> str | None:
    """Why a pair is left out of the clean cost ratio, or None to keep it."""
    if not (x["ok"] and y["ok"]):
        return "failed_either"
    return None if _pure(x) and _pure(y) else "left_out"


def _every(x: dict, y: dict) -> str | None:
    """Every paired article, ok or failed, as long as every attempt answered and reported its cost."""
    return "unpriced" if _unpriced(x) or _unpriced(y) else None


def _cut(row: dict) -> bool:
    """A reply cut at the output cap (a runaway), on any attempt."""
    return any(a["finish_reason"] == "length" for a in row["attempts"])


def _no_cut(x: dict, y: dict) -> str | None:
    """Every priced pair with no reply cut at the cap in either arm: the ratio the T-012 result reads."""
    return _every(x, y) or ("cut" if _cut(x) or _cut(y) else None)


def _both_ok(x: dict, y: dict) -> str | None:
    return None if x["ok"] and y["ok"] else "failed_either"


def paired(calls: list[dict], arm: str, ref: str = "base", metric: Callable[[dict], float] = _cost,
           keep: Callable[[dict, dict], str | None] = _clean) -> dict:
    """sum(metric of arm) / sum(metric of ref) over the articles both arms ran that `keep` does not
    leave out (`out` counts why); bootstrap-by-article 95% interval. `rows` holds the kept pairs."""
    by = {(r["article"], r["arm"]): r for r in calls}
    rows, out, failed = [], Counter(), Counter()
    for article in sorted({r["article"] for r in calls if r["arm"] == arm}):
        x, y = by.get((article, arm)), by.get((article, ref))
        if not (x and y):
            continue
        failed.update({arm: not x["ok"], ref: not y["ok"]})
        if reason := keep(x, y):
            out[reason] += 1
            continue
        rows.append((x, y))
    pairs = [(metric(x), metric(y)) for x, y in rows]
    ratio, lo, hi, dropped = ratio_ci(pairs)
    return {"ratio": ratio, "lo": lo, "hi": hi, "dropped": dropped, "n": len(pairs), "out": out, "rows": rows,
            "failed": failed}


def ratio_ci(pairs: list[tuple[float, float]]) -> tuple[float | None, float | None, float | None, int]:
    """(sum of numerators / sum of denominators, 95% lo, hi, resamples dropped) over per-article
    (numerator, denominator) pairs; a seeded bootstrap that resamples articles. A resample whose
    denominators sum to 0 is dropped and counted; with fewer than half left there is no interval."""
    if not pairs:
        return None, None, None, 0

    def ratio(ps: list[tuple[float, float]]) -> float:
        den = sum(b for _, b in ps)
        return sum(a for a, _ in ps) / den if den else math.nan

    rng = random.Random(SEED)
    draws = (ratio([rng.choice(pairs) for _ in pairs]) for _ in range(RESAMPLES))
    boots = sorted(b for b in draws if not math.isnan(b))
    if len(boots) < RESAMPLES / 2:
        return ratio(pairs), None, None, RESAMPLES - len(boots)
    return ratio(pairs), boots[int(0.025 * len(boots))], boots[int(0.975 * len(boots)) - 1], RESAMPLES - len(boots)


def _ci(p: dict) -> str:
    dropped = f" ({p['dropped']} resamples with a zero denominator dropped)" if p["dropped"] else ""
    return f"{_f(p['ratio'])} [{_f(p['lo'])}, {_f(p['hi'])}]{dropped}"


def _f(v: float | None) -> str:
    return "-" if v is None or math.isnan(v) else f"{v:.3f}"


# No base2 here: it runs in its own pass after every other arm, so its cost is not base's conditions.
COST_PAIRS = (("on", "base"), ("off", "base"), ("on", "off"))
SERVED_PAIRS = (("on", "base"), ("off", "base"), ("base2", "base"))


def _mean(values: list[float]) -> str:
    return f"{sum(values) / len(values):.5f}" if values else "-"


def _cost_table(calls: list[dict]) -> None:
    print("\n  COST (USD: mean per ok call, per call ok or failed; cached/prompt = sum over sum of first attempts; "
          "length-cut = first attempts cut at the output cap, runaways; paired ratio = sum over sum, bootstrap 95%)")
    for scope, rows in _scopes(calls):
        for arm, rs in _by_arm(rows).items():
            ok = [_cost(r) for r in rs if r["ok"] and not _unpriced(r)]
            every = [_cost(r) for r in rs if not _unpriced(r)]
            firsts = [r["attempts"][0] for r in rs if r["attempts"]]
            prompt = sum(a["prompt_tokens"] for a in firsts)
            cached = f"{sum(a['cached_tokens'] for a in firsts) / prompt:.3f}" if prompt else "-"
            cut = sum(a["finish_reason"] == "length" for a in firsts)
            print(f"  {scope:4} {arm:4} mean {_mean(ok)} (n={len(ok)})  per call {_mean(every)} (n={len(every)})  "
                  f"cached/prompt {cached} (n={len(firsts)})  length-cut {share(cut, len(firsts))}"
                  f"{_unpriced_note(len(rs) - len(every))}")
        mix = "  unweighted (sample mix, not production's language share)" if scope == "all" else ""
        for arm, ref in COST_PAIRS:
            p, e, c = (paired(rows, arm, ref, keep=keep) for keep in (_clean, _every, _no_cut))
            if p["n"] or p["out"]:
                fx, fy = p["failed"][arm], p["failed"][ref]
                print(f"  {scope:4} {arm}/{ref} {_ci(p)} (n={p['n']} articles; left out {p['out']['left_out']}: "
                      f"another model or provider, or no cost; failed in either arm {p['out']['failed_either']}, "
                      f"failed: {arm} {fx}, {ref} {fy}){mix}")
                if fx != fy:
                    print(f"  WARNING {scope:4} {arm}/{ref}: failures dropped unevenly ({arm} {fx}, {ref} {fy}): "
                          "the ratio leaves out more of one arm's articles")
            if e["n"] or e["out"]:
                print(f"  {scope:4} {arm}/{ref} every paired article {_ci(e)} (n={e['n']} articles, ok or failed; "
                      f"left out for an unpriced or unanswered attempt {e['out']['unpriced']}){mix}")
                cx, cy = sum(_cut(x) for x, _ in e["rows"]), sum(_cut(y) for _, y in e["rows"])
                print(f"  {scope:4} {arm}/{ref} no reply cut at the cap {_ci(c)} (n={c['n']} articles; "
                      f"cut: {arm} {cx}, {ref} {cy}){mix}")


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
        # The model's own kind, kept or not (verify_facts stores an off-list one as "other"): a normalised
        # value on kept rows only would tell the labeller which rows were kept.
        out.append({"kind": "identifier", "identifier_kind": ident.kind, "value": shown, "kept": reason is None,
                    "reason": reason})
    return out


def _figure_items(shared: SharedExtraction, hay: tuple[str, ...]) -> list[dict]:
    out, passed = [], 0  # verify_facts does not de-duplicate figures
    for fig in shared.figures:
        reason = facts._figure_reject(fig, hay)
        if reason is None:
            passed += 1
            reason = "over_cap" if passed > facts.MAX_FIGURES else None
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
        out.append({"kind": "place", **shared.place.model_dump(mode="json"), "kept": kept is not None,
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


def _served(row: dict, article: dict) -> dict:
    s = _shared_of(row)
    return {"type": facts._token(s.event_type), "slugs": slugs(s.model_dump()["entities"]), "proposed": len(s.claims),
            "quotes": len(verify_claims(s.claims, article["text"], row["language"])[0]), "occurred_at": s.occurred_at}


def _served_pair(scope: str, rows: list[dict], served: dict, arm: str, ref: str) -> None:
    def of(r: dict) -> dict:
        return served[(r["article"], r["arm"])]

    ents = paired(rows, arm, ref, lambda r: len(of(r)["slugs"]), _both_ok)
    if not ents["n"]:
        return
    quotes = paired(rows, arm, ref, lambda r: of(r)["quotes"], _both_ok)
    pairs = [(of(x), of(y)) for x, y in ents["rows"]]
    jacc = [len(a["slugs"] & b["slugs"]) / len(a["slugs"] | b["slugs"]) for a, b in pairs if a["slugs"] | b["slugs"]]
    dates = [(a["occurred_at"], b["occurred_at"]) for a, b in pairs]
    both = [(a, b) for a, b in dates if a is not None and b is not None]
    one = sum((a is None) != (b is None) for a, b in dates)
    jtxt = f"{sum(jacc) / len(jacc):.2f} (n={len(jacc)})" if jacc else "-"
    print(f"  {scope:4} {arm}/{ref} entities/article {_ci(ents)}  kept quotes/article {_ci(quotes)}  jaccard {jtxt}  "
          f"occurred_at agree {share(sum(a == b for a, b in both), len(both))}, one null {one}  "
          f"(n={ents['n']} articles both ok)")


def _content_table(calls: list[dict], articles: dict[str, dict]) -> None:
    print("\n  EVENT TYPE, ENTITIES, CLAIMS per arm; then per pair, on the articles both ran ok: entities and kept "
          "quotes per article (paired ratio, bootstrap 95%), entity-slug Jaccard, occurred_at agreement "
          "(base2/base is the noise floor)")
    for scope, rows in _scopes([r for r in calls if r["ok"] and r["article"] in articles]):
        served = {(r["article"], r["arm"]): _served(r, articles[r["article"]]) for r in rows}
        for arm, rs in _by_arm(rows).items():
            mine = [served[(r["article"], arm)] for r in rs]
            other = sum(m["type"] == "other" or m["type"] not in EVENT_TYPES for m in mine)
            ents = sum(len(m["slugs"]) for m in mine) / max(1, len(rs))
            kept, proposed = sum(m["quotes"] for m in mine), sum(m["proposed"] for m in mine)
            print(f"  {scope:4} {arm:4} event_type off-list or other {share(other, len(rs))}  entities/article "
                  f"{ents:.1f} (n={len(rs)})  claims kept {share(kept, proposed)}")
        for arm, ref in SERVED_PAIRS:
            _served_pair(scope, rows, served, arm, ref)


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


def _provenance(rows: list[dict]) -> None:
    """When, from which commit, and under which instructions + schema; rows from before M9 say "unknown"."""
    ats = sorted(r["at"] for r in rows if r.get("at"))
    span = f"{ats[0]} .. {ats[-1]}" if ats else "unknown"
    undated = f" ({len(rows) - len(ats)} undated)" if ats and len(ats) < len(rows) else ""
    revs = sorted({r.get("rev") or "unknown" for r in rows})
    print(f"  ran {span}{undated}  calls per arm {dict(Counter(r['arm'] for r in rows))}  revs {revs}")
    for arm, rs in _by_arm(rows).items():
        print(f"  {arm}: runaway guard {dict(Counter(r.get('runaway_guard', GUARD_UNKNOWN) for r in rs))}")
        shas = sorted({r.get("prefix_sha") or "unknown" for r in rs})
        if len(shas) > 1:
            print(f"  WARNING {arm}: {len(shas)} instruction+schema prefixes {[x[:8] for x in shas]}: outputs from "
                  "before and after a description change are pooled")


def report(out_dir: Path) -> int:
    articles = {r["id"]: r for r in _read(out_dir / "articles.jsonl")}
    every = _read(out_dir / "calls.jsonl")
    measured = [r for r in every if not r.get("warmup")]
    calls = [r for r in measured if not interrupted(r)]
    print(f"  {len(calls)} calls ({len(every) - len(measured)} warm-up calls left out) over {len(articles)} articles")
    if cut := len(measured) - len(calls):
        print(f"  {cut} interrupted calls left out of every table (counted against the budget; resume runs them again)")
    if orphans := sum(r["article"] not in articles for r in calls):
        print(f"  {orphans} calls whose article is not in articles.jsonl: counted in calls, tokens, cache and "
              "cost; left out of facts, content and URL groups")
    print(f"  sample biases: {BIASES}; `urls` articles run `on` only")
    for stratum in ("feeds", "urls"):
        rows = [r for r in calls if r["stratum"] == stratum]
        if rows:
            print(f"\n  ===== stratum: {stratum} =====")
            _provenance(rows)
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
