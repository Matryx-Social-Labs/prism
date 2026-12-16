"""Labels for origin detection (T-014): is the new article another outlet's copy of an earlier text?

The pipeline (enrichment/origin.py) calls an article a copy when cont_dup — the share
of its own shingles found in an earlier root — is at or above ORIGIN_MIN_CONTAINMENT.
These labels set that bar. The protocol is evidence/t014/plan-review.md §2.

  set -a; . ~/prism-program/secrets/prod-ro.env; set +a      # PROD_RO_DATABASE_URL, the read-only role
  uv run python -m tools.gold_origin --sample [--days 7] [--walk 6000] [--seed 7] [--out DIR]
  uv run python -m tools.gold_origin --score --key DIR/key.json --labels DIR/labels.jsonl
  uv run python -m tools.gold_origin --agreement DIR/labels_a.jsonl DIR/labels_b.jsonl

--sample walks a seeded random sample of the window's articles; for each, the
pipeline's own candidate query as of the moment it was read (find_candidates,
as_of), cross-publisher pairs only (sub-editions folded to the publisher), cont_dup
by the pipeline's functions. It draws up to BAND_QUOTA pairs per fixed band and a
templated stratum, and writes sheet_a.jsonl (A = the new article), sheet_b.jsonl
(A and B swapped, another order) and key.json (ids, scores, draw probabilities,
populations: keep it from the readers). DIR defaults outside the repository and
may not be inside it: the repository is public and the sheets carry article text.

Labels are {"pair_id", "label": "yes" | "no" | "unsure"}; "yes" needs the same
incident AND the same text; unsure counts as no.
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
from math import sqrt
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
BAND_QUOTA = 30
TEMPLATED_QUOTA = 20
THRESHOLDS = (0.5, 0.6, 0.7, 0.8, 0.9)
CLAIM_MIN_N = 40  # 0 false positives in at least 40 pairs above t (plan-review §2.1)
TEXT_CHARS = 4000  # both sides cut the same
WALK = 6000
CHUNK = 200
Z95 = 1.96
LABELS = {"yes": True, "no": False, "unsure": False}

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


def templated(new: dict, candidate: dict) -> bool:
    """Published on different days (IST), or the new text carries numbers the candidate
    lacks: a copy's numbers are all in its origin, a template's next edition's are not."""
    days = {d.astimezone(IST).date() for d in (new["published_at"], candidate["published_at"]) if d}
    numbers = (set(re.findall(r"\d+", strip_dateline(x["text"]))) for x in (new, candidate))
    return len(days) == 2 or bool(next(numbers) - next(numbers))


def draw(pairs: list[dict], rng: random.Random) -> tuple[list[dict], dict[str, int]]:
    """Up to BAND_QUOTA pairs per band, then up to TEMPLATED_QUOTA of the templated pairs
    the bands did not take. A pair's draw probability is its chance of being in either."""
    by_band: dict[str, list[dict]] = defaultdict(list)
    for p in pairs:
        if band := band_of(p["cont_dup"]):
            by_band[band].append(p | {"band": band})
    populations = {b: len(by_band[b]) for b in BAND_NAMES}
    in_band = {b: min(BAND_QUOTA, n) / n if n else 0.0 for b, n in populations.items()}
    drawn = [p | {"stratum": "band"} for b in BAND_NAMES for p in rng.sample(by_band[b], min(BAND_QUOTA, len(by_band[b])))]
    taken = {(p["new_id"], p["candidate_id"]) for p in drawn}
    every_templated = [p for b in BAND_NAMES for p in by_band[b] if p["templated"]]
    left = [p for p in every_templated if (p["new_id"], p["candidate_id"]) not in taken]
    drawn += [p | {"stratum": "templated"} for p in rng.sample(left, min(TEMPLATED_QUOTA, len(left)))]
    # shortcut: the templated remainder is taken as fixed (it depends on the band draw); exact enough at these sizes
    q = min(TEMPLATED_QUOTA, len(left)) / len(left) if left else 0.0
    out = [p | {"draw_probability": in_band[p["band"]] + (1 - in_band[p["band"]]) * q if p["templated"]
                else in_band[p["band"]]} for p in drawn]
    return out, populations | {"templated": len(every_templated), "templated_left": len(left)}


