"""IndexNow: tell Bing (and so Copilot / ChatGPT search, which read Bing's
index), Yandex and Naver about records the moment they change, instead of
waiting for a crawl. Google does not take IndexNow; the sitemaps carry it.

The key is public by design — the protocol proves ownership by serving the key
back at https://<host>/<key>.txt (web/public/<key>.txt) — so it lives in code,
not in an environment variable. One POST per run with every URL that changed since
the last accepted run; never a failure that reaches the worker's other jobs.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import text

from common import outlets
from common.config import get_settings
from common.logging import get_logger
from common.outlets import RAW_RECORD_FEEDS, record_indexable
from common.stories import listed_sql
from common.stream import get_redis

logger = get_logger(__name__)

# The feed's own rule (api/routes/feed.py): a record whose only sources are the
# CVE feeds is not journalism and is not served — so not pinged either.
CVE_ONLY_JSON = json.dumps(sorted(RAW_RECORD_FEEDS))

KEY = "f03e0a4bf99412be88776a3ae743d5fd"
ENDPOINT = "https://api.indexnow.org/indexnow"
BATCH = 10_000  # the protocol's cap per submission

# The database clock of the last run whose POST was accepted (or had nothing to send).
SINCE_KEY = "indexnow:since"
# A row written by a transaction that began before the previous run read its clock and
# committed after it carries an earlier last_updated_at: without the overlap it is never sent.
OVERLAP = timedelta(minutes=2)
MAX_LOOKBACK = timedelta(hours=24)  # a key gone stale (the job stopped) does not resend days
FALLBACK = timedelta(minutes=70)  # no readable key: the hourly job's old fixed window


def _host() -> str:
    return get_settings().prism_web_url.rstrip("/").split("://", 1)[-1]


async def changed_urls(db, since: datetime) -> list[str]:
    """Records and stories that moved since `since`: the same rows the feed and the
    list serve (CVE-only records excluded, merged stories excluded), and of those only
    what asks to be indexed — a record from its second outlet
    (common/outlets.record_indexable), a story when its page asks to be indexed
    (common/stories.story_indexable). Announcing a noindex page is a crawl spent on
    nothing. Plus the slugs of stories absorbed since, whose pages now redirect."""
    web = get_settings().prism_web_url.rstrip("/")
    rows = (
        await db.execute(
            text(
                """
                SELECT e.id, e.projection->'source_slugs' FROM events e
                WHERE e.last_updated_at >= :since
                  AND e.merged_into IS NULL
                  AND NOT (
                      COALESCE(jsonb_array_length(e.projection->'source_slugs'), 0) > 0
                      AND (e.projection->'source_slugs') <@ CAST(:cve_only AS jsonb)
                  )
                ORDER BY e.last_updated_at DESC LIMIT 2000
                """
            ),
            {"since": since, "cve_only": CVE_ONLY_JSON},
        )
    ).all()
    reg = await outlets.registry(db)
    events = [r[0] for r in rows if record_indexable(r[1] or [], reg)]
    stories = await _stories_to_announce(db, since)
    absorbed = await _absorbed_since(db, since)
    logger.info("indexnow_changed", records=len(events), stories=len(stories), absorbed=len(absorbed))
    urls = [f"{web}/story/{i}" for i in events] + [f"{web}/trending/{s}" for s in stories + absorbed]
    if urls:
        urls += [f"{web}/feed", f"{web}/trending"]
    return urls


async def _stories_to_announce(db, since: datetime) -> list[str]:
    # The rule the story page applies; imported here, as common must not import the API at load.
    from api.routes.trending import indexable_stories

    rows = (
        await db.execute(
            text(
                f"SELECT st.slug, st.member_event_ids, st.hero_event_id, st.anchor_event_id, st.source_count "
                f"FROM stories st WHERE {listed_sql('st')} "
                "AND st.last_updated_at >= :since ORDER BY st.last_updated_at DESC LIMIT 500"
            ),
            {"since": since},
        )
    ).mappings().all()
    return [r["slug"] for r in await indexable_stories(db, rows)]


async def _absorbed_since(db, since: datetime) -> list[str]:
    """Judge-built stories of two records or more absorbed since `since`: their page answers
    a permanent redirect. correlation/stories.absorb stamps last_updated_at at the merge and
    nothing touches the row again, so with windows that do not overlap it goes out once."""
    return list(
        (
            await db.execute(
                text(
                    "SELECT slug FROM stories WHERE merged_into IS NOT NULL AND anchor_event_id IS NOT NULL "
                    "AND status <> 'shadow' AND jsonb_array_length(member_event_ids) >= 2 "
                    "AND last_updated_at >= :since ORDER BY last_updated_at DESC LIMIT 500"
                ),
                {"since": since},
            )
        ).scalars()
    )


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
        start = datetime.fromisoformat(await get_redis().get(SINCE_KEY)) - OVERLAP
        return max(start, now - MAX_LOOKBACK)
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
