"""Labels for origin detection (T-014): is the new article another outlet's copy of an earlier text?

The pipeline (enrichment/origin.py) calls an article a copy when cont_dup — the share
of its own shingles found in an earlier root — is at or above ORIGIN_MIN_CONTAINMENT.
These labels set that bar. The protocol is evidence/t014/plan-review.md §2.

  set -a; . ~/prism-program/secrets/prod-ro.env; set +a      # PROD_RO_DATABASE_URL, the read-only role
  uv run python -m tools.gold_origin --sample [--days 7] [--walk 0] [--seed 7] [--out DIR]
  uv run python -m tools.gold_origin --agreement DIR/labels_a.jsonl DIR/labels_b.jsonl
  uv run python -m tools.gold_origin --merge DIR/labels_a.jsonl DIR/labels_b.jsonl DIR/adjudicated.jsonl --out DIR/labels.jsonl
  uv run python -m tools.gold_origin --score --key DIR/key.json --labels DIR/labels.jsonl

--sample walks a seeded random sample of the window's articles (--walk 0: all of
them); for each, the pipeline's own candidate query as of the moment it was read
(find_candidates, as_of), cross-publisher pairs only (sub-editions folded to the
publisher), cont_dup by the pipeline's functions. It draws up to BAND_QUOTAS pairs
per fixed band, then the templated and the asymmetric strata, and writes
DIR/sheets/ (sheet_a.jsonl: A = the new article; sheet_b.jsonl: A and B swapped,
another order; instructions.md: the readers' rules) and DIR/key.json (ids, scores,
draw probabilities, populations). Give a reader the sheets folder alone. DIR
defaults outside the repository and may not be inside it: the repository is public
and the sheets carry article text.

Labels are {"pair_id", "label": "yes" | "no" | "unsure"}, by INSTRUCTIONS.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import random
import re
from collections import defaultdict
from datetime import timedelta
from math import prod, sqrt
from pathlib import Path

from sqlalchemy import text as sa_text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from common.db import engine_url
from enrichment.consumer import IST, MAX_EXTRACT_CHARS
from enrichment.origin import (
    MIN_SHINGLES,
    coverage,
    find_candidates,
    shingles,
    strip_dateline,
)
from tools.gold_attaches import kappa

REPO = Path(__file__).resolve().parents[1]
OUT = Path("~/prism-program/evidence/t014/gold")
# Fixed before any draw (plan-review §2.3). Half-open; the top band holds 1.0.
BANDS = ((0.5, 0.6), (0.6, 0.7), (0.7, 0.8), (0.8, 0.9), (0.9, 1.0))
BAND_NAMES = [f"{lo}-{hi}" for lo, hi in BANDS]
# Leaning to the top bands, where t will sit (protocol review).
BAND_QUOTAS = dict(zip(BAND_NAMES, (15, 15, 30, 45, 45), strict=True))
# Flagged pairs drawn heavily, weighted back; each from the pairs the draws before it left.
STRATA = {"templated": 20, "asymmetric": 20}
ASYMMETRIC_RATIO = 3  # a brief inside a longer piece: under a third of the candidate's shingles
THRESHOLDS = (0.5, 0.6, 0.7, 0.8, 0.9)
CLAIM_MIN_N = 40  # 0 false positives in at least 40 pairs above t (plan-review §2.1)
WALK = 0  # every article in the window
STATEMENT_TIMEOUT = "10s"  # per statement on the read-only engine
CHUNK = 200
Z95 = 1.96
LABELS = {"yes": True, "no": False, "unsure": False}
INSTRUCTIONS = """# Reading the pairs

Each row of the sheet holds two articles, A and B. For every pair answer yes / no / unsure,
one row per pair: {"pair_id": "...", "label": "yes"}.

YES needs the same incident and the same text: one was copied from the other, or both come
from one wire, agency or press-release text. Edits, trims and added paragraphs are allowed.

NO when:
- the same event is written independently, including two outlets each rewriting one agency
  item in their own words;
- the events differ;
- the same template carries different content: a different day's market close, horoscope,
  weather or scores.

A short brief wholly lifted from a longer piece is YES only if the longer piece is where its
text comes from, and UNSURE if it reads as both quoting a third text you cannot see.

