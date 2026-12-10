"""Trending stories: the persistent, shareable community layer.

GET /api/v1/trending            — scoped, ranked list for the feed block + /trending page
GET /api/v1/trending/{slug}     — a shareable story (follows merges): whole-story counts and the
                                  first page of its developments, newest first (?limit=)
GET /api/v1/trending/{slug}/developments — the next pages, rows only (?limit=&before=&facet=)

Stories are made in correlation/stories.py (a record joins one at birth); this route
only serves them. Scope filters (state, sector) mirror the feed's axes.
"""

import json
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.routes.entity import indexable_sql
from api.routes.serialization import outlet_refs
from api.schemas import StoryDevelopmentsPage, TrendingResponse, TrendingStoryDetail
from common import outlets
from common.db import get_db, wait_for_xact_lock
from common.images import REAL_PHOTO_SQL, hi_res, placeholders
from common.stories import boundary_status, listed_sql, story_indexable
from common.taxonomy import TAXONOMY
from correlation.verify import FACETS

router = APIRouter()

# Chains observed in production are 1-2 hops; this is a corruption guard, not a limit.
_MAX_MERGE_HOPS = 8


@router.get("/api/v1/trending", response_model=TrendingResponse)
async def trending(
    state: str | None = None,  # ISO 3166-2, e.g. IN-KA — reuses the feed's geo axis
    sector: str | None = None,
    # A subject node (`education`, `civic.crime`): the hero record's
    # subject_path is the node or under it. Education and Civic & Safety are
    # records of sector `other`, so ?sector= cannot reach them.
    subject: str | None = None,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    limit = min(max(limit, 1), 50)
    # Comma-separated like the feed's: the reader's six subjects are groups of
    # the pipeline's ten (Business & Markets is business+finance). Unknown names
    # are dropped rather than 400'd; an all-unknown list matches nothing.
    sectors = None
    if sector:
        sectors = [x for x in (t.strip() for t in sector.split(",")) if x in TAXONOMY] or [sector]
    rows = (
        await db.execute(
            text(
                f"""
                SELECT st.slug, st.label, st."cast" AS cast, st.source_count, st.velocity,
                       st.sector, st.regions, st.hero_event_id, st.summary,
                       -- the members only where they are counted live: 13k ids are not detoasted
                       CASE WHEN st.summary ?& CAST(:summary_keys AS text[]) THEN NULL
                            ELSE st.member_event_ids END AS member_event_ids,
                       st.first_seen_at, st.last_updated_at, st.anchor_event_id,
                       coalesce(st.pinned_until > now(), false) AS pinned,
                       e.title AS hero_title, e.image_url AS hero_image
                FROM stories st
                LEFT JOIN events e ON e.id = st.hero_event_id
                WHERE {listed_sql("st")}
                  AND (CAST(:state AS text) IS NULL OR :state = ANY(st.regions))
                  AND (CAST(:sectors AS text[]) IS NULL OR st.sector = ANY(:sectors))
                  AND (CAST(:subject AS text) IS NULL OR e.subject_path = :subject OR e.subject_path LIKE :subject_under)
                -- A pinned story leads; then a running story (a founder-written scope: a war, a
                -- tournament) while it is listed; then the heat.
                ORDER BY coalesce(st.pinned_until > now(), false) DESC, (st.scope IS NOT NULL) DESC,
                         st.velocity DESC, st.source_count DESC, st.last_updated_at DESC
                LIMIT :lim
                """
            ),
            {"state": state, "sectors": sectors, "subject": subject, "subject_under": f"{subject}.%", "lim": limit,
             "summary_keys": list(SUMMARY_KEYS)},
        )
    ).mappings().all()
    counts, photos = await _list_counts_and_photos(db, rows)
    return {
        "stories": [
            {
                "route": None,
                "boundary_status": boundary_status(r["anchor_event_id"]),
                "indexable": story_indexable(boundary_status(r["anchor_event_id"]), c["developments"],
                                             served_source_count(c, r["source_count"])),
                "pinned": r["pinned"],
                "slug": r["slug"],
                "label": r["label"],
                "photos": pics,
                "cast": (r["cast"] or [])[:3],
                "source_count": served_source_count(c, r["source_count"]),
                "velocity": r["velocity"],  # distinct new outlets in the last 6h
                "developments": c["developments"],
                "days": c["days"],
                "sector": r["sector"],
                "hero_title": r["hero_title"],
                "hero_image": r["hero_image"],
                # The chart of arcs prints LAST MOVED and SPAN, and a row opens
                # the ticket of the story's hero event with the route in view.
                "hero_event_id": str(r["hero_event_id"]) if r["hero_event_id"] else None,
                "first_seen_at": r["first_seen_at"].isoformat() if r["first_seen_at"] else None,
                "last_updated_at": r["last_updated_at"].isoformat() if r["last_updated_at"] else None,
            }
            for r, pics, c in zip(rows, photos, counts, strict=True)
        ]
    }


STORY_PHOTOS = 4


async def story_counts(db: AsyncSession, member_ids_per_story: list[list]) -> list[dict]:
    """The counts a story prints, the same on the list and on its page: per member list,
    `days` (24-hour periods from first report to latest, plus one, as the web counts
    them; None with no developments), `developments` (members that exist), `reports`,
    `outlets` (one entry per masthead AND language, that publisher's feeds in that
    language summed, named by the busiest; most reports first), `mastheads` (distinct
    publishers) and `languages` (none = "en", as web/src/lib/coverage.ts languagesOf).
    So a publisher with English and Hindi feeds is two entries and one masthead, and the
    page's language groups match `languages`.

    Two queries for the whole batch (_count_inputs)."""
    inputs = await _count_inputs(db, member_ids_per_story)
    reg = await outlets.registry(db) if any(filed for _, filed in inputs) else {}
    return [_counts_for(span, filed, reg) for span, filed in inputs]


async def _count_inputs(db: AsyncSession, member_ids_per_story: list[list]) -> list[tuple[tuple | None, dict]]:
    """Per member list, (span, filed): (developments, first, last) or None, and reports per
    source slug. Aggregated per story in Postgres: the batch goes in as parallel arrays
    (story index, member id), uuid against uuid."""
    pairs = sorted({(i, str(e)) for i, ids in enumerate(member_ids_per_story) for e in ids})
    span: dict[int, tuple] = {}
    filed: dict[int, dict[str, int]] = {}
    if pairs:
        batch = {"idx": [i for i, _ in pairs], "ids": [e for _, e in pairs]}
        for idx, n, first, last in await db.execute(
            text(
                f"""
                SELECT mem.idx, count(*), min({_PUBLISHED}), max({_PUBLISHED})
                FROM {_MEMBERS} JOIN events e ON e.id = mem.event_id
                GROUP BY mem.idx
                """
            ),
            batch,
        ):
            span[idx] = (n, first, last)
        for idx, slug, n in await db.execute(
            text(
                f"""
                SELECT mem.idx, s.slug, count(*)
                FROM {_MEMBERS}
                JOIN event_memberships m ON m.event_id = mem.event_id
                JOIN articles a ON a.id = m.article_id
                JOIN raw_items ri ON ri.id = a.raw_item_id
                JOIN sources s ON s.id = ri.source_id
                GROUP BY mem.idx, s.slug
                """
            ),
            batch,
        ):
            filed.setdefault(idx, {})[slug] = int(n)
    return [(span.get(i), filed.get(i, {})) for i in range(len(member_ids_per_story))]


# The record's clock (correlation/threads._TIMELINE_ROWS) and a batch of member lists.
_PUBLISHED = "COALESCE(e.first_published_at, e.first_seen_at)"
_MEMBERS = "unnest(CAST(:idx AS int[]), CAST(:ids AS uuid[])) AS mem(idx, event_id)"


def _counts_for(span: tuple | None, per_feed: dict[str, int], reg: dict) -> dict:
    n, first, last = span or (0, None, None)
    # Sources not in the registry are skipped, as outlet_refs skips them, and so are the
    # raw-record feeds (NVD, CISA KEV): records, not outlets (common/outlets.record_indexable).
    groups: dict[tuple[str, str], list[tuple[str, int]]] = {}
    for slug, reports in per_feed.items():
        if slug in reg and slug not in outlets.RAW_RECORD_FEEDS:
            groups.setdefault((reg[slug].publisher, reg[slug].language or "en"), []).append((slug, reports))
    entries = []
    for feeds in groups.values():
        busiest = min(feeds, key=lambda f: (-f[1], f[0]))[0]
        entries.append({"outlet": outlet_refs([busiest], reg)[0], "reports": sum(r for _, r in feeds)})
    entries.sort(key=lambda o: (-o["reports"], o["outlet"].name))
    return {
        "days": (last - first) // timedelta(days=1) + 1 if n else None,
        "developments": n,
        "reports": sum(per_feed.values()),
        "outlets": entries,
        "mastheads": len({publisher for publisher, _ in groups}),
        "languages": len({language for _, language in groups}),
    }


def story_members(story) -> list[str]:
    """A story row's member ids as the timeline, the counts and the facets all read them:
    `member_event_ids`, plus the hero when the list misses it."""
    ids = [str(m) for m in (story["member_event_ids"] or [])]
    hero = story["hero_event_id"]
    return ids if hero is None or str(hero) in ids else [*ids, str(hero)]


def served_source_count(counts: dict, stored: int) -> int:
    """The source count a story prints: its mastheads, else (none counted) the stored figure."""
    return counts["mastheads"] or stored


STORY_COUNTS_CHUNK = 500  # stories per story_counts call: no request sends one unbounded batch


async def indexable_stories(db: AsyncSession, rows: list) -> list:
    """The rows whose page asks to be indexed (common/stories.story_indexable), in order,
    counted as the page counts them: the one statement of the rule over rows, read by the
    stories sitemap and IndexNow. Rows carry member_event_ids, hero_event_id,
    anchor_event_id and source_count."""
    # An anchorless row (grouped before the judge) can never pass: do not count it.
    verified = [r for r in rows if boundary_status(r["anchor_event_id"]) == "verified"]
    out = []
    for i in range(0, len(verified), STORY_COUNTS_CHUNK):
        chunk = verified[i : i + STORY_COUNTS_CHUNK]
        counts = await story_counts(db, [story_members(r) for r in chunk])
        out += [
            r for r, c in zip(chunk, counts, strict=True)
            if story_indexable("verified", c["developments"], served_source_count(c, r["source_count"]))
        ]
    return out


def _pick_photos(cands: list, publisher, limit: int) -> list:
    """Up to `limit` of the candidate reports' pictures, in order: a repeated URL
    and a near-identical hash are dropped, then one per publisher first, then the
    rest."""
    from common.imagehash import hamming

    publishers = {publisher(r) for r in cands}
    seen_urls: set[str] = set()
    hashes: list[str] = []
    first: set[str] = set()
    lead, rest = [], []
    for r in cands:
        # Stop once the pick can no longer change: `limit` publishers lead, or
        # every publisher leads and the rest fill the page. Each photo is checked
        # against every one kept, so scanning all of them is quadratic: 17.7M
        # comparisons and 10s on a 3,699-record story (2026-10-16).
        if len(lead) >= limit or (len(first) == len(publishers) and len(lead) + len(rest) >= limit):
            break
        if r["image_url"] in seen_urls:
            continue
        h = r["image_phash"]
        if h and any(hamming(h, x) <= 8 for x in hashes):
            continue
        seen_urls.add(r["image_url"])
        if h:
            hashes.append(h)
        pub = publisher(r)
        (rest if pub in first else lead).append(r)
        first.add(pub)
    return (lead + rest)[:limit]


async def story_photos(db: AsyncSession, member_ids_per_story: list[list], limit: int = STORY_PHOTOS) -> list[list[dict]]:
    """Up to STORY_PHOTOS distinct photographs per story, across its developments.

    One query for the page: every member report with a real picture (no
    placeholder — common/images.placeholders), newest first. Then per
    story: one per publisher first (BBC's language editions upload the same
    picture under new ids), near-identical hashes dropped, credited with the
    outlet that took it."""
    picked = await _photo_rows(db, member_ids_per_story, limit)
    reg = await outlets.registry(db) if any(picked) else {}
    return [_photos_out(rows, reg) for rows in picked]


async def _photo_rows(db: AsyncSession, member_ids_per_story: list[list], limit: int) -> list[list[dict]]:
    """Per member list, the picked report rows: {image_url, url, source_slug}."""
    all_ids = sorted({str(e) for ids in member_ids_per_story for e in ids})
    if not all_ids:
        return [[] for _ in member_ids_per_story]
    furniture = list(await placeholders(db))
    reg = await outlets.registry(db)
    # Driven from the ids (unnest), the placeholder test outside the subquery. OFFSET 0 is
    # an optimisation fence: without it Postgres flattens the subquery, plans from the
    # placeholder filter and ran past 30 s on production; with it, 366 ms (T-007-b).
    rows = (
        await db.execute(
            text(
                f"""
                SELECT * FROM (
                    SELECT m.event_id, ri.image_url, ri.image_phash, ri.url, s.slug AS source_slug, ri.published_at
                    FROM unnest(CAST(:ids AS uuid[])) AS u(id)
                    JOIN event_memberships m ON m.event_id = u.id
                    JOIN articles a ON a.id = m.article_id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    JOIN sources s ON s.id = ri.source_id
                    WHERE ri.image_url IS NOT NULL
                    OFFSET 0
                ) ri
                WHERE {REAL_PHOTO_SQL}
                ORDER BY ri.published_at DESC NULLS LAST, ri.url  -- a fixed order: refresh_summaries rewrites only on change
                """
            ),
            {"ids": all_ids, "placeholders": furniture},
        )
    ).mappings().all()
    by_event: dict[str, list] = {}
    for r in rows:
        by_event.setdefault(str(r["event_id"]), []).append(r)

    def publisher(r) -> str:
        return reg[r["source_slug"]].publisher if r["source_slug"] in reg else r["source_slug"]

    return [
        [{k: r[k] for k in ("image_url", "url", "source_slug")}
         for r in _pick_photos([r for e in ids for r in by_event.get(str(e), [])], publisher, limit)]
        for ids in member_ids_per_story
    ]


def _photos_out(rows: list[dict], reg: dict) -> list[dict]:
    return [
        {
            "url": hi_res(r["image_url"]),
            "article_url": r["url"],
            "outlet": next(iter(outlet_refs([r["source_slug"]], reg)), None),
        }
        for r in rows
    ]


SUMMARY_KEYS = ("n", "first", "last", "filed", "photos")


def stored_summary(s) -> dict | None:
    """A summary the list can serve, else None (counted live): one missing a key is treated as absent."""
    return s if isinstance(s, dict) and all(k in s for k in SUMMARY_KEYS) else None


def from_summary(s: dict, reg: dict) -> tuple[dict, list[dict]]:
    """A stored summary (refresh_summaries) as the counts and photos the live path prints."""
    span = (s["n"], datetime.fromisoformat(s["first"]), datetime.fromisoformat(s["last"])) if s["n"] else None
    return _counts_for(span, s["filed"], reg), _photos_out(s["photos"], reg)


async def _list_counts_and_photos(db: AsyncSession, rows: list) -> tuple[list[dict], list[list[dict]]]:
    """The list's counts and photos: from the stored summary, else (none yet) live."""
    live = [i for i, r in enumerate(rows) if stored_summary(r.get("summary")) is None]
    counts = await story_counts(db, [story_members(rows[i]) for i in live])
    photos = await story_photos(db, [rows[i]["member_event_ids"] or [] for i in live])
    by_row = dict(zip(live, zip(counts, photos, strict=True), strict=True))
    reg = await outlets.registry(db) if len(live) < len(rows) else {}
    out = [by_row[i] if i in by_row else from_summary(r["summary"], reg) for i, r in enumerate(rows)]
    return [c for c, _ in out], [p for _, p in out]


SUMMARY_CHUNK = 50  # stories per refresh_summaries batch


async def refresh_summaries(db: AsyncSession) -> int:
    """Write `summary` for every listed story (common/stories.listed_sql) and clear it on
    the rest, so no unserved story keeps stale inputs. The worker's trending tick, after
    refresh_stories commits. `summary` is this function's alone: a whole-value write.
    Accepted bound: stored values lag membership by at most one tick; a newly listed story
    is computed live until the next tick. Returns the rows rewritten (unchanged ones are not)."""
    rows = (await db.execute(text(
        f"SELECT id, member_event_ids, hero_event_id FROM stories st WHERE {listed_sql('st')}"
    ))).mappings().all()
    out = []
    for i in range(0, len(rows), SUMMARY_CHUNK):
        chunk = rows[i : i + SUMMARY_CHUNK]
        inputs = await _count_inputs(db, [story_members(r) for r in chunk])
        photos = await _photo_rows(db, [r["member_event_ids"] or [] for r in chunk], STORY_PHOTOS)
        out += [{"id": str(r["id"]), "summary": _summary(span, filed, pics)}
                for r, (span, filed), pics in zip(chunk, inputs, photos, strict=True)]
    # The story writers' lock (assign_story, apply_merges), taken after the reads: the UPDATEs
    # lock story rows, and taking them in another order than those writers could deadlock.
    await wait_for_xact_lock(db, "stories.assign")
    written = await db.execute(text(
        "UPDATE stories SET summary = x.summary FROM jsonb_to_recordset(CAST(:rows AS jsonb)) AS x(id uuid, summary jsonb) "
        "WHERE stories.id = x.id AND stories.summary IS DISTINCT FROM x.summary"
    ), {"rows": json.dumps(out)})
    await db.execute(text(f"UPDATE stories st SET summary = NULL WHERE st.summary IS NOT NULL AND NOT {listed_sql('st')}"))
    return written.rowcount


def _summary(span: tuple | None, filed: dict, photos: list[dict]) -> dict:
    n, first, last = span or (0, None, None)
    return {"n": n, "first": first and first.isoformat(), "last": last and last.isoformat(), "filed": filed,
            "photos": photos}


# Shared-cast weight a related story must reach: one actor named by two active
# stories (1/2), or several named by a handful. Two national magnets (1/15 each)
# do not get there.
RELATED_MIN_WEIGHT = 0.5


async def _cast_refs(db: AsyncSession, names: list[str]) -> list[dict]:
    """[{name, slug, indexable}] for the cast, slug omitted where no entity row matches."""
    if not names:
        return []
    rows = (
        await db.execute(
            text(f"SELECT en.name, en.slug, {indexable_sql('en.id')} FROM entities en WHERE en.name = ANY(CAST(:names AS text[]))"),
            {"names": names},
        )
    ).all()
    by_name = {r[0]: (r[1], r[2]) for r in rows}
    refs = []
    for n in names:
        slug, indexable = by_name.get(n, (None, False))
        refs.append({"name": n, "slug": slug, "indexable": indexable})
    return refs


async def _related_stories(db: AsyncSession, story_id, member_ids: list, cast: list[str]) -> list[dict]:
    """Different stories that touch this one, two ways the record can say so:
    a causal note in event_links crossing the story boundary, or protagonists
    in common — weighted 1/df over the active stories, so two stories that
    share only a national magnet (a party, a prime minister) are not related
    by it, while one specific actor in common is. The same lesson as
    clustering's IDF rule: down-weight the ubiquitous, never cut it off. At
    most five, the strongest first."""
    members = [str(m) for m in member_ids]
    if not members and not cast:
        return []
    # Links compare as uuid so their indexes are used, then hash-join against the
    # active stories' members. The old form cast link ids to text and probed every
    # story (40k, mostly dormant) with jsonb `?` per link: on a 3,699-member story
    # it ran for over an hour, stacked one copy per visit and filled /dev/shm until
    # every query failed (2026-10-16). `shared` is cut to active stories too, which
    # the final WHERE already required.
    rows = (
        await db.execute(
            text(
                """
                WITH linked AS (
                    SELECT (CASE WHEN el.from_event_id = ANY(CAST(:members AS uuid[]))
                                 THEN el.to_event_id ELSE el.from_event_id END)::text AS event_id
                    FROM event_links el
                    WHERE el.relation <> 'none'
                      AND (el.from_event_id = ANY(CAST(:members AS uuid[]))
                           OR el.to_event_id = ANY(CAST(:members AS uuid[])))
                ),
                causal AS (
                    SELECT DISTINCT st.id
                    FROM stories st, jsonb_array_elements_text(st.member_event_ids) AS m(event_id)
                    WHERE st.status = 'active' AND st.merged_into IS NULL
                      AND m.event_id IN (SELECT event_id FROM linked)
                ),
                df AS (
                    SELECT c.name, count(*) AS df
                    FROM stories st, jsonb_array_elements_text(st."cast") AS c(name)
                    WHERE st.status = 'active' AND st.merged_into IS NULL
                    GROUP BY c.name
                ),
                shared AS (
                    SELECT st.id,
                           array_agg(c.name ORDER BY df.df, c.name) AS names,
                           sum(1.0 / df.df) AS weight
                    FROM stories st, jsonb_array_elements_text(st."cast") AS c(name)
                    JOIN df ON df.name = c.name
                    WHERE c.name = ANY(:cast) AND st.status = 'active' AND st.merged_into IS NULL
                    GROUP BY st.id
                )
                SELECT st.slug, st.label, st.source_count, st.velocity, st.last_updated_at,
                       jsonb_array_length(st.member_event_ids) AS developments,
                       COALESCE(sh.names, ARRAY[]::text[]) AS shared_cast,
                       (ca.id IS NOT NULL) AS causal
                FROM stories st
                LEFT JOIN causal ca ON ca.id = st.id
                LEFT JOIN shared sh ON sh.id = st.id
                WHERE st.id <> :sid AND st.status = 'active' AND st.merged_into IS NULL
                  AND (ca.id IS NOT NULL OR sh.weight >= :min_weight)
                ORDER BY (ca.id IS NOT NULL) DESC, COALESCE(sh.weight, 0) DESC, st.source_count DESC
                LIMIT 5
                """
            ),
            {"members": members, "cast": cast, "sid": story_id, "min_weight": RELATED_MIN_WEIGHT},
        )
    ).mappings().all()
    return [
        {
            "slug": r["slug"], "label": r["label"], "developments": r["developments"], "source_count": r["source_count"],
            "velocity": r["velocity"], "last_updated_at": r["last_updated_at"].isoformat() if r["last_updated_at"] else None,
            "shared_cast": list(r["shared_cast"] or []), "causal": bool(r["causal"]),
        }
        for r in rows
    ]


def _parse_cursor(before: str | None) -> tuple[datetime, uuid.UUID] | None:
    """`<published iso8601>~<event uuid>`, as `next_before` prints it; anything else is a 422."""
    if before is None:
        return None
    try:
        t, eid = before.split("~")
        published = datetime.fromisoformat(t)
        if published.tzinfo is None:
            raise ValueError("no timezone")
        # In UTC, so a time at the calendar's edge fails here, not in asyncpg (a 500).
        return published.astimezone(UTC), uuid.UUID(eid)
    except (ValueError, OverflowError) as exc:
        raise HTTPException(status_code=422, detail="malformed cursor") from exc


async def _facet_counts(db: AsyncSession, member_ids: list) -> list[dict]:
    """The whole story's developments by kind (correlation/verify.FACETS), most first."""
    rows = await db.execute(
        text("SELECT facet, count(*) AS n FROM story_events WHERE event_id = ANY(CAST(:ids AS uuid[])) "
             "AND facet IS NOT NULL GROUP BY facet ORDER BY n DESC, facet"),
        {"ids": [str(m) for m in member_ids]},
    )
    return [{"facet": f, "n": int(n)} for f, n in rows]


async def _lead_outlets(db: AsyncSession, event_ids: list[str]) -> dict[str, tuple[str, str | None]]:
    """Whose headline each record's title is, and in what language: the outlet of its
    earliest report that carries exactly that title (correlation/consumer.canonical_title
    keeps the creating report's own when Prism wrote none). No report with that title, no
    name: the page then says nothing rather than credit the wrong outlet."""
    rows = await db.execute(
        text(
            """
            SELECT DISTINCT ON (m.event_id) m.event_id::text, s.name, COALESCE(ri.language, s.language)
            FROM event_memberships m
            JOIN events e ON e.id = m.event_id
            JOIN articles a ON a.id = m.article_id
            JOIN raw_items ri ON ri.id = a.raw_item_id
            JOIN sources s ON s.id = ri.source_id
            WHERE m.event_id = ANY(CAST(:ids AS uuid[])) AND ri.title = e.title
            ORDER BY m.event_id, ri.published_at NULLS LAST, a.id
            """
        ),
        {"ids": event_ids},
    )
    return {eid: (name, language) for eid, name, language in rows}


async def _story_counts_and_ends(db: AsyncSession, members: list[str], ends: list[dict],
                                 summary: dict | None = None) -> tuple[dict, list[dict]]:
    """The story's counts and its latest and first records ([] or both) with their own,
    in one story_counts call. The whole story's come from its stored summary when it has
    one, as the list's do; the ends are always counted live."""
    end_ids = [[d["id"]] for d in ends]
    if stored_summary(summary) is None:
        whole, *per_end = await story_counts(db, [members, *end_ids])
    else:
        whole, per_end = from_summary(summary, await outlets.registry(db))[0], await story_counts(db, end_ids)
    leads = await _lead_outlets(db, [d["id"] for d in ends]) if ends else {}
    out = []
    for d, c in zip(ends, per_end, strict=True):
        outlet, language = leads.get(d["id"], (None, None))
        # Prism writes its headline in English (canonical_title); an outlet's own is in its report's language.
        out.append({**d, "lead_outlet": outlet, "headline_lang": "en" if d["headline_by"] == "prism" else language,
                    "reports": c["reports"], "outlets": c["mastheads"], "languages": c["languages"]})
    return whole, out


async def _blank_placeholders(db: AsyncSession, devs: list[dict]) -> None:
    """A development's own picture, never a placeholder (the timeline shows it).

    The hash check reads only these records' own reports: raw_items has no index on
    image_url or image_phash, and this runs on every page of a story."""
    furniture = await placeholders(db)
    urls = [d["image_url"] for d in devs if d.get("image_url")]
    if not urls or not furniture:
        return
    bad = {u for u in urls if u in furniture} | set(
        (
            await db.execute(
                text(
                    """
                    SELECT DISTINCT ri.image_url
                    FROM event_memberships m
                    JOIN articles a ON a.id = m.article_id
                    JOIN raw_items ri ON ri.id = a.raw_item_id
                    WHERE m.event_id = ANY(CAST(:ids AS uuid[]))
                      AND ri.image_phash = ANY(CAST(:h AS text[])) AND ri.image_url = ANY(CAST(:u AS text[]))
                    """
                ),
                {"ids": [d["id"] for d in devs], "h": list(furniture), "u": urls},
            )
        ).scalars().all()
    )
    for d in devs:
        if d.get("image_url") in bad:
            d["image_url"] = None


def _check_facet(facet: str | None) -> None:
    if facet is not None and facet not in FACETS:
        raise HTTPException(status_code=422, detail=f"facet must be one of {sorted(FACETS)}")


def _next_before(devs: list[dict], more: bool) -> str | None:
    """The cursor after the last row served, when more rows follow it (see _parse_cursor)."""
    return f"{devs[-1]['first_published_at']}~{devs[-1]['id']}" if more and devs else None


_STORY_SQL = ('SELECT id, slug, label, "cast" AS cast, member_event_ids, hero_event_id, anchor_event_id, '
              "sector, source_count, velocity, status, merged_into, summary FROM stories ")


async def _resolve_story(db: AsyncSession, slug: str):
    """The story a slug names, following merges (`merged_into`) to the canonical one so an
    old share link keeps resolving. 404 for no such story."""
    story = (await db.execute(text(_STORY_SQL + "WHERE slug = :slug"), {"slug": slug})).mappings().first()
    if story is None:
        raise HTTPException(status_code=404, detail="no such story")
    # Follow the merge chain to its end.
    #
    # This used to take exactly one hop, on the stated assumption that "merges
    # always point at a canonical". Production disagrees: an audit on 2026-07-28
    # found a two-hop chain among 356 merged rows. One hop lands on a story that
    # is ITSELF merged — dormant, superseded, not what the reader should see —
    # so that share link silently resolved to a dead story instead of the live one.
    #
    # Bounded rather than `while`: a cycle would hang the request thread, and a
    # chain longer than this is corruption worth failing loudly on.
    seen: set[str] = set()
    for _ in range(_MAX_MERGE_HOPS):
        if story["merged_into"] is None:
            return story
        nxt = str(story["merged_into"])
        if nxt in seen:
            raise HTTPException(status_code=500, detail="merge cycle")
        seen.add(nxt)
        story = (await db.execute(text(_STORY_SQL + "WHERE id = :id"), {"id": nxt})).mappings().first()
        if story is None:
            raise HTTPException(status_code=404, detail="no such story")
    if story["merged_into"] is not None:
        raise HTTPException(status_code=500, detail="merge chain too deep")
    return story


@router.get("/api/v1/trending/{slug}/developments", response_model=StoryDevelopmentsPage)
async def trending_story_developments(
    slug: str,
    limit: int = Query(30, ge=1, le=100),
    before: str | None = None,  # `next_before` of the previous page
    facet: str | None = None,  # one of correlation/verify.FACETS
    db: AsyncSession = Depends(get_db),
):
    """One page of a story's developments, newest first, and nothing else: the story
    page's "Older" and its facet filter, without re-running the header."""
    from correlation.threads import story_developments_page

    cursor = _parse_cursor(before)
    _check_facet(facet)
    story = await _resolve_story(db, slug)
    devs, more = [], False
    if story["hero_event_id"]:
        devs, more = await story_developments_page(
            uuid.UUID(str(story["hero_event_id"])), story_members(story), limit=limit, before=cursor, facet=facet,
            session=db,
        )
    await _blank_placeholders(db, devs)
    return {"developments": devs, "next_before": _next_before(devs, more)}


@router.get("/api/v1/trending/{slug}", response_model=TrendingStoryDetail)
async def trending_story(slug: str, limit: int = Query(30, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    """A shareable story: its header and the first page of its developments, newest first
    (the next pages: /developments). Follows a merge and returns `canonical_slug` for the
    client to swap the URL. The counts, facets and the latest and first records are the
    whole story's."""
    story = await _resolve_story(db, slug)
    members = story_members(story)
    from correlation.threads import story_timeline_from_members

    timeline: dict = {"developments": [], "cast": [], "more": False}
    if story["hero_event_id"]:
        # Pin the share view to the member set this slug EARNED, so a shared link
        # keeps its identity as coverage and boundaries shift.
        timeline = await story_timeline_from_members(uuid.UUID(str(story["hero_event_id"])), members, limit=limit,
                                                     session=db)
    related = await _related_stories(db, story["id"], story["member_event_ids"] or [], story["cast"] or [])
    photos = (await story_photos(db, [story["member_event_ids"] or []], limit=8))[0]
    devs = timeline["developments"]
    ends = [d for d in (timeline.get("latest"), timeline.get("first")) if d]
    counts, ends = await _story_counts_and_ends(db, members, ends, story["summary"])
    await _blank_placeholders(db, devs + ends)
    latest, first = ends or [None, None]
    return {
        "photos": photos,
        "outlets": counts["outlets"],
        # A judge-built story is verified (common/stories.boundary_status); an anchorless
        # one fails closed: related coverage, never verified chronology.
        "boundary_status": boundary_status(story["anchor_event_id"]),
        "indexable": story_indexable(boundary_status(story["anchor_event_id"]), counts["developments"],
                                     served_source_count(counts, story["source_count"])),
        "related": related,
        "slug": story["slug"],
        "canonical_slug": story["slug"],  # if != the requested slug, the client should redirect
        "label": story["label"],
        "cast": story["cast"] or [],
        # The same names with the address of each actor's page, where one exists.
        # Resolved here because identity is the server's (common.text.slugify is
        # Unicode-aware so an Indic name does not fold to nothing in a browser).
        "cast_refs": await _cast_refs(db, story["cast"] or []),
        "sector": story["sector"],
        "source_count": served_source_count(counts, story["source_count"]),
        "velocity": story["velocity"],
        "status": story["status"],
        "developments": devs,
        "next_before": _next_before(devs, timeline.get("more", False)),
        "counts": {**{k: counts[k] for k in ("days", "developments", "languages")}, "outlets": counts["mastheads"]},
        "facets": await _facet_counts(db, members),
        "latest": latest,
        "first": first,
        "timeline_cast": timeline.get("cast", []),
        "branches": None,
    }
