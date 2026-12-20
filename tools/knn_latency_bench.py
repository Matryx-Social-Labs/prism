"""kNN latency study (T-037 phase 3e-2a, measurement only): can a gist kNN answer inside production's memory?

The orchestrator's ruling (note 20261220-135949): an index option passes only if the request step (the query
embedded in the api + the kNN statement) is within BAR_MS at p50, at Postgres 6 GB with the search index inside
its 2.0 GB share (T-091 "## Search index budget"). This tool copies the vectors and the join's tables out of
production through the read-only role into a local, memory-capped Postgres container, builds each index option
there and times the kNN statement of tools/search_bench (3e-1) against it. Nothing is written to production.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a      # PROD_RO_DATABASE_URL
    uv run python -m tools.knn_latency_bench catalog            # production: versions, settings, index definitions
    uv run python -m tools.knn_latency_bench calibrate --prod   # production: CPU statements, no table
    uv run python -m tools.knn_latency_bench up --image pgvector/pgvector:<tag>
    uv run python -m tools.knn_latency_bench copy               # production -> the container, resumable
    uv run python -m tools.knn_latency_bench validate           # production: FULL's EXPLAIN blocks, 10 queries
    uv run python -m tools.knn_latency_bench calibrate          # the container
    uv run python -m tools.knn_latency_bench build              # every option's table and index
    PRISM_EMBED_MODEL=intfloat/multilingual-e5-base PRISM_EMBED_DIM=768 \\
        uv run python -m tools.knn_latency_bench embed          # query + warm-up vectors, embed time, model memory
    uv run python -m tools.knn_latency_bench exact              # the recall reference (no index)
    uv run python -m tools.knn_latency_bench measure [--option O ...]
    uv run python -m tools.knn_latency_bench report

Scenarios, one option at a time (each restarts the container and evicts its data files from the page cache, so
no page cached by an earlier run is found for free): COLD (no prewarm: the first-pass cost of a cold index), WARM
(cap WARM_CAP, the option's index prewarmed: everything can stay resident) and SHARE at each of SHARES (cap = the
container's own idle memory + the share; the index prewarmed into it, everything else competing). The pass
figure (fixed before any number, plan 3e-2a): SHARE 2.0, the 100 gold queries' first timed pass at some ef in EFS
after WARMUP other vectors, p50 of the statement's wall time on a warm connection x the CPU factor, plus the
embed p50 (this Mac's, marked), <= BAR_MS; the pass's disk reads <= DISK_READ_PASS_MAX; recall@10 of the
record list >= FULL's at ef 100 - RECALL_TOL (RECORD_* exempt: a different ranking, judged in 3e-2b).
"""

import argparse
import asyncio
import json
import os
import random
import resource
import statistics
import subprocess
import time
from pathlib import Path

import asyncpg
import numpy as np
from pgvector.asyncpg import register_vector

from tools._tls import engine_tls
from tools.search_bench import GOLD, KNN_RECORDS, KNN_SQL, _exact_sample, nearest_rank

OUT = Path(__file__).resolve().parents[1] / ".context" / "tmp" / "p3h"
CONTAINER, VOLUME, PORT = "prism-knn-bench", "prism-knn-bench-data", 5499
LOCAL_URL = f"postgresql://bench:bench@127.0.0.1:{PORT}/knn"
MIB, GIB = 2 ** 20, 2 ** 30
CHUNK_MIN, CHUNK_START, CHUNK_MAX = 100, 500, 4000
CHUNK_FAST_S, CHUNK_SLOW_S, PACE_S = 1.5, 3.0, 0.2
PROD_TIMEOUT_MS = 5000
BAR_MS, RECALL_TOL = 60.0, 0.02
DISK_READ_PASS_MAX = 16 * MIB  # "disk reads ~0" over a 100-query pass: about 20 8 KB pages a query
SHARES = (2.0, 1.5, 1.0, 0.5)
EFS = (100, 64, 40)
WARM_CAP, CPUS, WARMUP = 4 * GIB, 4, 200
DIM = 768

# Each option's kNN statement, with KNN_SQL's joins and the page's public rule. $1 is the query vector.
_NEAR = KNN_SQL.split("WITH near AS MATERIALIZED (")[1].split("    )\n", 1)
_JOINS = _NEAR[1]