Unsure counts as no. Do not use any file other than the sheet.
"""

DETAILS = """
SELECT a.id, a.raw_item_id, a.fetched_at, a.clean_text AS text, a.meta ->> 'author' AS author,
       ri.title, ri.language, ri.published_at, coalesce(nullif(s.publisher, ''), s.slug) AS publisher
FROM articles a JOIN raw_items ri ON ri.id = a.raw_item_id JOIN sources s ON s.id = ri.source_id
WHERE a.id = ANY(:ids)
ORDER BY a.id
"""


def outside_repo(out: Path) -> Path:
    path = out.expanduser().resolve()
    if path == REPO or REPO in path.parents:
        raise SystemExit(f"refusing --out {path}: inside the repository, which is public")
    return path


def band_of(cont_dup: float) -> str | None:
    return next((name for (lo, hi), name in zip(BANDS, BAND_NAMES, strict=True)
                 if lo <= cont_dup < hi or (hi == 1.0 and cont_dup == 1.0)), None)


def asymmetric(shingles_own: int, shingles_candidate: int) -> bool:
    return shingles_own * ASYMMETRIC_RATIO < shingles_candidate


def templated(new: dict, candidate: dict) -> bool:
    """Published on different days (IST), or the new text carries numbers the candidate
    lacks: a copy's numbers are all in its origin, a template's next edition's are not."""
    days = {d.astimezone(IST).date() for d in (new["published_at"], candidate["published_at"]) if d}
    new_numbers, candidate_numbers = (set(re.findall(r"\d+", strip_dateline((x["text"] or "")[:MAX_EXTRACT_CHARS])))
                                      for x in (new, candidate))  # the cut scoring reads
    return len(days) == 2 or bool(new_numbers - candidate_numbers)


def draw(pairs: list[dict], rng: random.Random) -> tuple[list[dict], dict[str, int]]:
    """Up to BAND_QUOTAS pairs per band, then each stratum's quota of its flagged pairs the
    draws before it left. A pair's draw probability is its chance of being in any of them."""
    by_band: dict[str, list[dict]] = defaultdict(list)
    for p in pairs:
        if band := band_of(p["cont_dup"]):
            by_band[band].append(p | {"band": band})
    populations = {b: len(by_band[b]) for b in BAND_NAMES}
    in_band = {b: min(BAND_QUOTAS[b], n) / n if n else 0.0 for b, n in populations.items()}
    drawn = [p | {"stratum": "band"} for b in BAND_NAMES
             for p in rng.sample(by_band[b], min(BAND_QUOTAS[b], len(by_band[b])))]
    banded = [p for b in BAND_NAMES for p in by_band[b]]
    missed = {}  # per stratum: a flagged pair's chance of not being drawn, once the draws before left it
    for flag, quota in STRATA.items():
        taken = {(p["new_id"], p["candidate_id"]) for p in drawn}
        left = [p for p in banded if p[flag] and (p["new_id"], p["candidate_id"]) not in taken]
        drawn += [p | {"stratum": flag} for p in rng.sample(left, min(quota, len(left)))]
        # shortcut: a remainder is taken as fixed (it depends on the draws before); exact enough at these sizes
        missed[flag] = 1 - min(quota, len(left)) / len(left) if left else 1.0
        populations |= {flag: sum(p[flag] for p in banded), f"{flag}_left": len(left)}
    out = []
    for p in drawn:
        in_b, not_strata = in_band[p["band"]], prod(missed[f] for f in STRATA if p[f])
        out.append(p | {"draw_probability": in_b + (1 - in_b) * (1 - not_strata)})
    return out, populations


