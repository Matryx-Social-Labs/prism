"""One vector a record, judged as it would serve (T-037 phase 3e-2b, measurement only; nothing is built).

The orchestrator's ruling (request 20261220-155812-T-037, A): judge RECORD_H (one halfvec a listed record, the
normalised mean of its articles' gists, built by tools/knn_latency_bench in the local container) blended with the
text tier as it would serve, against text-only (BASE_P, served today), on a FRESH blind query set, and propose a
build only if every clause of the bar holds (tasks/T-037-search.md, "Plan (phase 3e-2b)", fixed before any
result was read). The served form: BASE_P's list, then a tail of at most R records the text list lacks, nearest
first, each within the cap (the cross-fitted CAP_PERCENTILE of the other half's query-to-own-seed distance).

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a      # PROD_RO_DATABASE_URL (read-only role)
    export PRISM_EMBED_MODEL=intfloat/multilingual-e5-base PRISM_EMBED_DIM=768
    uv run python -m tools.record_knn_judge sample   # production: the seeds -> .context/tmp/p3i/picks.json
    #   (the queries are written by a model that sees only the picks -> .context/tmp/p3i/queries.json)
    uv run python -m tools.record_knn_judge write    # picks + queries -> tools/gold_search_fresh.jsonl
    uv run python -m tools.record_knn_judge run      # caps first, then the text list (production) and the kNN (local)
    uv run python -m tools.record_knn_judge prep     # production: blind judging batches with hidden controls
    uv run python -m tools.record_knn_judge apply    # the judges' files -> tools/gold_search_fresh.jsonl
    uv run python -m tools.record_knn_judge time     # local kNN pass at SHARE-2.0+T, production hydration EXPLAIN
    uv run python -m tools.record_knn_judge score    # MRR, the added rows' precision, the bar's verdict

Nothing is written to production: every production connection is read-only with a 5 s statement cap.
"""

from __future__ import annotations

import argparse
import asyncio
import collections
import json
import os
import random
import re
import secrets
import statistics
import time
from datetime import date
from pathlib import Path

import numpy as np
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.listing import LISTED
from api.queries.search import _page, contains
from api.routes.search import SEARCH_DEFAULT_LIMIT, search_words
from common.images import placeholders
from tools import knn_latency_bench as lat
from tools.search_bench import (
    GOLD,
    K,
    _engine,
    _read_jsonl,
    _search_once,
    apply_judgements,
    id_parity,
    nearest_rank,
    reciprocal_rank,
)

FRESH = Path(__file__).with_name("gold_search_fresh.jsonl")
OUT = Path(__file__).resolve().parents[1] / ".context" / "tmp" / "p3i"
R = 3  # tail rows: 3e-1's post hoc reading of the OLD set (3 rows at cap .175), never tuned on the fresh set
CAP_PERCENTILE = 0.65  # .175 was the old set's 65th percentile of seed distances (advisor 1)
EF = 100
DISK_MAX = lat.DISK_READ_PASS_MAX
BAR_MS = lat.BAR_MS
EMBED_P50_MS, EMBED_P95_MS = 12.99, 19.36  # the Railway worker container, request 20261220-160412-T-037
SALT, SAMPLE_N, DAYS, AS_OF = "3e-2b:", 8000, 90, "2026-12-20"
INDIAN = ("hi", "kn", "ml", "ta", "or")
COMPOSITION = {
    "en": {"known-item": 30, "entity": 20},
    **{lang: {"cross-language": 7, "entity": 3} for lang in ("hi", "kn", "ml")},
    **{lang: {"cross-language": 8, "entity": 2} for lang in ("ta", "or")},
}
SCRIPT = {"hi": "[\u0900-\u097f]", "kn": "[\u0c80-\u0cff]", "ml": "[\u0d00-\u0d7f]", "ta": "[\u0b80-\u0bff]",
          "or": "[\u0b00-\u0b7f]"}