def _near(table: str, key: str, col: str, cast: str) -> str:
    dist = f"{col} <=> CAST($1 AS {cast})"
    return (f"WITH near AS MATERIALIZED (SELECT a.{key} AS id, {dist} AS dist FROM {table} a"
            f" WHERE {col} IS NOT NULL ORDER BY {dist} LIMIT 200)\n{_JOINS}")


_RECORD = """SELECT e.id::text AS id, e.title, e.summary, r.dist FROM (
    SELECT event_id, g <=> CAST($1 AS {cast}) AS dist FROM {table} ORDER BY g <=> CAST($1 AS {cast}) LIMIT {k}
) r JOIN events e ON e.id = r.event_id ORDER BY r.dist, e.id"""
OPTIONS = {
    "FULL": _near("articles", "id", "a.gist_embedding", "vector"),
    "HALF": _near("articles", "id", "(a.gist_embedding::halfvec(768))", "halfvec(768)"),
    "LISTED_V": _near("listed_v", "article_id", "a.g", "vector"),
    "LISTED_H": _near("listed_h", "article_id", "a.g", "halfvec(768)"),
    "RECORD_V": _RECORD.format(cast="vector", table="record_v", k=KNN_RECORDS),
    "RECORD_H": _RECORD.format(cast="halfvec(768)", table="record_h", k=KNN_RECORDS),
}
TABLE = {"FULL": "articles", "HALF": "articles", "LISTED_V": "listed_v", "LISTED_H": "listed_h",
         "RECORD_V": "record_v", "RECORD_H": "record_h"}
INDEX = {"FULL": "ix_full", "HALF": "ix_half", "LISTED_V": "ix_listed_v", "LISTED_H": "ix_listed_h",
         "RECORD_V": "ix_record_v", "RECORD_H": "ix_record_h"}


def next_chunk(size: int, elapsed: float) -> int:
    """The next keyset chunk: double while a statement is quick, halve when it nears the 5 s cap."""
    if elapsed < CHUNK_FAST_S:
        return min(size * 2, CHUNK_MAX)
    if elapsed > CHUNK_SLOW_S:
        return max(size // 2, CHUNK_MIN)
    return size


def cpu_factor(prod: dict[str, list[float]], local: dict[str, list[float]]) -> float:
    """Production's slowdown: the largest median ratio over the calibration statements, never below 1."""
    return max(1.0, *(statistics.median(prod[k]) / statistics.median(local[k]) for k in prod))


def share_cap_bytes(baseline: int, share_gb: float) -> int:
    return baseline + int(share_gb * GIB)


def verdict(embed_p50_ms: float, knn_p50_ms: float, factor: float, disk_read_bytes: int | None,
            recall: float, full_recall: float, recall_exempt: bool) -> tuple[bool, list[str]]:
    """The pass rule fixed in plan 3e-2a: (passes, the clauses that failed)."""
    failed = []
    if embed_p50_ms + knn_p50_ms * factor > BAR_MS:
        failed.append(f"time {embed_p50_ms + knn_p50_ms * factor:.1f} ms > {BAR_MS:.0f}")
    if disk_read_bytes is None or disk_read_bytes > DISK_READ_PASS_MAX:
        failed.append(f"disk reads {disk_read_bytes}")
    if not recall_exempt and recall < full_recall - RECALL_TOL:
        failed.append(f"recall {recall:.3f} < {full_recall - RECALL_TOL:.3f}")
    return not failed, failed


def recall_at_10(lists: dict[str, list[str]], ref: dict[str, list[str]]) -> float:
    """Mean over the reference queries (an empty reference is skipped) of |top 10 & reference| / |reference|."""
    return statistics.mean(len(set(lists[q][:10]) & set(ref[q])) / len(ref[q]) for q in ref if ref[q])


def full_reference(results: list[dict]) -> float:
    """FULL's recall at SHARE-2.0, ef 100: the bar the recall clause compares against (never a +T row)."""
    found = [p["recall"] for r in results if r["option"] == "FULL" and r["scenario"] == "SHARE-2.0"
             for p in r["passes"] if p["ef"] == 100]
    if not found:
        raise SystemExit("report needs FULL measured at SHARE-2.0, ef 100")
    return found[-1]


def mark(scenario: str, ok: bool, why: list[str]) -> str:
    """The verdict column: the rule's on SHARE-2.0, labelled post hoc on SHARE-2.0+T, blank elsewhere."""
    if not scenario.startswith("SHARE-2.0"):
        return ""
    text = "PASS" if ok else "fail: " + "; ".join(why)
    return text + " (post hoc, information only)" if scenario.endswith("+T") else text


def runs(tables: bool) -> list[tuple[str, float | None, int]]:
    """(scenario, share, ef) per fresh run: COLD once, then WARM and every share at each ef; with tables, only
    the post hoc +T runs (the option's table prewarmed too)."""
    if tables:
        return [(f"SHARE-{g}+T", g, ef) for ef in (100, 40) for g in (2.0, 1.0)]
    return [("COLD", None, 100), *((s, g, ef) for ef in EFS
                                   for s, g in [("WARM", None), *((f"SHARE-{g}", g) for g in SHARES)])]


# ---------------------------------------------------------------- connections, files, docker

async def _prod() -> asyncpg.Connection:
    url, tls = engine_tls(os.environ["PROD_RO_DATABASE_URL"])
    conn = await asyncpg.connect(
        url.replace("postgresql+asyncpg://", "postgresql://"), ssl=tls.get("ssl"),
        server_settings={"statement_timeout": str(PROD_TIMEOUT_MS), "default_transaction_read_only": "on"},
    )
    await register_vector(conn)
    return conn


async def _local() -> asyncpg.Connection:
    conn = await asyncpg.connect(LOCAL_URL)
    await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    await register_vector(conn)
    return conn


def _save(name: str, data) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, indent=1, default=str))


