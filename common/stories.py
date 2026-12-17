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
    api/queries/stories.indexable_stories for the stories sitemap and IndexNow."""
    return boundary == "verified" and developments >= 2 and outlets >= 2


def listed_sql(alias: str) -> str:
    """SQL: the stories /trending lists — active, or pinned by a founder
    (api/routes/admin_stories.py) while the pin holds, never merged, judge-built (a story
    grouped before the judge is retired, T-028 phase 3). Never NULL, so `NOT (...)` picks
    exactly the rest. Read by the list and by refresh_summaries. Each arm of the OR has its
    index (ix_stories_status_velocity, ix_stories_pinned_until): a coalesce() round the pin
    walked all 152k stories per /trending request for 3 active ones (T-091-c)."""
    return (f"(({alias}.status = 'active' OR ({alias}.pinned_until IS NOT NULL AND {alias}.pinned_until > now() "
            f"AND {alias}.status <> 'shadow')) AND {alias}.merged_into IS NULL "
            f"AND {alias}.anchor_event_id IS NOT NULL)")


# SQL over the `stories` table, unaliased: the stories whose page could ask to be indexed,
# before any counting — the stories sitemap's and IndexNow's candidates. Judge-built,
# never merged, never shadow; dormant too, as the page's robots do not read the status.
# Two records at least (story_members: its story_events rows plus the hero), so a row that
# is not the hero; with no hero (none in production) any row passes, and indexable_stories
# counts again. One EXISTS, so the planner hashes it: probing each story is 10x slower.
INDEX_CANDIDATE_SQL = (
    "anchor_event_id IS NOT NULL AND merged_into IS NULL AND status <> 'shadow' "
    "AND EXISTS (SELECT 1 FROM story_events se WHERE se.story_id = stories.id "
    "AND se.event_id IS DISTINCT FROM stories.hero_event_id)"
)