FEED_ONLY = {"nvd", "cisa_kev"}
# The served kNN statement: the record table is kept listed-only by its writer, so nothing is joined.
KNN_SERVED = f"""SELECT event_id::text AS id, g <=> CAST($1 AS halfvec(768)) AS dist FROM record_h
    ORDER BY g <=> CAST($1 AS halfvec(768)) LIMIT {lat.KNN_RECORDS}"""
SAME = "Is this record about the specific happening the query describes? The same topic but a different event is NOT relevant."
NAMED = ("Is a person, organisation or place the query names a main actor of this record (not a passing mention)?")
QUESTION = {"known-item": SAME, "cross-language": SAME, "entity": NAMED}
BATCHES_R1, BATCHES_R2, CONTROLS_EN, CONTROLS_IN = 8, 4, 5, 5
HEADLINES_MAX, SNIPPET = 6, 200
JUDGE = "claude-sonnet-5-5 (blind, 3e-2b)"


# ---------------------------------------------------------------- pure parts (tests/test_record_knn_judge.py)

def serve(base: list[str], knn: list[str], rows: int = R) -> tuple[list[str], list[str]]:
    """(the top K as scored, the rows the tail adds): at most `rows` kNN records the WHOLE text list lacks."""
    shown = set(base)
    added = [e for e in dict.fromkeys(knn) if e not in shown][:rows]
    return (base[:K] + added)[:K], added


def bar(added: dict[str, tuple[int, int]], mrr: dict[str, float], wins: int, losses: int,
        groups: dict[str, dict[str, float]], per_language: dict[str, dict[str, float]],
        request_ms: float | None, disk_bytes: int | None) -> tuple[bool, list[str]]:
    """The build bar of ruling 20261220-155812 as plan 3e-2b reads it: (passes, the failed clauses)."""
    failed = []
    for reading, (rel, total) in added.items():
        if not total or rel * 3 < total:
            failed.append(f"(a) {reading}: {rel} of {total} added rows relevant, under 1 in 3")
    if mrr["SERVE"] - mrr["BASE_P"] < 0.10 - 1e-9 or wins < max(1, 3 * losses):
        failed.append(f"(b) MRR {mrr['SERVE']:.3f} vs {mrr['BASE_P']:.3f}, wins {wins} losses {losses}")
    worse = [g for g, v in {**groups, **per_language}.items() if v["SERVE"] < v["BASE_P"]]
    if worse:
        failed.append(f"(c) worse: {', '.join(worse)}")
    if request_ms is None or request_ms > BAR_MS:
        failed.append(f"(d) request step {request_ms} ms")
    if disk_bytes is None or disk_bytes > DISK_MAX:
        failed.append(f"(e) disk {disk_bytes} bytes")
    return not failed, failed


def _has_script(lang: str, title: str) -> bool:
    return len(re.findall(SCRIPT[lang], title or "")) > 3


def pick(cands: list[dict], excluded: set[str], composition: dict = COMPOSITION) -> list[dict]:
    """Seeds in sample order: each Indian language first (a headline tagged that language AND in its script),
    then English, a record taken once; feed-only and excluded records never."""
    free = [c for c in cands if c["id"] not in excluded and c["slugs"] and not set(c["slugs"]) <= FEED_ONLY]
    taken, out = set(), []
    for lang in [x for x in composition if x != "en"] + (["en"] if "en" in composition else []):
        want = sum(composition[lang].values())
        if lang == "en":
            fits = [c for c in free if re.search(r"[A-Za-z]{3}", c["title"] or "")]
        else:
            fits = [c for c in free if any(h.get("lang") == lang and _has_script(lang, h.get("title"))
                                           for h in c["headlines"])]
        got = [c for c in fits if c["id"] not in taken][:want]
        if len(got) < want:
            raise SystemExit(f"sample too small for {lang}: {len(got)} of {want}")
        taken |= {c["id"] for c in got}
        out += [{**c, "qlang": lang} for c in got]
    return out


