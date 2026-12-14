"""Snapshot production's stored decisions on the label sets: ids, labels and scores only.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a
    uv run python -m evals.snapshot

Reads PROD_RO_DATABASE_URL and nothing else, refuses any role but prism_ro (or a
_test database), and reads in a read-only session. Writes one file,
evals/datasets/prod_snapshot.jsonl, which evals/quality.py scores offline:

    meta     the date taken, and per set how many ids were asked for and found
    pair     gold_pairs / batch3 / silver: label, together (null = an article holds
             no membership), merge_noul (what the merge pass compares with its floor:
             the LOWER of the answers joining one side's founder to the other's root
             record, in either order and any mode; null = no founder was asked)
    cluster  gold_labels: the article's label and its root record (null = lost)
    clip     gold_clips: the label and the stored clip verdict on the root record

Records absorbed by a merge (events.merged_into) are followed to their root. No
title, headline, text, show name or URL is written. No model call, no write.
"""

from __future__ import annotations

import asyncio
import json
import os
import pathlib
import re
from collections import Counter, defaultdict
from datetime import UTC, datetime

import asyncpg

from tools import gold_clips, gold_labels, gold_pairs, gold_same_happening

ENV = "PROD_RO_DATABASE_URL"
SECRETS = "~/prism-program/secrets/prod-ro.env"
ROLE = "prism_ro"
OUT = pathlib.Path(__file__).parent / "datasets" / "prod_snapshot.jsonl"
MAX_HOPS = 50  # a merge chain longer than this is a cycle

# Every record reachable from the given ids through merged_into, bounded by them.
CHAIN_SQL = """
WITH RECURSIVE walk(id, merged_into, hops) AS (
    SELECT id, merged_into, 0 FROM events WHERE id = ANY($1::uuid[])
    UNION
    SELECT e.id, e.merged_into, w.hops + 1 FROM walk w JOIN events e ON e.id = w.merged_into
    WHERE w.hops < $2
)
SELECT DISTINCT id::text, merged_into::text FROM walk
"""
MEMBERS_SQL = "SELECT article_id::text, event_id::text FROM event_memberships WHERE article_id = ANY($1::uuid[])"
# correlation/merge.py _known: an answer counts for a pair of records when the asking
# article FOUNDED one of them, in any mode, and the pass takes the lower of
# the two orders ("the doubtful answer counts"). One order alone is enough: the pass asks
# only one (_ask). A row is unique per (article, event) and upserted, so it is the latest
# answer for that order; several rows joining the same two roots are all min'd, as _known does.
# A founder reads 'new_event', or 'merged' once its record is folded into another (apply(), and
# merge_duplicates' retag of extra founders); its membership then sits on the survivor, so no
# guard against "its own record": the answer that made the merge is one the pass compared.
VERDICTS_SQL = """
SELECT v.article_id::text, v.event_id::text, v.noul FROM event_match_verdicts v
JOIN event_memberships m ON m.article_id = v.article_id AND m.match_type IN ('new_event', 'merged')
WHERE v.article_id = ANY($1::uuid[])
"""
CLIPS_SQL = "SELECT event_id::text, window_id::text, verdict FROM clip_verdicts WHERE event_id = ANY($1::uuid[])"


def _refusal(user: str, db: str) -> str | None:
    """Why the snapshot must not read through this connection, or None when it may."""
    if user == ROLE or db.endswith("_test"):
        return None
    return f"evals.snapshot: refusing role {user!r}: only {ROLE} (or a _test database) may be read"


def _url() -> str:
    raw = os.environ.get(ENV)
    if not raw:
        raise SystemExit(
            f"evals.snapshot: set {ENV} (production's read-only role): `set -a; . {SECRETS}; set +a`"
        )
    return re.sub(r"^postgres(ql)?(\+asyncpg)?://", "postgresql://", raw)


def _pair_sets() -> dict[str, dict[tuple[str, str], bool]]:
    return {
        "gold_pairs": gold_pairs.GOLD_PAIRS,
        "batch3": gold_same_happening.BATCH_3_CROSSLINGUAL,
        "silver": gold_same_happening.SILVER_SAME_LANGUAGE,
    }


def _clip_labels() -> list[dict]:
    rows = [json.loads(line) for line in gold_clips.GOLD.read_text().splitlines() if line.strip()]
    if not rows:
        raise SystemExit(f"evals.snapshot: no clip labels in {gold_clips.GOLD}")
    return rows


def _rooter(chain: dict[str, str | None]):
    def root(event: str) -> str:
        for _ in range(MAX_HOPS):
            nxt = chain.get(event)
            if nxt is None:
                return event
            event = nxt
        raise SystemExit(
            f"evals.snapshot: merged_into does not end within {MAX_HOPS} hops from {event}"
        )

    return root