def sheets(drawn: list[dict], rng: random.Random) -> tuple[dict[str, dict], list[dict], list[dict]]:
    """The key, sheet A (A = the new article) and sheet B (swapped, another order)."""
    ids: set[str] = set()
    while len(ids) < len(drawn):
        ids.add(f"{rng.getrandbits(40):010x}")
    key, a = {}, []
    # Pairs shuffled before the ids: drawn in band order, sorted ids would encode the band.
    for pid, p in zip(sorted(ids), rng.sample(drawn, len(drawn)), strict=True):
        key[pid] = {k: p[k] for k in ("new_id", "candidate_id", "band", "stratum", "cont_dup", "coverage_candidate",
                                      "language_new", "language_candidate", "templated", "draw_probability")}
        key[pid]["b_swapped"] = True
        a.append({"pair_id": pid, "title_a": p["new"]["title"], "text_a": p["new"]["text"][:TEXT_CHARS],
                  "title_b": p["candidate"]["title"], "text_b": p["candidate"]["text"][:TEXT_CHARS]})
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
    return f"0.98 claim: {'MET' if n >= CLAIM_MIN_N and k == n else 'NOT MET'}"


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
            if r["false_positives"]:
                print(f"  false positives: {', '.join(r['false_positives'])}")


def agree(a_path: Path, b_path: Path) -> None:
    raw, k, disagree = agreement(read_labels(a_path), read_labels(b_path))
    print(f"raw agreement {_fmt(raw)}, Cohen's kappa {_fmt(k)}, {len(disagree)} disagreements")
    out = outside_repo(a_path.with_name("disagreements.txt"))
    out.write_text("".join(f"{p}\n" for p in disagree))
    print(f"wrote {out} (for the adjudicator)")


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
        connect_args={"server_settings": {"default_transaction_read_only": "on"}},  # the role is read-only too
    )
    factory = async_sessionmaker(engine)
    try:
        async with factory() as s:
            end = (await s.execute(sa_text("SELECT max(fetched_at) FROM articles"))).scalar_one()
            if end is None:
                raise SystemExit("no articles to sample: the articles table is empty")
            start = end - timedelta(days=days)
            ids = sorted((await s.execute(sa_text(
                "SELECT id FROM articles WHERE fetched_at > :start AND fetched_at <= :end"),
                {"start": start, "end": end})).scalars())
        walked = await _details(factory, rng.sample(ids, min(walk, len(ids))))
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
                    found.append((art, c.id, *cov))
            if n % 500 == 0:
                print(f"walked {n} of {len(walked)}", flush=True)
        cand = await _details(factory, sorted({c for _, c, _, _ in found}))
    finally:
        await engine.dispose()
    pairs = [
        {"new_id": str(art["id"]), "candidate_id": str(c), "cont_dup": cd, "coverage_candidate": cc,
         "language_new": art["language"], "language_candidate": cand[c]["language"],
         "templated": templated(art, cand[c]), "new": art, "candidate": cand[c]}
        for art, c, cd, cc in found
        if c in cand and art["publisher"] != cand[c]["publisher"]  # cross-publisher only
    ]
    drawn, populations = draw(pairs, rng)
    key, a, b = sheets(drawn, rng)
    out.mkdir(parents=True, exist_ok=True)
    for name, rows in (("sheet_a.jsonl", a), ("sheet_b.jsonl", b)):
        (out / name).write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    (out / "key.json").write_text(json.dumps({
        "seed": seed, "window": [start.isoformat(), end.isoformat()], "walked": len(walked), "failed_queries": failed,
        "bands": BAND_NAMES, "quotas": {"band": BAND_QUOTA, "templated": TEMPLATED_QUOTA}, "text_chars": TEXT_CHARS,
        "populations": populations, "pairs": key}, indent=1))
    print(f"wrote {len(key)} pairs to {out} (sheet_a.jsonl, sheet_b.jsonl, key.json; keep the key from the readers)")
    print(f"walked {len(walked)}, {failed} failed; cross-publisher pairs by band: {populations}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sample", action="store_true")
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--walk", type=int, default=WALK)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--score", action="store_true")
    ap.add_argument("--key", type=Path)
    ap.add_argument("--labels", type=Path)
    ap.add_argument("--agreement", nargs=2, type=Path, metavar=("A", "B"))
    a = ap.parse_args()
    if a.sample:
        asyncio.run(sample(a.out, a.days, a.walk, a.seed))
    elif a.score and a.key and a.labels:
        score(a.key, a.labels)
    elif a.agreement:
        agree(*a.agreement)
    else:
        ap.error("--sample [--out DIR] | --score --key KEY --labels LABELS | --agreement A B")


if __name__ == "__main__":
    main()