def fresh_rows(picks: list[dict], queries: dict[str, dict], composition: dict = COMPOSITION,
               as_of: str = AS_OF) -> list[dict]:
    """The fresh gold rows, numbered per language in pick order; the writer's kinds must match the composition."""
    seq, out = collections.Counter(), []
    for p in picks:
        q = queries[p["id"]]
        if not q["query"].strip():
            raise SystemExit(f"empty query for {p['id']}")
        lang = p["qlang"]
        seq[lang] += 1
        src = "title, summary" + ("" if lang == "en" else f" and its {lang} headlines")
        out.append({"id": f"f-{lang}-{seq[lang]:02d}", "query": q["query"].strip(), "lang": lang, "kind": q["kind"],
                    "targets": [p["id"]], "judged": {p["id"]: True},
                    "provenance": f"model-written (claude-opus-5-5) {as_of} from production record {p['id']}'s {src}, "
                                  "as a reader would ask, no 3-word phrase copied; seed sampled by md5('3e-2b:' || id) "
                                  "among unmerged listed events first seen in the 90 days before 2026-12-20, none of the "
                                  "old gold set's; written without looking at search output (T-037 phase 3e-2b)"})
    have = collections.Counter((r["lang"], r["kind"]) for r in out)
    want = collections.Counter({(lang, kind): n for lang, kinds in composition.items() for kind, n in kinds.items()})
    if have != want:
        raise SystemExit(f"composition differs: {dict(have)} vs {dict(want)}")
    return out


def batch_passes(agreed: int, total: int) -> bool:
    """A judging batch counts when at least 9 in 10 of its hidden controls agree with the truth."""
    return total > 0 and agreed * 10 >= total * 9


def combine(first: dict[tuple, bool], second: dict[tuple, bool], tail: set[tuple]) -> list[dict]:
    """The judgements to apply: a tail row is relevant only if both judges say so, and stays unjudged without a
    second verdict; any other row takes its one judge's verdict."""
    out = []
    for pair, v in first.items():
        if pair in tail:
            if pair not in second:
                continue
            v = v and second[pair]
        out.append({"id": pair[0], "event_id": pair[1], "relevant": v})
    return out


def _caps(seed_dist: dict[str, float]) -> dict[int, float | None]:
    """Per id-parity half: the CAP_PERCENTILE of the OTHER half's seed distances (no query fits its own cap)."""
    return {h: nearest_rank([d for q, d in seed_dist.items() if id_parity(q) != h], CAP_PERCENTILE) for h in (0, 1)}


# ---------------------------------------------------------------- files and connections

def _save(name: str, data) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, indent=1, ensure_ascii=False, default=str))


def _load(name: str):
    return json.loads((OUT / name).read_text())


def _write_jsonl(path: Path, rows: list[dict]) -> None:
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))


def _prod_engine():
    return _engine(os.environ["PROD_RO_DATABASE_URL"])


# ---------------------------------------------------------------- sample, write

async def sample() -> None:
    old = _read_jsonl(GOLD)
    excluded = {e for r in old for e in [*r["targets"], *r["judged"]]}
    local = await lat._local()
    try:
        in_record_h = {r[0] for r in await local.fetch("SELECT event_id::text FROM record_h")}
    finally:
        await local.close()
    prod = await lat._prod()
    try:
        ids = [r[0] for r in await prod.fetch(
            "SELECT id::text FROM events WHERE merged_into IS NULL AND first_seen_at > $1::date - $2::int "
            "ORDER BY md5($3 || id::text) LIMIT $4", date.fromisoformat(AS_OF), DAYS, SALT, SAMPLE_N)]
        keep = [i for i in ids if i in in_record_h]
        rows = {}
        for i in range(0, len(keep), 300):
            for r in await prod.fetch(
                    "SELECT id::text, title, summary, projection->'headlines' AS heads, projection->'source_slugs' AS slugs "
                    "FROM events WHERE id = ANY($1::uuid[])", keep[i:i + 300]):
                rows[r["id"]] = r
    finally:
        await prod.close()
    cands = [{"id": i, "title": rows[i]["title"], "summary": rows[i]["summary"],
              "headlines": json.loads(rows[i]["heads"] or "[]"), "slugs": json.loads(rows[i]["slugs"] or "[]")}
             for i in keep if i in rows]
    picks = pick(cands, excluded)
    _save("picks.json", picks)
    print(f"sampled {len(ids)}, in record_h {len(keep)}, candidates {len(cands)}, picks {len(picks)}")


