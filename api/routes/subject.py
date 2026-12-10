"""The subject tree as the reader meets it: a nav, a node, and its stories.

A node is a URL and a feed or it should not exist (`common/subjects.py`). This
is the half that makes that true: `/api/v1/subjects` is the tree the nav
renders, and `/api/v1/subject/{path}` is one node with the stories under it —
under IT, not under its exact path, so `civic.crime` returns the violent, the
property and the unsplit ones together. That prefix query is the whole reason
the path is a dotted string with a `text_pattern_ops` index.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from api.queries.records import subject_counts, subject_record_count, subject_records
from api.schemas import SubjectNode, SubjectPage, SubjectTree
from api.serialization import build_feed_item
from common import outlets, subjects
from common.db import get_db
from common.lenses import get_lens

router = APIRouter()

MAX_STORIES = 60
# Both routes are public, identical for every reader, and each runs a real
# aggregate: the tree a GROUP BY over events, a node a prefix scan plus its own
# COUNT(*). Nothing here is personalised, so the answer is cacheable at the edge
# and the origin should not recompute it per reader (security review, 2026-09-22).
TREE_CACHE = "public, s-maxage=900, stale-while-revalidate=3600"
NODE_CACHE = "public, s-maxage=120, stale-while-revalidate=600"


def _node(path: str, count: int | None = None) -> SubjectNode:
    s = subjects.get(path)
    return SubjectNode(
        path=s.path, slug=s.path.rsplit(".", 1)[-1], label=s.label,
        depth=subjects.depth(s.path), story_count=count,
    )


@router.get("/api/v1/subjects", response_model=SubjectTree)
async def get_subjects(response: Response, db: AsyncSession = Depends(get_db)) -> SubjectTree:
    """Every node, with how many served stories sit under it in the live window.

    The count is LIVENESS — stories in the last 30 days — which is what the nav
    needs to avoid offering a reader a room nobody has been in this month. A
    node's own page counts its whole archive instead; the two numbers answer
    different questions and are deliberately not the same."""
    response.headers["Cache-Control"] = TREE_CACHE
    rows = await subject_counts(db)
    # A story on a leaf counts for every ancestor: `civic` holds what
    # `civic.crime.violent` holds.
    counts: dict[str, int] = {}
    for path, n in rows:
        parts = path.split(".")
        for i in range(1, len(parts) + 1):
            counts[".".join(parts[:i])] = counts.get(".".join(parts[:i]), 0) + n
    return SubjectTree(
        roots=[_node(p, counts.get(p, 0)) for p in subjects.ROOTS],
        nodes=[_node(s.path, counts.get(s.path, 0)) for s in subjects.SUBJECTS],
    )


@router.get("/api/v1/subject/{path:path}", response_model=SubjectPage)
async def get_subject(
    path: str,
    response: Response,
    limit: int = Query(default=30, ge=1, le=MAX_STORIES),
    lens: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> SubjectPage:
    """One node, its ancestors, its children, and the stories under it."""
    path = path.strip("/").replace("/", ".")
    if not subjects.is_valid(path):
        raise HTTPException(status_code=404, detail="no such subject")
    response.headers["Cache-Control"] = NODE_CACHE

    rows = await subject_records(db, path, limit)

    total = await subject_record_count(db, path)

    registry = await outlets.registry(db)
    active_lens = get_lens(lens)
    parts = path.split(".")
    return SubjectPage(
        node=_node(path, total),
        ancestors=[_node(".".join(parts[:i])) for i in range(1, len(parts))],
        children=[_node(c.path) for c in subjects.children(path)],
        story_count=total,
        stories=[build_feed_item(row, active_lens, None, None, registry) for row in rows],
    )