def sheets(drawn: list[dict], rng: random.Random) -> tuple[dict[str, dict], list[dict], list[dict]]:
    """The key, sheet A (A = the new article) and sheet B (swapped, another order)."""
    ids: set[str] = set()
    while len(ids) < len(drawn):
        ids.add(f"{rng.getrandbits(40):010x}")
    key, a = {}, []
    # Pairs shuffled before the ids: drawn in band order, sorted ids would encode the band.
    for pid, p in zip(sorted(ids), rng.sample(drawn, len(drawn)), strict=True):
        key[pid] = {k: p[k] for k in ("new_id", "candidate_id", "band", "stratum", "cont_dup", "coverage_candidate",
                                      "language_new", "language_candidate", "templated", "asymmetric",
                                      "shingles_own", "shingles_candidate", "draw_probability")}
        # The text the detector scored, both sides (enrichment/consumer._origin_of).
        a.append({"pair_id": pid, "title_a": p["new"]["title"], "text_a": p["new"]["text"][:MAX_EXTRACT_CHARS],
                  "title_b": p["candidate"]["title"], "text_b": p["candidate"]["text"][:MAX_EXTRACT_CHARS]})
    b = [{"pair_id": r["pair_id"], "title_a": r["title_b"], "text_a": r["text_b"],
          "title_b": r["title_a"], "text_b": r["text_a"]} for r in a]
    rng.shuffle(a)
    rng.shuffle(b)
    return key, a, b


def wilson(k: int, n: int) -> tuple[float, float] | None:
    if not n:
        return None
    centre, half = k + Z95**2 / 2, Z95 * sqrt(k * (n - k) / n + Z95**2 / 4)
    return (centre - half) / (n + Z95**2), (centre + half) / (n + Z95**2)


def precision_at(key: dict[str, dict], yes: dict[str, bool], t: float) -> dict:
    """Labelled pairs at or above t: raw precision, and weighted back to the population
    (each pair counts 1 / its draw probability)."""
    above = [p for p in yes if p in key and key[p]["cont_dup"] >= t]
    k = sum(yes[p] for p in above)
    weight = {p: 1 / key[p]["draw_probability"] for p in above}
    return {"t": t, "n": len(above), "k": k, "raw": k / len(above) if above else None, "wilson": wilson(k, len(above)),
            "weighted": sum(weight[p] for p in above if yes[p]) / sum(weight.values()) if above else None,
            "false_positives": sorted(p for p in above if not yes[p])}


def claim(n: int, k: int) -> str:
    lower = "-" if not n else f"{wilson(k, n)[0]:.3f}"
    return f"0.98 claim: {'MET' if n >= CLAIM_MIN_N and k == n else 'NOT MET'} (Wilson 95% lower bound {lower})"


def read_labels(path: Path) -> dict[str, bool]:
    out = {}
    for n, line in enumerate(path.read_text().splitlines(), 1):
        if not line.strip():
            continue
        row = json.loads(line)
        if row.get("label") not in LABELS:
            raise SystemExit(f"{path}:{n}: label must be yes, no or unsure, not {row.get('label')!r}")
        if row["pair_id"] in out:
            raise SystemExit(f"{path}:{n}: pair {row['pair_id']} is labelled twice")
        out[row["pair_id"]] = LABELS[row["label"]]
    return out


def agreement(a: dict[str, bool], b: dict[str, bool]) -> tuple[float | None, float | None, list[str]]:
    both = sorted(set(a) & set(b))
    raw = sum(a[p] == b[p] for p in both) / len(both) if both else None
    return raw, kappa([a[p] for p in both], [b[p] for p in both]), [p for p in both if a[p] != b[p]]


def _fmt(x: float | None) -> str:
    return "-" if x is None else f"{x:.3f}"


def score(key_path: Path, labels_path: Path) -> None:
    drawn = json.loads(key_path.read_text())
    key, yes = drawn["pairs"], read_labels(labels_path)
    if unlabelled := sorted(set(key) - set(yes)):
        raise SystemExit(f"{len(unlabelled)} drawn pairs have no label in {labels_path}: {', '.join(unlabelled)}")
    if failed := drawn.get("failed_queries"):
        print(f"WARNING: {failed} candidate queries failed while sampling; those articles are missing from the draw")
    if unknown := sorted(set(yes) - set(key)):
        print(f"ignored, not in the key: {', '.join(unknown)}")
    for lang in [None, *sorted({key[p]["language_new"] or "?" for p in yes if p in key})]:
        print(f"\n== {'all languages' if lang is None else lang}")
        part = {p: v for p, v in yes.items() if p in key and (lang is None or (key[p]["language_new"] or "?") == lang)}
        for t in THRESHOLDS:
            r = precision_at(key, part, t)
            lo_hi = "-" if r["wilson"] is None else f"{r['wilson'][0]:.3f}-{r['wilson'][1]:.3f}"
            print(f"t {t}: {r['k']} of {r['n']} yes, raw {_fmt(r['raw'])}, Wilson 95% {lo_hi}, "
                  f"weighted {_fmt(r['weighted'])}; {claim(r['n'], r['k'])}")
            print(_by_flag(key, part, t))
            if r["false_positives"]:
                print(f"  false positives: {', '.join(r['false_positives'])}")


