"""IndexNow: tell Bing (and so Copilot / ChatGPT search, which read Bing's
index), Yandex and Naver about records the moment they change, instead of
waiting for a crawl. Google does not take IndexNow; the sitemaps carry it.

The key is public by design — the protocol proves ownership by serving the key
back at https://<host>/<key>.txt (web/public/<key>.txt) — so it lives in code,
not in an environment variable. One POST per run with every URL that changed since
the last accepted run; never a failure that reaches the worker's other jobs.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import text

from common.config import get_settings
from common.logging import get_logger
from common.outlets import record_indexable_sql
from common.stories import INDEX_CANDIDATE_SQL
from common.stream import get_redis

logger = get_logger(__name__)

KEY = "f03e0a4bf99412be88776a3ae743d5fd"
ENDPOINT = "https://api.indexnow.org/indexnow"
BATCH = 10_000  # the protocol's cap per submission
RECORDS_LIMIT = 2000  # records a run sends at most, newest first
STORIES_LIMIT = 500  # stories (and, apart, absorbed slugs) a run reads at most, newest first

# The database clock of the last run whose POST was accepted (or had nothing to send).
SINCE_KEY = "indexnow:since"
# A row is stamped now(), its transaction's START, and is visible only at its commit:
# correlation/stories.assign_story can wait on a transaction lock and on serialised judge
# calls in between. A row stamped before the previous run read its clock and committed
# after it would never be sent; ten minutes is the overlap the old 70-minute window read
# every 60 had. The cost: each hourly run resends ten minutes of URLs.
OVERLAP = timedelta(minutes=10)
MAX_LOOKBACK = timedelta(hours=24)  # a key gone stale (the job stopped) does not resend days
FALLBACK = timedelta(minutes=70)  # no readable key: the hourly job's old fixed window


def _host() -> str:
    return get_settings().prism_web_url.rstrip("/").split("://", 1)[-1]


async def changed_urls(db, since: datetime) -> list[str]:
    """Records and stories that moved since `since` and ask to be indexed — a record from
    its second outlet (common/outlets.record_indexable_sql, which never counts the CVE
    feeds, so a CVE-only record is never sent), a story when its page asks to be indexed
    (common/stories.story_indexable). Announcing a noindex page is a crawl spent on
    nothing. Plus the slugs of stories absorbed since, whose pages now redirect."""
    web = get_settings().prism_web_url.rstrip("/")
    events = (
        await db.execute(
            text(
                f"""
                SELECT e.id FROM events e
                WHERE e.last_updated_at >= :since AND e.merged_into IS NULL AND {record_indexable_sql("e")}
                ORDER BY e.last_updated_at DESC LIMIT {RECORDS_LIMIT}
                """
            ),
            {"since": since},
        )
    ).scalars().all()
    _warn_if_cut("records", len(events), RECORDS_LIMIT)
    stories = await _stories_to_announce(db, since)
    absorbed = await _absorbed_since(db, since)
    logger.info("indexnow_changed", records=len(events), stories=len(stories), absorbed=len(absorbed))
    urls = [f"{web}/story/{i}" for i in events] + [f"{web}/trending/{s}" for s in stories + absorbed]
    if urls:
        urls += [f"{web}/feed", f"{web}/trending"]
    return urls


def _warn_if_cut(which: str, returned: int, limit: int) -> None:
    # ponytail: newest-first LIMIT, so a run past it drops its oldest rows (the sitemaps
    # still carry them); if this ever fires, store the oldest returned clock, not `now`.
    if returned == limit:
        logger.warning("indexnow_truncated", which=which, limit=limit)


async def _stories_to_announce(db, since: datetime) -> list[str]:
    """The stories sitemap's candidates that moved, whatever their status: a story is
    founded dormant and listed only at the next refresh_stories, up to ten minutes after
    its stamp, so a run in that gap would lose a listed-only announcement."""
    # The rule the story page applies; imported here, as common must not import the API at load.
    from api.queries.stories import indexable_stories, members_sql

    rows = (
        await db.execute(
            text(
                f"SELECT slug, {members_sql('stories')} AS member_event_ids, hero_event_id, anchor_event_id, source_count "
                f"FROM stories WHERE {INDEX_CANDIDATE_SQL} "
                f"AND last_updated_at >= :since ORDER BY last_updated_at DESC LIMIT {STORIES_LIMIT}"
            ),
            {"since": since},
        )
    ).mappings().all()
    _warn_if_cut("stories", len(rows), STORIES_LIMIT)
    return [r["slug"] for r in await indexable_stories(db, rows)]


async def _absorbed_since(db, since: datetime) -> list[str]:
    """Judge-built stories absorbed since `since`: their page answers a permanent redirect.
    correlation/stories.absorb stamps last_updated_at at the merge and nothing touches the
    row again, so it goes out once (twice inside the overlap). Absorb moves the story's
    story_events rows to the winner, so what it held cannot be counted: a one-record one goes
    out too (a few a day; the crawler follows one redirect)."""
    slugs = (
        await db.execute(
            text(
                "SELECT slug FROM stories WHERE merged_into IS NOT NULL AND anchor_event_id IS NOT NULL "
                "AND status <> 'shadow' AND last_updated_at >= :since "
                f"ORDER BY last_updated_at DESC LIMIT {STORIES_LIMIT}"
            ),
            {"since": since},
        )
    ).scalars().all()
    _warn_if_cut("absorbed", len(slugs), STORIES_LIMIT)
    return list(slugs)


async def submit(urls: list[str], client: httpx.AsyncClient | None = None) -> int:
    """POST the batch; returns how many URLs were accepted (0 on any failure)."""
    if not urls:
        return 0
    host = _host()
    if host.startswith("localhost") or host.startswith("127."):
        return 0  # a dev machine never pings the index
    own = client is None
    client = client or httpx.AsyncClient(timeout=20)
    try:
        body: dict[str, Any] = {"host": host, "key": KEY, "keyLocation": f"https://{host}/{KEY}.txt", "urlList": urls[:BATCH]}
        r = await client.post(ENDPOINT, json=body, headers={"Content-Type": "application/json; charset=utf-8"})
        # 200 OK · 202 Accepted (key not yet verified) — both mean received.
        if r.status_code in (200, 202):
            logger.info("indexnow_submitted", urls=len(body["urlList"]), status=r.status_code)
            return len(body["urlList"])
        logger.warning("indexnow_refused", status=r.status_code, body=r.text[:160])
        return 0
    except Exception:
        logger.exception("indexnow_failed")
        return 0
    finally:
        if own:
            await client.aclose()


async def _window_start(now: datetime) -> datetime:
    """Where this run's window opens: the last accepted run's clock less OVERLAP, never
    further back than MAX_LOOKBACK; FALLBACK when that clock cannot be read."""
    try:
        stored = await get_redis().get(SINCE_KEY)
        if stored is None:  # the first run, or a dev host, where submit never sends: not a fault
            return now - FALLBACK
        return max(datetime.fromisoformat(stored) - OVERLAP, now - MAX_LOOKBACK)
    except Exception as exc:
        logger.warning("indexnow_since_unread", error=str(exc)[:160])
        return now - FALLBACK


async def ping_changed(db) -> int:
    """One POST with everything that moved since the last accepted run. The database's
    clock, read before the counts, is stored when the POST was accepted or there was
    nothing to send; a refused or failed POST stores nothing, so the next run covers it."""
    now = (await db.execute(text("SELECT now()"))).scalar_one()
    urls = await changed_urls(db, await _window_start(now))
    sent = await submit(urls)
    if sent or not urls:
        try:
            await get_redis().set(SINCE_KEY, now.isoformat())
        except Exception as exc:  # costs one resend, never the worker's other jobs
            logger.warning("indexnow_since_unsaved", error=str(exc)[:160])
    return sent