def _load(name: str):
    return json.loads((OUT / name).read_text())


def _docker(*args: str) -> str:
    return subprocess.run(["docker", *args], check=True, capture_output=True, text=True).stdout


def _image() -> str:
    return _docker("inspect", "-f", "{{.Config.Image}}", CONTAINER).strip()


async def _ready() -> None:
    for _ in range(120):
        try:
            await (await asyncpg.connect(LOCAL_URL)).close()
            return
        except (OSError, asyncpg.PostgresError):
            await asyncio.sleep(0.5)
    raise RuntimeError("the bench container did not come up")


async def _restart_cold(cap: int) -> None:
    """Stop, drop this volume's files from the page cache (only ours, never the VM's), cap, start."""
    _docker("stop", CONTAINER)
    _docker("run", "--rm", "-v", f"{VOLUME}:/d", "--entrypoint", "sh", _image(), "-c",
            "find /d -type f -exec dd if={} iflag=nocache count=0 status=none \\;")
    _docker("update", "--memory", str(cap), "--memory-swap", str(cap), CONTAINER)
    _docker("start", CONTAINER)
    await _ready()


def _cgroup(name: str) -> str:
    return _docker("exec", CONTAINER, "cat", f"/sys/fs/cgroup/{name}")


def _disk_read_bytes() -> int | None:
    try:
        return sum(int(f.split("=")[1]) for line in _cgroup("io.stat").splitlines()
                   for f in line.split() if f.startswith("rbytes="))
    except subprocess.CalledProcessError:
        return None


# ---------------------------------------------------------------- production: catalog, calibration, copy

CATALOG_SQL = {
    "version": "SELECT version()",
    "pgvector": "SELECT extversion FROM pg_extension WHERE extname = 'vector'",
    "settings": "SELECT name, setting, unit FROM pg_settings WHERE name IN ('shared_buffers', "
                "'effective_cache_size', 'io_method', 'work_mem', 'random_page_cost', 'max_parallel_workers_per_gather')",
    "indexes": "SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' "
               "AND tablename IN ('articles', 'events', 'event_listing', 'event_memberships') ORDER BY 1, 2",
    "sizes": "SELECT c.relname, pg_relation_size(c.oid) AS bytes, c.reltuples::bigint AS rows FROM pg_class c "
             "JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public' "
             "WHERE c.relname IN ('articles', 'events', 'event_listing', 'event_memberships', "
             "'ix_articles_gist_embedding_hnsw')",
}


