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
    verified. A Leiden grouping keeps STORY_BOUNDARY_STATUS."""
    return "verified" if anchor_event_id else STORY_BOUNDARY_STATUS


def story_indexable(boundary: str, developments: int, outlets: int) -> bool:
    """Does a story's page ask to be indexed? Served as `indexable` on the list and the
    page (api/routes/trending), which the page's robots read; applied over rows by
    api/routes/trending.indexable_stories for the stories sitemap and IndexNow."""
    return boundary == "verified" and developments >= 2 and outlets >= 2


def listed_sql(alias: str) -> str:
    """SQL: is the stories row `alias` on the list (/api/v1/trending)? Active, or pinned
    by a founder (api/routes/admin_stories.py) while the pin holds; never a shadow
    story, never a merged one. `alias` is a table alias pasted into the SQL — never a value."""
    a = alias
    return f"({a}.status = 'active' OR ({a}.pinned_until > now() AND {a}.status <> 'shadow')) AND {a}.merged_into IS NULL"
