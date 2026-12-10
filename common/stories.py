"""What a story (a trending arc) may claim about itself. Read by the API that
serves stories and by the worker that announces them to search engines, so the
two cannot disagree."""

# Promotion is a deliberate code/config change after the time-held-out,
# two-labeller story evaluation passes. Until then no story claims verified
# chronology: the API serves no route tree a client could mistake for one, and
# no story asks to be indexed — a provisional grouping drifts, and four of them
# sat in Search Console's "crawled - currently not indexed" with URLs promising
# one event and pages showing another (2026-09-21).
STORY_BOUNDARY_STATUS = "provisional"


def boundary_status(anchor_event_id) -> str:
    """A story the judge built (correlation/stories.py: every record confirmed part
    of it at birth; 0.93-0.98 of joins right on 60 read blind, 2026-10-02) is
    verified. An anchorless story, grouped before the judge, keeps STORY_BOUNDARY_STATUS."""
    return "verified" if anchor_event_id else STORY_BOUNDARY_STATUS


def story_indexable(boundary: str, developments: int, outlets: int) -> bool:
    """Does a story's page ask to be indexed? Served as `indexable` on the list and the
    page (api/routes/trending), which the page's robots read; applied over rows by
    api/routes/trending.indexable_stories for the stories sitemap and IndexNow."""
    return boundary == "verified" and developments >= 2 and outlets >= 2


def listed_sql(alias: str) -> str:
    """SQL: the stories /trending lists — active, or pinned by a founder
    (api/routes/admin_stories.py) while the pin holds, never merged. Never NULL, so
    `NOT (...)` picks exactly the rest. Read by the list and by refresh_summaries."""
    return (f"(({alias}.status = 'active' OR (coalesce({alias}.pinned_until > now(), false) "
            f"AND {alias}.status <> 'shadow')) AND {alias}.merged_into IS NULL)")


# SQL over the `stories` table, unaliased: the stories whose page could ask to be indexed,
# before any counting — the stories sitemap's and IndexNow's candidates. Judge-built,
# never merged, never shadow; dormant too, as the page's robots do not read the status.
# Two records at least (story_members): a NULL hero or list leaves the last test unknown,
# which WHERE drops, since no hero and fewer than two members is one record at most.
INDEX_CANDIDATE_SQL = (
    "anchor_event_id IS NOT NULL AND merged_into IS NULL AND status <> 'shadow' "
    "AND (jsonb_array_length(member_event_ids) >= 2 OR NOT (member_event_ids ? hero_event_id::text))"
)