async def catalog() -> None:
    conn = await _prod()
    try:
        out = {k: [dict(r) for r in await conn.fetch(sql)] for k, sql in CATALOG_SQL.items()}
    finally:
        await conn.close()
    _save("catalog.json", out)
    print(json.dumps(out, indent=1, default=str))


# Pure arithmetic, no table: the vectors come from a one-row CTE, so nothing is folded at plan time.
_CALIB_VEC = "WITH x AS MATERIALIZED (SELECT CAST($1 AS {t}) v, CAST($2 AS {t}) w) " \
             "SELECT sum(x.v <=> x.w) FROM x, generate_series(1, 200000)"
CALIBRATION = {
    "vector": _CALIB_VEC.format(t="vector"),
    "halfvec": _CALIB_VEC.format(t="halfvec(768)"),
    "sort": "SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY h) FROM "
            "(SELECT md5(g::text) h FROM generate_series(1, 300000) g) s",
}


async def calibrate(prod: bool) -> None:
    rng = np.random.default_rng(0)
    v, w = (rng.standard_normal(DIM).astype(np.float32) for _ in range(2))
    conn = await (_prod() if prod else _local())
    out: dict[str, list[float]] = {}
    try:
        for name, sql in CALIBRATION.items():
            args = (v, w) if "$1" in sql else ()
            for _ in range(4):  # the first run is a warm-up, not kept
                async with conn.transaction():
                    await conn.execute("SET LOCAL work_mem = '64MB'")
                    t0 = time.perf_counter()
                    await conn.fetchval(sql, *args)
                    out.setdefault(name, []).append(time.perf_counter() - t0)
            out[name] = out[name][1:]
    finally:
        await conn.close()
    _save(f"calib-{'prod' if prod else 'local'}.json", out)
    print({k: round(statistics.median(x) * 1000, 1) for k, x in out.items()}, "ms (median)")


def up(image: str) -> None:
    _docker("run", "-d", "--name", CONTAINER, "-p", f"127.0.0.1:{PORT}:5432",
            "-e", "POSTGRES_USER=bench", "-e", "POSTGRES_PASSWORD=bench", "-e", "POSTGRES_DB=knn",
            "-v", f"{VOLUME}:/var/lib/postgresql", "--memory", str(WARM_CAP), "--memory-swap", str(WARM_CAP),
            "--cpus", str(CPUS), "--shm-size", "1g", image,  # a parallel HNSW build's DSM
            "-c", "shared_buffers=128MB", "-c", "track_io_timing=on", "-c", "max_wal_size=4GB",
            "-c", "maintenance_work_mem=1GB", "-c", "max_parallel_maintenance_workers=3")


LOCAL_SCHEMA = """
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_prewarm;
CREATE TABLE IF NOT EXISTS articles (id uuid PRIMARY KEY, gist_embedding vector(768));
CREATE TABLE IF NOT EXISTS events (id uuid PRIMARY KEY, title text, summary text, merged_into uuid);
CREATE TABLE IF NOT EXISTS event_listing (event_id uuid PRIMARY KEY, source_slugs jsonb);
-- production: uq_event_memberships_article (one record per article) and (event_id, article_id)
CREATE TABLE IF NOT EXISTS event_memberships (article_id uuid PRIMARY KEY, event_id uuid NOT NULL);
"""
# table -> (production SELECT with $1 the keyset start and $2 the chunk size, the key's column, the local columns)
COPIES = {
    "articles": ("SELECT id, gist_embedding FROM articles WHERE gist_embedding IS NOT NULL AND id > $1 "
                 "ORDER BY id LIMIT $2", "id", ("id", "gist_embedding")),
    "events": ("SELECT id, title, summary, merged_into FROM events WHERE id > $1 ORDER BY id LIMIT $2",
               "id", ("id", "title", "summary", "merged_into")),
    "event_listing": ("SELECT event_id, source_slugs FROM event_listing WHERE event_id > $1 "
                      "ORDER BY event_id LIMIT $2", "event_id", ("event_id", "source_slugs")),
}
ZERO_UUID = "00000000-0000-0000-0000-000000000000"


