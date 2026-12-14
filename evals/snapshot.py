"""Snapshot production's stored decisions on the label sets: ids, labels and scores only.

    set -a; . ~/prism-program/secrets/prod-ro.env; set +a
    uv run python -m evals.snapshot

Reads PROD_RO_DATABASE_URL and nothing else, refuses any role but prism_ro (or a
_test database), and reads in a read-only session. Writes one file,
evals/datasets/prod_snapshot.jsonl, which evals/quality.py scores offline:

    meta     the date taken, and per set how many ids were asked for and found
    pair     gold_pairs / batch3 / silver: label, together (null = an article holds
             no membership), merge_noul (what merge._known compares with its floor: the
             LOWER of the answers by one article, founder of its record, about the other
             article's current record, in either order and any mode; once together, the
             answer that folded the asker's record into the other's; null = none)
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
from collections import defaultdict
from datetime import UTC, datetime

import asyncpg

from tools import gold_clips, gold_labels, gold_pairs, gold_same_happening

ENV = "PROD_RO_DATABASE_URL"
SECRETS = "~/prism-program/secrets/prod-ro.env"
ROLE = "prism_ro"
OUT = pathlib.Path(__file__).parent / "datasets" / "prod_snapshot.jsonl"
MAX_HOPS = 50  # a merge chain longer than this is a cycle
MIN_FOUND = 0.5  # a set with fewer of its ids found is the wrong database, not production moving

# Every record reachable from the given ids through merged_into (UNION stops on a cycle).
CHAIN_SQL = """
WITH RECURSIVE walk(id, merged_into) AS (
    SELECT id, merged_into FROM events WHERE id = ANY($1::uuid[])
    UNION
    SELECT e.id, e.merged_into FROM walk w JOIN events e ON e.id = w.merged_into
)
SELECT id::text, merged_into::text FROM walk
"""
MEMBERS_SQL = "SELECT article_id::text, event_id::text FROM event_memberships WHERE article_id = ANY($1::uuid[])"
# correlation/merge.py _known: an answer counts for two records when the asking article
# FOUNDS one ('new_event') and its target is the other, an unmerged record, in any mode; the
# pass takes the lower of the two orders ("the doubtful answer counts"), and one order alone
# is enough (_ask asks one). A row is unique per (article, event) and upserted: the latest
# answer. apply() retags a folded record's founder 'merged' and moves it onto the survivor, so
# for a pair already together the answer that made the merge is the 'merged' founder's.
VERDICTS_SQL = """
SELECT v.article_id::text, v.event_id::text, v.noul, m.match_type FROM event_match_verdicts v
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
    rows = await conn.fetch(CHAIN_SQL, sorted(events))
    return _rooter({r[0]: r[1] for r in rows}), {r[0] for r in rows}


def _pair_row(name: str, a: str, b: str, label: bool, home: dict, verdicts: dict) -> dict:
    together = home[a] == home[b] if a in home and b in home else None
    founder = "merged" if together else "new_event"
    nouls = [
        n
        for x, other in ((a, b), (b, a))
        if other in home
        for e, n, kind in verdicts.get(x, ())
        if e == home[other] and kind == founder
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


async def _verdicts(conn, articles: list[str]) -> dict[str, list[tuple[str, float, str]]]:
    out: dict[str, list[tuple[str, float, str]]] = defaultdict(list)
    for a, e, noul, kind in await conn.fetch(VERDICTS_SQL, articles):
        out[a].append((e, noul, kind))
    return out


async def _clip_verdicts(conn, events: set[str]) -> dict[tuple[str, str], str]:
    return {(e, w): v for e, w, v in await conn.fetch(CLIPS_SQL, sorted(events))}


def _alive(asked: set[str], found) -> dict:
    return {"asked": len(asked), "found": len(asked & set(found))}


def _meta(sets: dict, labels: dict, clip_events: set[str], home: dict, existing: set[str]) -> dict:
    alive = {
        **{name: _alive({x for k in ps for x in k}, home) for name, ps in sets.items()},
        "gold_labels": _alive(set(labels), home),
        "gold_clips": _alive(clip_events, existing),
    }
    return {"kind": "meta", "taken": datetime.now(UTC).date().isoformat(), "alive": alive}


async def collect(conn) -> list[dict]:
    """Every row of the snapshot, meta first, then pairs, clusters and clips, each sorted."""
    sets, labels, clips = _pair_sets(), gold_labels.GOLD, _clip_labels()
    articles = sorted({x for pairs in sets.values() for k in pairs for x in k} | set(labels))
    members = {r[0]: r[1] for r in await conn.fetch(MEMBERS_SQL, articles)}
    verdicts = await _verdicts(conn, articles)
    clip_events = {c["event_id"] for c in clips}
    root, existing = await _roots(conn, set(members.values()) | clip_events)
    home = {a: root(e) for a, e in members.items()}
    stored = await _clip_verdicts(conn, {root(e) for e in clip_events & existing})

    pairs = [
        _pair_row(name, a, b, y, home, verdicts)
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
    return [
        _meta(sets, labels, clip_events, home, existing),
        *sorted(pairs, key=lambda r: (r["set"], r["a"], r["b"])),
        *sorted(clusters, key=lambda r: r["article"]),
        *sorted(clip_rows, key=lambda r: (r["event"], r["window"])),
    ]


def write(rows: list[dict], path: pathlib.Path) -> None:
    """Refuses (and writes nothing) when any set found under MIN_FOUND of its ids: an empty
    or wrong database must not overwrite the checked-in snapshot with nulls."""
    short = [
        f"{name} {a['found']} of {a['asked']}"
        for name, a in rows[0]["alive"].items()
        if a["found"] < MIN_FOUND * a["asked"]
    ]
    if short:
        raise SystemExit(
            f"evals.snapshot: under {MIN_FOUND:.0%} of the ids found ({', '.join(short)}); wrote nothing"
        )
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    os.replace(tmp, path)


async def _open():
    """The tool's connection: every transaction on it read-only."""
    url = _url()
    try:
        return await asyncpg.connect(
            url,
            timeout=30,
            command_timeout=60,
            server_settings={"default_transaction_read_only": "on"},
        )
    except Exception as e:  # noqa: BLE001 — any message may carry the URL: print the type only
        raise SystemExit(
            f"evals.snapshot: could not connect through {ENV} ({type(e).__name__})"
        ) from None


async def _run() -> list[dict]:
    conn = await _open()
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
    print(f"wrote {OUT.name}: {len(rows)} rows")
    for name, a in rows[0]["alive"].items():
        print(f"  {name}: {a['found']} of {a['asked']} ids found")


if __name__ == "__main__":
    main()