def write() -> None:
    rows = fresh_rows(_load("picks.json"), _load("queries.json"))
    _write_jsonl(FRESH, rows)
    print(f"{len(rows)} rows -> {FRESH.name}", dict(collections.Counter((r["lang"], r["kind"]) for r in rows)))


# ---------------------------------------------------------------- run: caps first, then the lists

async def _embed(gold: list[dict]) -> dict[str, np.ndarray]:
    from common.embeddings import embed_query
    return {r["id"]: np.array(await embed_query(r["query"]), dtype=np.float32) for r in gold}


async def run() -> None:
    gold = _read_jsonl(FRESH)
    vecs = await _embed(gold)
    _save("vectors.json", {q: v.tolist() for q, v in vecs.items()})
    local = await lat._local()
    try:
        seed_dist = {r["id"]: float(await local.fetchval(
            "SELECT g <=> CAST($1 AS halfvec(768)) FROM record_h WHERE event_id = $2::uuid", vecs[r["id"]],
            r["targets"][0])) for r in gold}
        caps = _caps(seed_dist)
        _save("caps.json", {"caps": caps, "seed_dist": seed_dist, "percentile": CAP_PERCENTILE})
        print("caps fixed before any list is formed:", caps, flush=True)
        knn = {r["id"]: [(x["id"], float(x["dist"])) for x in await lat._fetch(local, KNN_SERVED, vecs[r["id"]], EF)]
               for r in gold}
    finally:
        await local.close()
    eng = _prod_engine()
    base, errors = {}, {}
    try:
        async with AsyncSession(eng) as db:
            for r in gold:
                for attempt in (1, 2):  # one run; a failed run is retried once
                    try:
                        rows, _, _ = await _search_once(db, r, True, [0])
                        base[r["id"]] = [str(x["id"]) for x in rows][:SEARCH_DEFAULT_LIMIT]
                        break
                    except Exception as exc:  # noqa: BLE001 — a timeout is a result here, not a crash
                        await db.rollback()
                        errors[f"{r['id']} {attempt}"] = f"{type(exc).__name__}"
                base.setdefault(r["id"], [])
            ids = sorted({e for rows in knn.values() for e, _ in rows})
            live = set()
            for i in range(0, len(ids), 500):
                live |= {str(x[0]) for x in (await db.execute(text(
                    f"SELECT e.id FROM events e JOIN event_listing l ON l.event_id = e.id AND {LISTED} "
                    "WHERE e.merged_into IS NULL AND e.id = ANY(CAST(:ids AS uuid[]))"), {"ids": ids[i:i + 500]})).all()}
    finally:
        await eng.dispose()
    out = {}
    for r in gold:
        q, cap = r["id"], caps[id_parity(r["id"])]
        capped = [e for e, d in knn[q] if e in live and cap is not None and d <= cap]
        top, added = serve(base[q], capped)
        out[q] = {"base": base[q], "knn": knn[q], "dropped": [e for e, _ in knn[q] if e not in live],
                  "serve_top": top, "serve_added": added, "fill_top": serve(base[q], capped, rows=K)[0]}
    _save("run.json", {"lists": out, "errors": errors})
    judged = {r["id"]: r["judged"] for r in gold}
    pairs = sorted({(q, e) for q, v in out.items() for e in [*v["base"][:K], *v["serve_added"], *v["fill_top"]]
                    if e not in judged[q]})
    tail = {(q, e) for q, v in out.items() for e in v["serve_added"]}
    _write_jsonl(OUT / "unjudged.jsonl", [{"id": q, "event_id": e, "tail": (q, e) in tail} for q, e in pairs])
    print(f"text failures {len(errors)} · kNN ids not live {len(ids) - len(live)} · unjudged pairs {len(pairs)} "
          f"(tail {len(tail & set(pairs))})")