async def _copy_table(prod: asyncpg.Connection, local: asyncpg.Connection, table: str, start: int) -> int:
    sql, key, cols = COPIES[table]
    last = await local.fetchval(f"SELECT {key}::text FROM {table} ORDER BY {key} DESC LIMIT 1") or ZERO_UUID
    size, copied = start, 0
    while True:
        t0 = time.perf_counter()
        rows = await prod.fetch(sql, last, size)
        elapsed = time.perf_counter() - t0
        if not rows:
            return copied
        await local.copy_records_to_table(table, records=[tuple(r) for r in rows], columns=list(cols))
        last, copied = str(rows[-1][key]), copied + len(rows)
        print(f"  {table}: +{len(rows)} in {elapsed:.2f} s (chunk {size}), {copied} this run", flush=True)
        size = next_chunk(size, elapsed)
        await asyncio.sleep(PACE_S)


async def _copy_memberships(prod: asyncpg.Connection, local: asyncpg.Connection) -> int:
    """By the local articles' id ranges (no composite keyset needed): every membership of a copied article."""
    ids = [r[0] for r in await local.fetch("SELECT id FROM articles ORDER BY id")]
    done = await local.fetchval("SELECT article_id::text FROM event_memberships ORDER BY article_id DESC LIMIT 1")
    ids = [i for i in ids if done is None or str(i) > done]
    size, at, copied = CHUNK_START * 4, 0, 0
    while at < len(ids):
        batch = ids[at:at + size]
        t0 = time.perf_counter()
        rows = await prod.fetch("SELECT article_id, event_id FROM event_memberships WHERE article_id = ANY($1::uuid[])",
                                batch)
        elapsed = time.perf_counter() - t0
        await local.copy_records_to_table("event_memberships", records=[tuple(r) for r in rows],
                                          columns=["article_id", "event_id"])
        at, copied = at + len(batch), copied + len(rows)
        print(f"  event_memberships: +{len(rows)} in {elapsed:.2f} s ({at}/{len(ids)} articles)", flush=True)
        size = next_chunk(size, elapsed)
        await asyncio.sleep(PACE_S)
    return copied


async def copy() -> None:
    prod, local = await _prod(), await _local()
    try:
        await local.execute(LOCAL_SCHEMA)
        for table in COPIES:
            print(table, "copied", await _copy_table(prod, local, table, CHUNK_START))
        print("event_memberships copied", await _copy_memberships(prod, local))
    finally:
        await prod.close()
        await local.close()


# ---------------------------------------------------------------- the container: options, vectors, reference

_LISTED_ROWS = """SELECT a.id AS article_id, a.gist_embedding{cast} AS g FROM articles a
    JOIN event_memberships m ON m.article_id = a.id
    JOIN events e ON e.id = m.event_id AND e.merged_into IS NULL
    JOIN event_listing l ON l.event_id = e.id AND COALESCE(jsonb_array_length(l.source_slugs), 0) > 0"""
_RECORD_ROWS = """SELECT m.event_id, l2_normalize(avg(v.g)){cast} AS g FROM listed_v v
    JOIN event_memberships m ON m.article_id = v.article_id GROUP BY m.event_id"""
BUILD = {  # production's HNSW defaults (m 16, ef_construction 64), as ix_articles_gist_embedding_hnsw
    "FULL": ["CREATE INDEX ix_full ON articles USING hnsw (gist_embedding vector_cosine_ops)"],
    "HALF": ["CREATE INDEX ix_half ON articles USING hnsw ((gist_embedding::halfvec(768)) halfvec_cosine_ops)"],
    "LISTED_V": [f"CREATE TABLE listed_v AS {_LISTED_ROWS.format(cast='')}",
                 "ALTER TABLE listed_v ADD PRIMARY KEY (article_id)",
                 "CREATE INDEX ix_listed_v ON listed_v USING hnsw (g vector_cosine_ops)"],
    "LISTED_H": [f"CREATE TABLE listed_h AS {_LISTED_ROWS.format(cast='::halfvec(768)')}",
                 "ALTER TABLE listed_h ADD PRIMARY KEY (article_id)",
                 "CREATE INDEX ix_listed_h ON listed_h USING hnsw (g halfvec_cosine_ops)"],
    "RECORD_V": [f"CREATE TABLE record_v AS {_RECORD_ROWS.format(cast='::vector(768)')}",
                 "ALTER TABLE record_v ADD PRIMARY KEY (event_id)",
                 "CREATE INDEX ix_record_v ON record_v USING hnsw (g vector_cosine_ops)"],
    "RECORD_H": [f"CREATE TABLE record_h AS {_RECORD_ROWS.format(cast='::halfvec(768)')}",
                 "ALTER TABLE record_h ADD PRIMARY KEY (event_id)",
                 "CREATE INDEX ix_record_h ON record_h USING hnsw (g halfvec_cosine_ops)"],
}


