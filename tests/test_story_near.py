"""The judge reads a story's two members nearest the record (PRISM_STORY_NEAR).

exact (the default) sorts every member on every run: `+ 0` keeps the planner off
the HNSW index, which a prepared statement's custom plan used to choose for a
big story and its generic plan did not. ann forces a custom plan every run, so
a big story is read through the index and a small one is still sorted.
"""

import uuid

import pytest
from sqlalchemy import text

import correlation.stories as stories
from common.config import Settings, get_settings
from common.db import session_scope
from tests.test_verified_tier import _at, _db_reachable, _direction, _event_with_member

pytestmark = pytest.mark.asyncio(loop_scope="session")

NEAR_SQL = "story_events x"  # the near-members query; the tests call _near_members alone


async def _seeded(s, g: list[float], tag: str):
    """A story whose members sit at known distances from `g`, and a probe at `g`."""
    founder = await _event_with_member(s, f"Founder {tag}", _at(g, 0.5))
    sid = await stories._found(s, await stories._record(s, founder), "shadow")
    gists = {}
    for d in (0.30, 0.05, 0.20, 0.10, 0.40, 0.15):
        v = _at(g, d)
        eid = await _event_with_member(s, f"Member {d} {tag}", v)
        await stories._join(s, await stories._record(s, eid), sid, 0.9, "event")
        gists[f"Member {d} {tag}"] = v
    probe = await stories._record(s, await _event_with_member(s, f"Probe {tag}", g))
    return sid, probe, gists


def _brute_force(g: list[float], gists: dict[str, list[float]]) -> list[str]:
    dist = {t: 1 - sum(a * b for a, b in zip(g, v, strict=True)) for t, v in gists.items()}
    return sorted(dist, key=dist.get)[: stories.NEAR_MEMBERS]


def _spy(s, seen: list):
    """Record each statement's SQL and, before the near-members query, the session's plan_cache_mode."""
    execute = s.execute

    async def spied(statement, *args, **kwargs):
        sql = str(statement)
        if NEAR_SQL in sql:
            seen.append((sql, (await execute(text("SHOW plan_cache_mode"))).scalar_one()))
        return await execute(statement, *args, **kwargs)

    s.execute = spied


async def test_the_default_is_exact():
    assert Settings.model_fields["prism_story_near"].default == "exact"


async def test_exact_sorts_every_member_and_matches_a_brute_force_ranking(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    monkeypatch.setattr(get_settings(), "prism_story_near", "exact")
    g = _direction()
    async with session_scope() as s:
        sid, probe, gists = await _seeded(s, g, uuid.uuid4().hex[:6])
        seen: list = []
        _spy(s, seen)
        got = await stories._near_members(s, sid, probe)
        assert got == _brute_force(g, gists)
        (sql, mode), = seen
        assert "<=> CAST(:vec AS vector)) + 0" in sql, "the index-defeating form keeps the sort exact on every run"
        assert mode != "force_custom_plan"
        await s.rollback()


async def test_ann_forces_a_custom_plan_and_a_small_story_reads_as_exact(monkeypatch):
    if not await _db_reachable():
        pytest.skip("no database")
    g = _direction()
    async with session_scope() as s:
        sid, probe, gists = await _seeded(s, g, uuid.uuid4().hex[:6])
        monkeypatch.setattr(get_settings(), "prism_story_near", "exact")
        exact = await stories._near_members(s, sid, probe)
        monkeypatch.setattr(get_settings(), "prism_story_near", "ann")
        seen: list = []
        _spy(s, seen)
        assert await stories._near_members(s, sid, probe) == exact == _brute_force(g, gists)
        (sql, mode), = seen
        assert mode == "force_custom_plan"
        assert ") + 0" not in sql, "ann leaves the index usable"
        await s.rollback()