async def _roots(conn, events: set[str]):
    rows = await conn.fetch(CHAIN_SQL, sorted(events), MAX_HOPS)
    return _rooter({r[0]: r[1] for r in rows}), {r[0] for r in rows}


def _pair_row(name: str, a: str, b: str, label: bool, home: dict, verdicts: dict, root) -> dict:
    together = home[a] == home[b] if a in home and b in home else None
    nouls = [
        n
        for x, other in ((a, b), (b, a))
        if other in home
        for e, n in verdicts.get(x, ())
        if root(e) == home[other]
    ]
    return {
        "kind": "pair",
        "set": name,
        "a": a,
        "b": b,
        "label": bool(label),
        "together": together,
        "merge_noul": min(nouls) if nouls else None,
    }


async def collect(conn) -> list[dict]:
    """Every row of the snapshot, meta first, then pairs, clusters and clips, each sorted."""
    sets, labels, clips = _pair_sets(), gold_labels.GOLD, _clip_labels()
    articles = sorted({x for pairs in sets.values() for k in pairs for x in k} | set(labels))
    members = {r[0]: r[1] for r in await conn.fetch(MEMBERS_SQL, articles)}
    verdicts: dict[str, list[tuple[str, float]]] = defaultdict(list)
    for a, e, noul in await conn.fetch(VERDICTS_SQL, articles):
        verdicts[a].append((e, noul))
    clip_events = {c["event_id"] for c in clips}
    wanted = set(members.values()) | {e for vs in verdicts.values() for e, _ in vs} | clip_events
    root, existing = await _roots(conn, wanted)
    home = {a: root(e) for a, e in members.items()}
    stored = {
        (e, w): v
        for e, w, v in await conn.fetch(
            CLIPS_SQL, sorted({root(e) for e in clip_events & existing})
        )
    }

    pairs = [
        _pair_row(name, a, b, y, home, verdicts, root)
        for name, ps in sets.items()
        for (a, b), y in ps.items()
    ]
    clusters = [
        {"kind": "cluster", "article": a, "label": y, "event": home.get(a)}
        for a, y in labels.items()
    ]
    clip_rows = [
        {
            "kind": "clip",
            "event": c["event_id"],
            "window": c["window_id"],
            "label": c["label"],
            "verdict": stored.get((root(c["event_id"]), c["window_id"])),
        }
        for c in clips
    ]
    alive = {name: _alive({x for k in ps for x in k}, home) for name, ps in sets.items()}
    alive = {
        **alive,
        "gold_labels": _alive(set(labels), home),
        "gold_clips": _alive(clip_events, existing),
    }
    meta = {"kind": "meta", "taken": datetime.now(UTC).date().isoformat(), "alive": alive}
    return [
        meta,
        *sorted(pairs, key=lambda r: (r["set"], r["a"], r["b"])),
        *sorted(clusters, key=lambda r: r["article"]),
        *sorted(clip_rows, key=lambda r: (r["event"], r["window"])),
    ]


def _alive(asked: set[str], found) -> dict:
    return {"asked": len(asked), "found": len(asked & set(found))}


def write(rows: list[dict], path: pathlib.Path) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    os.replace(tmp, path)


async def _run() -> list[dict]:
    url = _url()
    try:
        conn = await asyncpg.connect(
            url,
            timeout=30,
            command_timeout=60,
            server_settings={"default_transaction_read_only": "on"},
        )
    except Exception as e:  # noqa: BLE001 — any message may carry the URL: print the type only
        raise SystemExit(
            f"evals.snapshot: could not connect through {ENV} ({type(e).__name__})"
        ) from None
    try:
        refusal = _refusal(*await conn.fetchrow("SELECT current_user, current_database()"))
        if refusal:
            raise SystemExit(refusal)
        async with conn.transaction(readonly=True):
            return await collect(conn)
    finally:
        await conn.close()


def main() -> None:
    rows = asyncio.run(_run())
    write(rows, OUT)
    kinds = Counter(r.get("set", r["kind"]) for r in rows if r["kind"] != "meta")
    print(f"wrote {OUT.name}: {len(rows)} rows", dict(sorted(kinds.items())))
    for name, a in rows[0]["alive"].items():
        print(f"  {name}: {a['found']} of {a['asked']} ids found")
    together = Counter((r["set"], r["together"], r["label"]) for r in rows if r["kind"] == "pair")
    for name in _pair_sets():
        tog = together[(name, True, True)] + together[(name, True, False)]
        pos = sum(n for (s, t, y), n in together.items() if s == name and y and t is not None)
        print(
            f"  {name}: together {tog} (true {together[(name, True, True)]}) of {pos} scorable positives"
        )
    clips = Counter((r["verdict"], r["label"]) for r in rows if r["kind"] == "clip")
    print(
        "  clips (verdict, label):", {f"{v},{y}": n for (v, y), n in sorted(clips.items(), key=str)}
    )


if __name__ == "__main__":
    main()