async def build(options: list[str]) -> None:
    conn = await _local()
    out = _load("build.json") if (OUT / "build.json").exists() else {}
    try:
        for name in options:
            if await conn.fetchval("SELECT to_regclass($1)", INDEX[name]):
                continue
            t0 = time.perf_counter()
            for sql in BUILD[name]:
                await conn.execute(sql)
            await conn.execute("ANALYZE")
            out[name] = {"build_s": round(time.perf_counter() - t0, 1),
                         "index_bytes": await conn.fetchval("SELECT pg_relation_size($1::regclass)", INDEX[name]),
                         "rows": await conn.fetchval(f"SELECT count(*) FROM {INDEX[name][3:]}")
                         if name not in ("FULL", "HALF") else await conn.fetchval("SELECT count(*) FROM articles")}
            print(name, out[name], flush=True)
            _save("build.json", out)
    finally:
        await conn.close()


async def embed() -> None:
    """The gold queries' and WARMUP other vectors (listed records' titles), the embed time on this Mac, and the
    model's resident memory (peak RSS before and after loading it, this process)."""
    from common.embeddings import embed_query

    gold = [json.loads(line) for line in GOLD.read_text().splitlines() if line.strip()]
    conn = await _local()
    titles = [r[0] for r in await conn.fetch(
        "SELECT e.title FROM events e JOIN event_listing l ON l.event_id = e.id AND e.merged_into IS NULL "
        "AND COALESCE(jsonb_array_length(l.source_slugs), 0) > 0 WHERE e.title <> '' ORDER BY e.id")]
    await conn.close()
    warm = random.Random(0).sample(titles, WARMUP)
    rss0 = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    await embed_query("warm up")
    rss1 = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    walls, vecs = [], {}
    for _ in range(3):
        for row in gold:
            t0 = time.perf_counter()
            vecs[row["id"]] = await embed_query(row["query"])
            walls.append(time.perf_counter() - t0)
    ms = [w * 1000 for w in walls]
    _save("vectors.json", {"gold": vecs, "warmup": [await embed_query(t) for t in warm]})
    _save("embed.json", {"p50_ms": statistics.median(ms), "p95_ms": nearest_rank(ms, 0.95), "n": len(ms),
                         "peak_rss_before_mb": rss0 / MIB, "peak_rss_after_mb": rss1 / MIB,
                         "where": "this Mac (macOS ru_maxrss in bytes), not the api container"})
    print(_load("embed.json"))


def _gold() -> list[tuple[str, np.ndarray]]:
    vecs = _load("vectors.json")["gold"]
    rows = [json.loads(line) for line in GOLD.read_text().splitlines() if line.strip()]
    return [(row["id"], np.array(vecs[row["id"]], dtype=np.float32)) for row in rows]


async def _fetch(conn: asyncpg.Connection, sql: str, vec: np.ndarray, ef: int, exact: bool = False) -> list:
    async with conn.transaction():
        if exact:
            await conn.execute("SET LOCAL enable_indexscan = off")
        await conn.execute(f"SET LOCAL hnsw.ef_search = {ef}; SET LOCAL hnsw.iterative_scan = relaxed_order")
        return await conn.fetch(sql, vec)


async def exact() -> None:
    """The recall reference, as 3e-1's: FULL's statement with no index, on 3e-1's 20-query sample."""
    sample = {row["id"] for row in _exact_sample(
        [json.loads(line) for line in GOLD.read_text().splitlines() if line.strip()])}
    conn = await _local()
    try:
        out = {qid: [r["id"] for r in await _fetch(conn, OPTIONS["FULL"], vec, 100, exact=True)][:10]
               for qid, vec in _gold() if qid in sample}
    finally:
        await conn.close()
    _save("exact.json", out)
    print(len(out), "reference lists")


