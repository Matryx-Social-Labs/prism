"""The report of a tools/bench_extract_facts run: calls, tokens, cache, cost, facts, served fields.
Reads the stored calls only: no model call, nothing spent."""

from __future__ import annotations

import itertools
import math
import os
import random
from collections import Counter
from pathlib import Path

from common.config import get_settings
from enrichment import facts
from enrichment.claims import verify_claims
from enrichment.schemas import (
    ARTICLE_FORMS,
    EVENT_TYPES,
    FIGURE_BOUNDS,
    IDENTIFIER_KINDS,
    ArticleExtraction,
    SharedExtraction,
)
from tools.bakeoff_extract import slugs
from tools.bench_extract_facts import BIASES, RESAMPLES, SEED, SMALL_N, _read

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