def _by_flag(key: dict[str, dict], part: dict[str, bool], t: float) -> str:
    cells = []
    for flag in STRATA:
        for value in (True, False):
            r = precision_at(key, {p: v for p, v in part.items() if key[p].get(flag, False) == value}, t)
            cells.append(f"{flag} {'yes' if value else 'no'}: {r['k']} of {r['n']} yes ({_fmt(r['raw'])})")
    return f"  by stratum flag: {'; '.join(cells)}"


def agree(a_path: Path, b_path: Path) -> None:
    raw, k, disagree = agreement(read_labels(a_path), read_labels(b_path))
    print(f"raw agreement {_fmt(raw)}, Cohen's kappa {_fmt(k)}, {len(disagree)} disagreements")
    out = outside_repo(a_path.with_name("disagreements.txt"))
    out.write_text("".join(f"{p}\n" for p in disagree))
    print(f"wrote {out} (for the adjudicator)")


def merge(a_path: Path, b_path: Path, adjudicated_path: Path, out: Path) -> None:
    """Agreeing pairs keep their label; a disagreement takes the adjudicator's. Labels are per
    pair_id, so reader B's swapped sheet needs no flip."""
    a, b, adjudicated = read_labels(a_path), read_labels(b_path), read_labels(adjudicated_path)
    if only_one := sorted(set(a) ^ set(b)):
        raise SystemExit(f"{len(only_one)} pairs labelled by one reader only: {', '.join(only_one)}")
    disagree = sorted(p for p in a if a[p] != b[p])
    if missing := [p for p in disagree if p not in adjudicated]:
        raise SystemExit(f"{len(missing)} disagreements have no adjudicated label: {', '.join(missing)}")
    merged = {p: adjudicated[p] if p in disagree else a[p] for p in sorted(a)}
    out = outside_repo(out)
    out.write_text("".join(json.dumps({"pair_id": p, "label": "yes" if v else "no"}) + "\n" for p, v in merged.items()))
    print(f"wrote {len(merged)} labels to {out}: {len(merged) - len(disagree)} agreed, {len(disagree)} adjudicated")


async def _details(factory: async_sessionmaker, ids: list) -> dict:
    out = {}
    for i in range(0, len(ids), CHUNK):
        async with factory() as s:
            out |= {r.id: r._asdict() for r in await s.execute(sa_text(DETAILS), {"ids": ids[i : i + CHUNK]})}
    return out


async def sample(out: Path, days: int, walk: int, seed: int) -> None:
    out = outside_repo(out)
    if (out / "key.json").exists():
        raise SystemExit(f"{out / 'key.json'} exists: a drawn key is evidence, pick another --out")
    if not (url := os.environ.get("PROD_RO_DATABASE_URL")):
        raise SystemExit("PROD_RO_DATABASE_URL is not set: load the read-only role's env file first (see the docstring)")
    rng = random.Random(seed)
    engine = create_async_engine(
        engine_url(url), pool_size=1,
        connect_args={"server_settings": {  # the role is read-only too; a failed statement is counted and skipped
            "default_transaction_read_only": "on", "statement_timeout": STATEMENT_TIMEOUT}},
    )
    factory = async_sessionmaker(engine)
    try:
        window, walked = await _walked(factory, days, walk, rng)
        found, failed = await _found(factory, walked)
        cand = await _details(factory, sorted({f[1] for f in found}))
    finally:
        await engine.dispose()
    pairs = [
        {"new_id": str(art["id"]), "candidate_id": str(c), "cont_dup": cd, "coverage_candidate": cc,
         "language_new": art["language"], "language_candidate": cand[c]["language"],
         "templated": templated(art, cand[c]), "asymmetric": asymmetric(n_own, n_cand),
         "shingles_own": n_own, "shingles_candidate": n_cand, "new": art, "candidate": cand[c]}
        for art, c, cd, cc, n_own, n_cand in found
        if c in cand and art["publisher"] != cand[c]["publisher"]  # cross-publisher only
    ]
    drawn, populations = draw(pairs, rng)
    key, a, b = sheets(drawn, rng)
    _write(out, a, b, {
        "seed": seed, "window": window, "walked": len(walked), "failed_queries": failed, "bands": BAND_NAMES,
        "quotas": {"bands": BAND_QUOTAS, **STRATA}, "text_chars": MAX_EXTRACT_CHARS,
        "populations": populations, "pairs": key})
    print(f"walked {len(walked)}, {failed} failed; cross-publisher pairs by band: {populations}")