# ---------------------------------------------------------------- measurement

async def _statio(conn: asyncpg.Connection) -> dict[str, int]:
    """Blocks read / hit per relation (a "read" with 128 MB shared_buffers is often the page cache: split only)."""
    await conn.execute("SELECT pg_stat_force_next_flush()")
    await conn.execute("SELECT 1")
    rows = await conn.fetch(
        "SELECT relname, heap_blks_read, heap_blks_hit, coalesce(idx_blks_read, 0) i_r, coalesce(idx_blks_hit, 0) i_h,"
        " coalesce(toast_blks_read, 0) t_r, coalesce(toast_blks_hit, 0) t_h FROM pg_statio_user_tables")
    return {f"{r['relname']}.{k}": r[k] for r in rows for k in ("heap_blks_read", "heap_blks_hit",
                                                                 "i_r", "i_h", "t_r", "t_h")}


async def _pass(conn: asyncpg.Connection, sql: str, gold: list, ef: int) -> dict:
    disk0, stat0 = _disk_read_bytes(), await _statio(conn)
    walls, lists = [], {}
    for qid, vec in gold:
        t0 = time.perf_counter()
        rows = await _fetch(conn, sql, vec, ef)
        walls.append((time.perf_counter() - t0) * 1000)
        lists[qid] = [r["id"] for r in rows]
    disk1, stat1 = _disk_read_bytes(), await _statio(conn)
    recall = recall_at_10(lists, _load("exact.json"))
    return {"ef": ef, "p50_ms": statistics.median(walls), "p95_ms": nearest_rank(walls, 0.95),
            "disk_read_bytes": None if disk0 is None or disk1 is None else disk1 - disk0,
            "statio": {k: stat1[k] - stat0.get(k, 0) for k in stat1 if stat1[k] - stat0.get(k, 0)},
            "recall": recall, "records_median": statistics.median(len(v) for v in lists.values())}