# ---------------------------------------------------------------- prep and apply: blind judging

def _shown(doc: dict) -> dict:
    heads = [h.strip() for h in (doc["heads"] or "").split("\n") if h.strip()]
    heads = list(dict.fromkeys(h for h in heads if h != doc["title"]))[:HEADLINES_MAX]
    return {"title": doc["title"], "summary": (doc["summary"] or "")[:SNIPPET], "headlines": heads}


async def _controls(db: AsyncSession, gold: dict[str, dict], taken: set, rng: random.Random) -> list[tuple]:
    """(query id, event id, truth, lang): per language, half own-seed (known relevant), half another query's seed
    whose search document holds none of the query's words (known not)."""
    async def holds_none(query: str, eid: str) -> bool:
        words = search_words(query)
        params = {f"w{i}": contains(w) for i, w in enumerate(words)} | {"id": eid}
        any_word = " OR ".join(f"s.doc ILIKE :w{i}" for i in range(len(words))) or "false"
        sql = f"SELECT count(*) FROM event_search s WHERE s.event_id = CAST(:id AS uuid) AND ({any_word})"
        return (await db.execute(text(sql), params)).scalar() == 0

    want = {"en": BATCHES_R1 * CONTROLS_EN, **dict.fromkeys(INDIAN, BATCHES_R1 * CONTROLS_IN // len(INDIAN))}
    out = []
    for lang, n in want.items():
        qs = sorted(q for q, r in gold.items() if r["lang"] == lang)
        rng.shuffle(qs)
        out += [(q, gold[q]["targets"][0], True, lang) for q in qs[: n // 2]]
        for q in qs[n // 2: n]:
            for other in [o for o in qs if o != q]:
                eid = gold[other]["targets"][0]
                if eid not in gold[q]["judged"] and (q, eid) not in taken and await holds_none(gold[q]["query"], eid):
                    out.append((q, eid, False, lang))
                    break
            else:
                raise SystemExit(f"no clearly unrelated seed for {q}")
    return out


def _deal(rows: list[dict], controls: list[tuple], batches: int, rnd: str, row, key: dict, rng: random.Random) -> None:
    """Shuffle real rows over `batches` files, CONTROLS_EN + CONTROLS_IN controls each, true and false alternating."""
    def dealt(group):
        t, f = [c for c in group if c[2]], [c for c in group if not c[2]]
        rng.shuffle(t), rng.shuffle(f)
        return [c for pair in zip(t, f, strict=True) for c in pair]
    en, ind = dealt([c for c in controls if c[3] == "en"]), dealt([c for c in controls if c[3] != "en"])
    rng.shuffle(rows)
    for b in range(batches):
        mine = en[b * CONTROLS_EN:(b + 1) * CONTROLS_EN] + ind[b * CONTROLS_IN:(b + 1) * CONTROLS_IN]
        out = list(rows[b::batches])
        for q, eid, truth, _lang in mine:
            r = row(q, eid)
            out.append(r)
            key[r["id"]] = {"query_id": q, "event_id": eid, "control": True, "truth": truth}
        rng.shuffle(out)
        for r in out:
            key[r["id"]]["batch"] = f"{rnd}_{b + 1}"
        (OUT / "judge").mkdir(parents=True, exist_ok=True)
        _write_jsonl(OUT / "judge" / f"judge_{rnd}_{b + 1}.jsonl", out)


async def prep() -> None:
    gold = {r["id"]: r for r in _read_jsonl(FRESH)}
    real = _read_jsonl(OUT / "unjudged.jsonl")
    taken = {(u["id"], u["event_id"]) for u in real}
    rng = random.Random(20261220)
    eng = _prod_engine()
    try:
        async with AsyncSession(eng) as db:
            controls = await _controls(db, gold, taken, rng)
            ids = sorted({u["event_id"] for u in real} | {c[1] for c in controls})
            docs = {d["id"]: d for d in (await db.execute(text(
                "SELECT e.id::text AS id, e.title, e.summary, substr(s.doc, s.core + 2) AS heads FROM events e "
                "LEFT JOIN event_search s ON s.event_id = e.id WHERE e.id = ANY(CAST(:ids AS uuid[]))"),
                {"ids": ids})).mappings().all()}
    finally:
        await eng.dispose()
    if missing := [e for e in ids if e not in docs]:
        raise SystemExit(f"records not found: {missing}")
    key: dict[str, dict] = {}

    def row(q: str, eid: str) -> dict:
        g = gold[q]
        return {"id": secrets.token_hex(6), "query": g["query"], "lang": g["lang"], "question": QUESTION[g["kind"]],
                **_shown(docs[eid])}

    def reals(pairs: list[dict]) -> list[dict]:
        out = []
        for u in pairs:
            r = row(u["id"], u["event_id"])
            key[r["id"]] = {"query_id": u["id"], "event_id": u["event_id"], "control": False, "tail": u["tail"]}
            out.append(r)
        return out

    _deal(reals(real), controls, BATCHES_R1, "r1", row, key, rng)
    # Round 2: a second, independent judge on every tail row (fresh ids; _deal takes the first controls of each
    # true/false-alternating group, so its batches get the same balance from the same pairs, reshuffled).
    _deal(reals([u for u in real if u["tail"]]), controls, BATCHES_R2, "r2", row, key, rng)
    _save("judge_key.json", key)
    print(f"real pairs {len(real)} (tail {sum(u['tail'] for u in real)}) · controls {len(controls)}")


def apply() -> None:
    key = _load("judge_key.json")
    verdicts: dict[str, dict[tuple, bool]] = {"r1": {}, "r2": {}}
    report = {}
    for batch in sorted({k["batch"] for k in key.values()}):
        rnd = batch.split("_")[0]
        files = sorted((OUT / "judge").glob(f"judged_{batch}[._]*jsonl"))  # judged_r1_3.jsonl, then a re-judge _b
        if not files:
            report[batch] = "missing"
            continue
        got = {j["id"]: j["relevant"] for j in _read_jsonl(files[-1])}
        mine = [i for i, k in key.items() if k["batch"] == batch]
        if set(got) != set(mine) or not all(isinstance(v, bool) for v in got.values()):
            raise SystemExit(f"{files[-1].name}: rows differ from the batch or a verdict is not true/false")
        ctl = [i for i in mine if key[i]["control"]]
        agreed = sum(got[i] == key[i]["truth"] for i in ctl)
        report[batch] = f"{files[-1].name} controls {agreed}/{len(ctl)}"
        if batch_passes(agreed, len(ctl)):
            verdicts[rnd] |= {(key[i]["query_id"], key[i]["event_id"]): got[i] for i in mine if not key[i]["control"]}
        else:
            report[batch] += " FAILED: its rows stay unjudged"
    tail = {(k["query_id"], k["event_id"]) for k in key.values() if not k["control"] and k.get("tail")}
    judgements = combine(verdicts["r1"], verdicts["r2"], tail)
    _write_jsonl(FRESH, apply_judgements(_read_jsonl(FRESH), judgements, JUDGE))
    _save("apply_report.json", report)
    print(json.dumps(report, indent=1), f"\n{len(judgements)} judgements applied")


# ---------------------------------------------------------------- time: the request step's figures

async def _hydrate_plan(db: AsyncSession, ids: list[str], ph: list) -> dict:
    """EXPLAIN (ANALYZE, BUFFERS) of the search page's own row query (_page) for these ids, captured on the way out."""
    def explain(conn, cursor, statement, parameters, context, executemany):
        return "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + statement, parameters

    sync = (await db.connection()).sync_connection
    event.listen(sync, "before_cursor_execute", explain, retval=True)
    try:
        rows = await _page(db, {"ids": ids, "placeholders": ph}, "",
                           "SELECT unnest(CAST(:ids AS uuid[])) AS id, 0 AS tier", len(ids))
    finally:
        event.remove(sync, "before_cursor_execute", explain)
    plan = rows[0]["QUERY PLAN"]
    plan = (json.loads(plan) if isinstance(plan, str) else plan)[0]
    return {"ms": plan["Execution Time"] + plan["Planning Time"], "read": plan["Plan"].get("Shared Read Blocks", 0),
            "hit": plan["Plan"].get("Shared Hit Blocks", 0)}


async def timing() -> None:
    lists = _load("run.json")["lists"]
    vecs = [(q, np.array(v, dtype=np.float32)) for q, v in _load("vectors.json").items()]
    await lat._restart_cold(lat.WARM_CAP)
    try:
        cap = lat.share_cap_bytes(int(lat._cgroup("memory.current")), 2.0)
        lat._docker("update", "--memory", str(cap), "--memory-swap", str(cap), lat.CONTAINER)
        conn = await lat._local()
        try:
            await conn.execute("SELECT pg_prewarm('ix_record_h', 'read')")
            await conn.execute("SELECT pg_prewarm('record_h', 'read')")
            for v in lat._load("vectors.json")["warmup"]:
                await lat._fetch(conn, KNN_SERVED, np.array(v, dtype=np.float32), EF)
            disk0, walls = lat._disk_read_bytes(), []
            for _, v in vecs:
                t0 = time.perf_counter()
                await lat._fetch(conn, KNN_SERVED, v, EF)
                walls.append((time.perf_counter() - t0) * 1000)
            disk1 = lat._disk_read_bytes()
        finally:
            await conn.close()
    finally:
        lat._docker("update", "--memory", str(lat.WARM_CAP), "--memory-swap", str(lat.WARM_CAP), lat.CONTAINER)
    eng = _prod_engine()
    hyd = {}
    try:
        async with AsyncSession(eng) as db:
            ph = list(await placeholders(db))
            for q, v in lists.items():
                if v["serve_added"]:
                    hyd[q] = await _hydrate_plan(db, v["serve_added"], ph)
                    await db.rollback()
    finally:
        await eng.dispose()
    _save("time.json", {"knn_ms": walls, "knn_disk_bytes": None if disk0 is None or disk1 is None else disk1 - disk0,
                        "hydrate": hyd, "cap_bytes": cap})
    print(f"kNN p50 {statistics.median(walls):.1f} ms here · hydrations {len(hyd)}")


# ---------------------------------------------------------------- score

def _mean(xs: list[float]) -> float:
    return statistics.fmean(xs) if xs else 0.0


def score() -> None:
    gold = {r["id"]: r for r in _read_jsonl(FRESH)}
    run_out = _load("run.json")
    if failed := sorted(k.split()[0] for k in run_out["errors"] if k.endswith(" 2")):
        raise SystemExit(f"text search failed twice for {failed}: no served list to score (re-run `run`)")
    lists = run_out["lists"]
    unjudged = {(q, e) for q, v in lists.items() for e in [*v["base"][:K], *v["serve_added"], *v["fill_top"]]
                if e not in gold[q]["judged"]}
    if unjudged:
        raise SystemExit(f"{len(unjudged)} shown rows are unjudged (a failed batch or a missing second verdict): "
                         "verdict void until they are judged")
    factor = lat.cpu_factor(lat._load("calib-prod.json"), lat._load("calib-local.json"))
    arms = {"BASE_P": lambda v: v["base"][:K], "SERVE": lambda v: v["serve_top"], "FILL": lambda v: v["fill_top"]}
    rr = {a: {q: reciprocal_rank(f(lists[q]), gold[q]["judged"]) for q in gold} for a, f in arms.items()}
    sel = {"overall": lambda r: True, "en": lambda r: r["lang"] == "en", "indian": lambda r: r["lang"] != "en",
           **{k: (lambda r, k=k: r["kind"] == k) for k in ("known-item", "entity", "cross-language")},
           **{lang: (lambda r, lang=lang: r["lang"] == lang) for lang in INDIAN}}
    table = {g: {a: _mean([rr[a][q] for q, r in gold.items() if f(r)]) for a in arms} for g, f in sel.items()}
    wins = sum(rr["SERVE"][q] > rr["BASE_P"][q] for q in gold)
    losses = sum(rr["SERVE"][q] < rr["BASE_P"][q] for q in gold)

    def added(f) -> tuple[int, int]:
        rows = [(q, e) for q, r in gold.items() if f(r) for e in lists[q]["serve_added"]]
        return sum(gold[q]["judged"].get(e) is True for q, e in rows), len(rows)

    adds = {"all": added(lambda r: True), "non-entity": added(lambda r: r["kind"] != "entity")}
    info = {"indian": added(sel["indian"]), "cross-language": added(sel["cross-language"])}
    t = _load("time.json")
    hyd = [h["ms"] for h in t["hydrate"].values()]
    knn50, knn95 = statistics.median(t["knn_ms"]), nearest_rank(t["knn_ms"], 0.95)
    h50, h95 = (statistics.median(hyd), nearest_rank(hyd, 0.95)) if hyd else (0.0, 0.0)
    req50, req95 = EMBED_P50_MS + knn50 * factor + h50, EMBED_P95_MS + knn95 * factor + h95
    disk = None if t["knn_disk_bytes"] is None else \
        t["knn_disk_bytes"] + sum(h["read"] for h in t["hydrate"].values()) * 8192
    ok, failed = bar(adds, table["overall"], wins, losses,
                     {g: table[g] for g in ("indian", "cross-language")}, {lang: table[lang] for lang in INDIAN},
                     req50, disk)
    print("Under TAIL a kNN row only fills a place the text list leaves empty, so (b)'s wins clause and (c) cannot fail.")
    print(f"{'group':15} {'n':>3}  BASE_P  SERVE   FILL (information)")
    for g, f in sel.items():
        n = sum(f(r) for r in gold.values())
        print(f"{g:15} {n:3}  {table[g]['BASE_P']:.3f}   {table[g]['SERVE']:.3f}   {table[g]['FILL']:.3f}")
    print(f"SERVE vs BASE_P wins {wins} losses {losses}")
    for name, (rel, tot) in {**adds, **{f'{k} (information)': v for k, v in info.items()}}.items():
        print(f"added rows relevant, {name}: {rel} of {tot}" + (f" ({rel / tot:.2f})" if tot else ""))
    print(f"request step p50 {req50:.1f} ms = embed {EMBED_P50_MS} + kNN {knn50:.1f} x {factor:.2f} + hydrate {h50:.1f}"
          f" (n {len(hyd)}); p95 form {req95:.1f} ms{' OVER 60 (information)' if req95 > BAR_MS else ''}")
    print(f"disk read in the pass: {disk} bytes (limit {DISK_MAX}); kNN {t['knn_disk_bytes']}, hydration read blocks "
          f"{sum(h['read'] for h in t['hydrate'].values())} x 8 KiB")
    print("VERDICT:", "BUILD PROPOSED (every clause holds)" if ok else "B — " + " | ".join(failed))
    _save("score.json", {"mrr": table, "wins": wins, "losses": losses, "added": adds, "added_info": info,
                         "request_p50_ms": req50, "request_p95_ms": req95, "disk_bytes": disk, "factor": factor,
                         "pass": ok, "failed": failed})


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("step", choices=["sample", "write", "run", "prep", "apply", "time", "score"])
    step = parser.parse_args().step
    sync_steps = {"write": write, "apply": apply, "score": score}
    async_steps = {"sample": sample, "run": run, "prep": prep, "time": timing}
    if step in sync_steps:
        sync_steps[step]()
    else:
        asyncio.run(async_steps[step]())


if __name__ == "__main__":
    main()