async def _walked(factory: async_sessionmaker, days: int, walk: int, rng: random.Random) -> tuple[list[str], dict]:
    """The window ([start, end] ISO) and its walked articles' details; walk 0 = every one."""
    async with factory() as s:
        end = (await s.execute(sa_text("SELECT max(fetched_at) FROM articles"))).scalar_one()
        if end is None:
            raise SystemExit("no articles to sample: the articles table is empty")
        start = end - timedelta(days=days)
        ids = sorted((await s.execute(sa_text(
            "SELECT id FROM articles WHERE fetched_at > :start AND fetched_at <= :end"),
            {"start": start, "end": end})).scalars())
    walked = await _details(factory, rng.sample(ids, min(walk, len(ids)) if walk else len(ids)))
    return [start.isoformat(), end.isoformat()], walked


async def _found(factory: async_sessionmaker, walked: dict) -> tuple[list[tuple], int]:
    """(article, candidate id, cont_dup, coverage_candidate, shingles own, shingles candidate) at or
    above the lowest band, as the pipeline would have scored them, and the failed query count."""
    found, failed = [], 0
    for n, art in enumerate(walked.values(), 1):
        text = (art["text"] or "")[:MAX_EXTRACT_CHARS]  # as enrichment/consumer._origin_of reads it
        own = shingles(strip_dateline(text))
        if len(own) < MIN_SHINGLES:
            continue
        try:
            async with factory() as s:
                cands = await find_candidates(s, art["raw_item_id"], art["title"] or "", MAX_EXTRACT_CHARS,
                                              as_of=art["fetched_at"])
        except SQLAlchemyError as exc:
            failed += 1
            print(f"candidate query failed ({type(exc).__name__}); article skipped")
            continue
        for c in cands:
            if len(c.shingles) >= MIN_SHINGLES and (cov := coverage(own, c.shingles))[0] >= BANDS[0][0]:
                found.append((art, c.id, *cov, len(own), len(c.shingles)))
        if n % 500 == 0:
            print(f"walked {n} of {len(walked)}", flush=True)
    return found, failed


def _write(out: Path, a: list[dict], b: list[dict], key: dict) -> None:
    """The sheets and the readers' instructions in out/sheets, the key beside that folder, not in it."""
    (out / "sheets").mkdir(parents=True, exist_ok=True)
    for name, rows in (("sheet_a.jsonl", a), ("sheet_b.jsonl", b)):
        (out / "sheets" / name).write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    (out / "sheets" / "instructions.md").write_text(INSTRUCTIONS)
    (out / "key.json").write_text(json.dumps(key, indent=1))
    print(f"wrote {len(key['pairs'])} pairs: {out / 'sheets'} for the readers, {out / 'key.json'} kept from them")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sample", action="store_true")
    ap.add_argument("--out", type=Path)
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--walk", type=int, default=WALK)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--score", action="store_true")
    ap.add_argument("--key", type=Path)
    ap.add_argument("--labels", type=Path)
    ap.add_argument("--agreement", nargs=2, type=Path, metavar=("A", "B"))
    ap.add_argument("--merge", nargs=3, type=Path, metavar=("A", "B", "ADJUDICATED"))
    a = ap.parse_args()
    if a.sample:
        asyncio.run(sample(a.out or OUT, a.days, a.walk, a.seed))
    elif a.merge and a.out:
        merge(*a.merge, a.out)
    elif a.score and a.key and a.labels:
        score(a.key, a.labels)
    elif a.agreement:
        agree(*a.agreement)
    else:
        ap.error("--sample [--out DIR] | --score --key KEY --labels LABELS | --agreement A B"
                 " | --merge A B ADJUDICATED --out LABELS")


if __name__ == "__main__":
    main()