async def _explain_buffers(conn: asyncpg.Connection, sql: str, gold: list) -> dict[str, float]:
    """Median shared blocks hit and read per statement over 10 queries (hit + read is the plan's shape,
    cache-independent), and the median execution and planning times EXPLAIN reports."""
    plans = []
    for _, vec in gold[:10]:
        async with conn.transaction():
            await conn.execute("SET LOCAL hnsw.ef_search = 100; SET LOCAL hnsw.iterative_scan = relaxed_order")
            plans.append(json.loads(await conn.fetchval(f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {sql}", vec))[0])
    med = lambda f: statistics.median(f(p) for p in plans)  # noqa: E731
    return {"hit": med(lambda p: p["Plan"].get("Shared Hit Blocks", 0)),
            "read": med(lambda p: p["Plan"].get("Shared Read Blocks", 0)),
            "total": med(lambda p: p["Plan"].get("Shared Hit Blocks", 0) + p["Plan"].get("Shared Read Blocks", 0)),
            "execution_ms": med(lambda p: p["Execution Time"]), "planning_ms": med(lambda p: p["Planning Time"])}


async def validate() -> None:
    """Production, read-only: FULL's statement under EXPLAIN for the same 10 queries, against the local COLD
    figure (plan 3e-2a, advisor 2: the model holds only if the plan's block count matches within 30%)."""
    conn = await _prod()
    try:
        out = await _explain_buffers(conn, OPTIONS["FULL"], _gold())
    finally:
        await conn.close()
    _save("validate-prod.json", out)
    print(out)


async def _scenario(option: str, scenario: str, share: float | None, ef: int) -> dict:
    """One fresh run: restart, evict, cap, (prewarm + warm-up at ef), then ONE timed pass at ef — a second pass
    at another ef would find the first pass's pages cached (the v1 run's confound)."""
    await _restart_cold(WARM_CAP)
    cap = WARM_CAP
    if share is not None:
        baseline = int(_cgroup("memory.current"))
        cap = share_cap_bytes(baseline, share)
        _docker("update", "--memory", str(cap), "--memory-swap", str(cap), CONTAINER)
    sql, gold = OPTIONS[option], _gold()
    conn = await _local()
    try:
        out = {"option": option, "scenario": scenario, "cap_bytes": cap}
        if scenario == "COLD":
            out["passes"] = [await _pass(conn, sql, gold, ef)]
            out["explain"] = await _explain_buffers(conn, sql, gold)
        else:
            t0 = time.perf_counter()
            await conn.execute("SELECT pg_prewarm($1, 'read')", INDEX[option])
            if scenario.endswith("+T"):  # post hoc, information only: the option's own table and TOAST too
                await conn.execute(
                    "SELECT pg_prewarm(c.oid, 'read') FROM pg_class c WHERE c.oid = $1::regclass "
                    "OR c.oid = (SELECT reltoastrelid FROM pg_class WHERE oid = $1::regclass)", TABLE[option])
            out["prewarm_s"] = time.perf_counter() - t0
            for vec in _load("vectors.json")["warmup"]:
                await _fetch(conn, sql, np.array(vec, dtype=np.float32), ef)
            out["passes"] = [await _pass(conn, sql, gold, ef)]
        fresh = await _local()
        try:
            t0 = time.perf_counter()
            await _fetch(fresh, sql, gold[0][1], 100)
            out["new_connection_first_ms"] = (time.perf_counter() - t0) * 1000
        finally:
            await fresh.close()
        out["memory_peak_bytes"] = int(_cgroup("memory.peak"))
        return out
    finally:
        await conn.close()


async def measure(options: list[str], tables: bool = False) -> None:
    try:
        for option in options:
            for scenario, share, ef in runs(tables):
                result = await _scenario(option, scenario, share, ef)
                with (OUT / "results.jsonl").open("a") as f:
                    f.write(json.dumps(result) + "\n")
                p = result["passes"][0]
                print(f"{option:9} {scenario:9} p50 {p['p50_ms']:7.1f} ms (ef {p['ef']}) "
                      f"disk {p['disk_read_bytes']} recall {p['recall']:.3f}", flush=True)
    finally:  # never leave the container under a share's cap
        _docker("update", "--memory", str(WARM_CAP), "--memory-swap", str(WARM_CAP), CONTAINER)


def report() -> None:
    factor = cpu_factor(_load("calib-prod.json"), _load("calib-local.json"))
    emb = _load("embed.json")
    results = [json.loads(line) for line in (OUT / "results.jsonl").read_text().splitlines()]
    full_ref = full_reference(results)
    print(f"CPU factor {factor:.2f} · embed p50 {emb['p50_ms']:.1f} ms (this Mac) · FULL recall@ef100 {full_ref:.3f}")
    print("option    scenario  ef   p50 ms  x factor  p95 ms  disk MB  recall  verdict")
    for r in results:
        for p in r["passes"]:
            ok, why = verdict(emb["p50_ms"], p["p50_ms"], factor, p["disk_read_bytes"], p["recall"], full_ref,
                              r["option"].startswith("RECORD"))
            disk = "?" if p["disk_read_bytes"] is None else f"{p['disk_read_bytes'] / MIB:.1f}"
            print(f"{r['option']:9} {r['scenario']:9} {p['ef']:3} {p['p50_ms']:7.1f} {p['p50_ms'] * factor:8.1f} "
                  f"{p['p95_ms']:7.1f} {disk:>7} {p['recall']:6.3f}  {mark(r['scenario'], ok, why)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("step", choices=["catalog", "calibrate", "up", "copy", "build", "embed", "exact", "validate",
                                         "measure", "report"])
    parser.add_argument("--prod", action="store_true", help="calibrate: on production (read-only)")
    parser.add_argument("--image", help="up: the pgvector image matching production's versions")
    parser.add_argument("--prewarm-tables", action="store_true",
                        help="measure: post hoc runs that also prewarm the option's table (information only)")
    parser.add_argument("--option", action="append", choices=list(OPTIONS), help="build / measure: default all")
    args = parser.parse_args()
    options = args.option or list(OPTIONS)
    steps = {"catalog": catalog, "copy": copy, "validate": validate, "embed": embed, "exact": exact,
             "calibrate": lambda: calibrate(args.prod), "build": lambda: build(options),
             "measure": lambda: measure(options, args.prewarm_tables)}
    if args.step == "up":
        up(args.image)
    elif args.step == "report":
        report()
    else:
        asyncio.run(steps[args.step]())


if __name__ == "__main__":
    main()
