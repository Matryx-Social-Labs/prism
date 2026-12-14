"""T-010 phase 2: the optimistic attach path (PRISM_MATCH=optimistic).

The judge runs outside the match lock; under it, SQL only: any membership
written after s0 that this attempt did not judge (gist floor, same URL, same
CVE) is a rival, judged after the lock is released, once. Still racing after
the retry, the article attaches to the verified, unmerged target in hand, or
founds a record when there is none (advisor ruling 2026-12-10).

Jev is faked (verify.decide). The races are made deterministic by wrapping
consumer._take_match_lock: every worker finishes T1 before either takes the
lock, then one goes at a time. Nothing here depends on timing.
"""

import asyncio
import json
import time
import uuid
from contextlib import asynccontextmanager

import asyncpg
import pytest
import structlog
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from structlog.testing import capture_logs

import correlation.consumer as consumer
import correlation.merge as merge
import correlation.verify as verify
from common.config import get_settings
from common.db import session_scope, wait_for_xact_lock
from common.decisions import Decisions, NoulAnswer
from tests.test_verified_tier import FLOOR, _at, _db_reachable, _direction, _vec

RACE_TIMEOUT_S = 30  # a hang (a barrier that never fills) fails instead of blocking the suite
MATCH_LOCK = "correlation.match_or_create"
YES = (0.95, 0.0)  # (same happening, later development)


# ── seeding ──────────────────────────────────────────────────────────────────


def _tag() -> str:
    return uuid.uuid4().hex[:8]


async def _article(
    s,
    headline: str,
    gist: list[float] | None = None,
    url: str | None = None,
    entities: list[dict] | None = None,
) -> tuple[uuid.UUID, uuid.UUID]:
    """An enriched article, not yet attached: (article_id, enrichment_id)."""
    sid, rid, aid, enr = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await s.execute(
        text("INSERT INTO sources (id,slug,name,source_type) VALUES (:i,:s,:s,'rss')"),
        {"i": str(sid), "s": f"fixture-{_tag()}"},
    )
    await s.execute(
        text(
            "INSERT INTO raw_items (id,source_id,external_id,title,url,url_canonical,raw,relevance) "
            "VALUES (:i,:s,:e,:t,:u,:u,'{}'::jsonb,'relevant')"
        ),
        {"i": str(rid), "s": str(sid), "e": f"ext-{_tag()}", "t": headline, "u": url},
    )
    await s.execute(
        text(
            "INSERT INTO articles (id,raw_item_id,clean_text,retrieval_tier,word_count,gist_embedding) "
            "VALUES (:i,:r,'body','direct',1,CAST(:g AS vector))"
        ),
        {"i": str(aid), "r": str(rid), "g": _vec(gist) if gist is not None else None},
    )
    shared = {"headline": headline, "entities": entities or []}
    await s.execute(
        text(
            "INSERT INTO enrichments (id, article_id, summary, event_type, shared_fields, lens_fields) "
            "VALUES (:i, :a, 's', 'report', CAST(:f AS jsonb), '{}'::jsonb)"
        ),
        {"i": str(enr), "a": str(aid), "f": json.dumps(shared)},
    )
    return aid, enr


async def _member(s, event_id: uuid.UUID, aid: uuid.UUID, match_type: str) -> None:
    await s.execute(
        text(
            "INSERT INTO event_memberships (id,event_id,article_id,match_type,is_survivor) "
            "VALUES (:i,:e,:a,:m,:f)"
        ),
        {
            "i": str(uuid.uuid4()),
            "e": str(event_id),
            "a": str(aid),
            "m": match_type,
            "f": match_type == "new_event",
        },
    )


async def _record(s, title: str, gist: list[float] | None) -> uuid.UUID:
    """A record and its founding member."""
    eid = uuid.uuid4()
    await s.execute(
        text(
            "INSERT INTO events (id, title, summary, sector) VALUES (:i, :t, 'founder summary', 'civic')"
        ),
        {"i": str(eid), "t": title},
    )
    aid, _ = await _article(s, title, gist)
    await _member(s, eid, aid, "new_event")
    return eid


async def _under_the_lock(write) -> uuid.UUID:
    """A rival worker's commit: its own transaction, under the real match lock,
    so its membership takes a seq the way the consumer's does."""
    async with session_scope() as s:
        await wait_for_xact_lock(s, MATCH_LOCK)
        return await write(s)


async def _rival_founds(title: str, gist: list[float]) -> uuid.UUID:
    return await _under_the_lock(lambda s: _record(s, title, gist))


async def _rival_joins(
    event_id: uuid.UUID, gist: list[float] | None, url: str | None = None
) -> uuid.UUID:
    async def write(s):
        aid, _ = await _article(s, f"rival {_tag()}", gist, url)
        await _member(s, event_id, aid, "verified")
        return event_id

    return await _under_the_lock(write)


def _payload(aid: uuid.UUID, enr: uuid.UUID) -> dict:
    return {"raw_item_id": "", "article_id": str(aid), "enrichment_id": str(enr)}


async def _seeded(**kw) -> tuple[uuid.UUID, dict]:
    async with session_scope() as s:
        aid, enr = await _article(s, kw.pop("headline", f"Incoming {_tag()}"), **kw)
    return aid, _payload(aid, enr)


async def _records_of(*aids: uuid.UUID) -> list[tuple[uuid.UUID, str]]:
    async with session_scope() as s:
        rows = (
            await s.execute(
                text(
                    "SELECT event_id, match_type FROM event_memberships "
                    "WHERE article_id = ANY(CAST(:a AS uuid[])) ORDER BY match_type"
                ),
                {"a": [str(a) for a in aids]},
            )
        ).all()
    return [(r.event_id, r.match_type) for r in rows]


# ── fixtures ─────────────────────────────────────────────────────────────────


async def _noop(*_a, **_k):
    return None


@pytest.fixture
def quiet(monkeypatch):
    """The work after the attach (projection, Redis, variant folding) is not under test."""
    monkeypatch.setattr(consumer, "_rebuild_projection", _noop)
    monkeypatch.setattr(consumer, "mark_event_dirty", _noop)
    monkeypatch.setattr(consumer, "reconcile_on_attach", _noop)
    monkeypatch.setattr(merge, "mark_event_dirty", _noop)


@pytest.fixture
def jev(monkeypatch):
    """Answers per record title; records the titles asked in each call. `probes`
    run inside every call (T-f looks at the match lock from there)."""
    asked: list[list[str]] = []
    answers: dict[str, tuple[float, float]] = {}
    probes: list = []

    async def fake_decide(state, questions, **_):
        for probe in probes:
            await probe()
        titles = {}
        for key in questions:
            k = key.split("_")[1]
            titles[k] = state[f"EVENT_{k}"].split("Headline: ")[1].split("\n")[0]
        asked.append(list(dict.fromkeys(titles.values())))
        out = {}
        for key in questions:
            kind, k = key.split("_")
            same, story = answers.get(titles[k], (0.0, 0.0))
            out[key] = NoulAnswer(noul=same if kind == "same" else story)
        return Decisions(answers=out, model="typesafe/jev-test")

    monkeypatch.setattr(verify, "decide", fake_decide)
    return asked, answers, probes


@pytest.fixture
def optimistic(monkeypatch, quiet, jev):
    """PRISM_MATCH=optimistic under PRISM_EVENT_VERIFY=confirm. The legacy
    `_attach` is booby-trapped so a silent fallback cannot pass a race test."""
    monkeypatch.setattr(get_settings(), "prism_match", "optimistic")
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")

    async def legacy(*_a, **_k):
        raise AssertionError("the legacy _attach ran: the optimistic path fell back")

    monkeypatch.setattr(consumer, "_attach", legacy)
    return jev


class _Race:
    """Wraps consumer._take_match_lock. A worker's FIRST call waits at a barrier
    until every worker has finished T1 (so all read the same s0); the first to
    pass goes on, the rest wait for `first_done`, which the driver sets when a
    worker's handler has returned. `before` runs before the real lock on each
    call (a merge, a rival's commit)."""

    def __init__(self, parties: int = 1, before=None):
        self.real = consumer._take_match_lock
        self.barrier = asyncio.Barrier(parties)
        self.first_done = asyncio.Event()
        self.seen: set = set()
        self.passed: list = []  # the order workers came through the barrier
        self.calls = 0
        self.before = before

    async def __call__(self, session) -> None:
        self.calls += 1
        task = asyncio.current_task()
        if task not in self.seen:
            self.seen.add(task)
            await asyncio.wait_for(self.barrier.wait(), RACE_TIMEOUT_S)
            self.passed.append(task)
            if len(self.passed) > 1:
                await asyncio.wait_for(self.first_done.wait(), RACE_TIMEOUT_S)
        if self.before is not None:
            await self.before(self.calls)
        await self.real(session)


async def _race(race: _Race, *payloads: dict) -> list:
    """Run the handlers together; let the second go once the first returns.
    Returns each handler's outcome (None or the exception it raised)."""
    tasks = [asyncio.create_task(consumer.handle_enriched_item(p)) for p in payloads]
    try:
        done, pending = await asyncio.wait(
            tasks, timeout=RACE_TIMEOUT_S, return_when=asyncio.FIRST_COMPLETED
        )
        assert done, "no worker finished: the race never got past the match lock"
        race.first_done.set()
        if pending:
            await asyncio.wait(pending, timeout=RACE_TIMEOUT_S)
        assert all(t.done() for t in tasks), "a worker hung after the first one finished"
    finally:
        for t in tasks:
            t.cancel()
    return [t.exception() for t in tasks]


async def _alone(monkeypatch, payload: dict, before=None) -> _Race:
    race = _Race(1, before)
    monkeypatch.setattr(consumer, "_take_match_lock", race)
    await asyncio.wait_for(consumer.handle_enriched_item(payload), RACE_TIMEOUT_S)
    return race


async def _need_db() -> None:
    if not await _db_reachable():
        pytest.skip("no database")


# ── T-a .. T-h ───────────────────────────────────────────────────────────────


async def test_two_workers_founding_one_happening_make_one_record(monkeypatch, optimistic):
    """T-a. Neither finds a record in T1; the first founds one; the second,
    under the lock, sees the first's membership as a rival (seq > s0, gist
    inside the floor), judges it once and joins it."""
    await _need_db()
    asked, answers, _ = optimistic
    g = _direction()
    # Unrelated wording: the title tier must not be what joins them. A full uuid
    # keeps the trigram tier off an earlier run's records in the shared test DB.
    a_title = f"Bridge collapses at Hubli {uuid.uuid4().hex}"
    b_title = f"River crossing gives way {uuid.uuid4().hex}"
    answers[a_title] = answers[b_title] = YES
    a, pa = await _seeded(headline=a_title, gist=g)
    b, pb = await _seeded(headline=b_title, gist=_at(g, FLOOR / 2))
    race = _Race(2)
    monkeypatch.setattr(consumer, "_take_match_lock", race)

    outcomes = await _race(race, pa, pb)

    assert outcomes == [None, None]
    rows = await _records_of(a, b)
    assert len({e for e, _ in rows}) == 1, f"one happening, one record: {rows}"
    assert sorted(t for _, t in rows) == ["new_event", "verified"]
    async with session_scope() as s:
        on_merged = (
            await s.execute(
                text(
                    "SELECT count(*) FROM event_memberships m JOIN events e ON e.id = m.event_id "
                    "WHERE m.article_id = ANY(CAST(:a AS uuid[])) AND e.merged_into IS NOT NULL"
                ),
                {"a": [str(a), str(b)]},
            )
        ).scalar_one()
    assert on_merged == 0, "never an attach to a merged record"
    assert len(asked) == 1 and len(asked[0]) == 1, (
        "the retry asked Jev about the first worker's record only"
    )
    assert asked[0][0] in (a_title, b_title)


async def test_a_target_merged_meanwhile_lands_the_article_in_the_survivor(monkeypatch, optimistic):
    """T-b. T1 picks T; before the lock, T is folded into S. The article lands
    in S, and nothing points at T."""
    await _need_db()
    _, answers, _ = optimistic
    g, tag = _direction(), _tag()
    t_title, s_title = f"Dam gates opened {tag}", f"Dam release floods villages {tag}"
    answers[t_title] = answers[s_title] = YES
    async with session_scope() as s:
        target = await _record(s, t_title, _at(g, FLOOR / 2))
        survivor = await _record(s, s_title, _direction())
    x, px = await _seeded(gist=g)

    async def fold(call: int) -> None:
        if call == 1:
            assert await merge.apply(
                merge.Merge(absorbed=target, survivor=survivor, noul=0.95, via=None, whole=True)
            )

    await _alone(monkeypatch, px, fold)

    assert [e for e, _ in await _records_of(x)] == [survivor]
    async with session_scope() as s:
        n = (
            await s.execute(
                text("SELECT count(*) FROM event_memberships WHERE event_id = :t"),
                {"t": str(target)},
            )
        ).scalar_one()
    assert n == 0, "no membership points at the merged record"


async def test_a_rival_joining_an_old_record_with_our_url_after_s0_is_judged_and_joined(
    monkeypatch, optimistic
):
    """T-c. The record is older than s0; a rival article carrying our canonical
    URL joins it after s0. A seq on records would miss it; on memberships it
    is a rival, and we join that record."""
    await _need_db()
    _, answers, _ = optimistic
    tag = _tag()
    url = f"https://example.test/{tag}"
    old_title = f"Old record on the port strike {tag}"
    answers[old_title] = YES
    async with session_scope() as s:
        old = await _record(s, old_title, _direction())
    x, px = await _seeded(gist=_direction(), url=url)

    async def rival(call: int) -> None:
        if call == 1:
            await _rival_joins(old, gist=None, url=url)

    await _alone(monkeypatch, px, rival)

    assert [e for e, _ in await _records_of(x)] == [old]


async def test_the_same_article_delivered_twice_at_once_gets_one_membership(
    monkeypatch, optimistic
):
    """T-d. Two deliveries race through T1; the second, under the lock, finds
    the article attached and returns that record: no IntegrityError."""
    await _need_db()
    g = _direction()
    x, px = await _seeded(gist=g)
    race = _Race(2)
    monkeypatch.setattr(consumer, "_take_match_lock", race)

    outcomes = await _race(race, px, dict(px))

    assert outcomes == [None, None], f"no delivery may fail: {outcomes}"
    async with session_scope() as s:
        n = (
            await s.execute(
                text("SELECT count(*) FROM event_memberships WHERE article_id = :x"), {"x": str(x)}
            )
        ).scalar_one()
    assert n == 1, "one membership, not one per delivery"


async def test_still_racing_after_the_retry_attaches_to_the_verified_target_in_hand(
    monkeypatch, optimistic
):
    """T-e1 (ruling 2026-12-10). T1 verified T; a fresh rival appears before
    each of the two lock takes, and Jev refuses the first. After the one retry
    the article attaches to T (verified, unmerged), never a second record and
    never two memberships. The second rival is never judged."""
    await _need_db()
    asked, answers, _ = optimistic
    g, tag = _direction(), _tag()
    t_title = f"Cyclone makes landfall {tag}"
    answers[t_title] = YES
    async with session_scope() as s:
        target = await _record(s, t_title, _at(g, FLOOR / 2))
    x, px = await _seeded(gist=g)
    rivals: list[str] = []

    async def rival(call: int) -> None:
        if call <= 2:
            rivals.append(f"Rival {call} {tag}")
            await _rival_founds(rivals[-1], _at(g, FLOOR / 3))

    await _alone(monkeypatch, px, rival)

    assert await _records_of(x) == [(target, "verified")]
    assert asked == [[t_title], [rivals[0]]], (
        "T1 judged T, the retry judged rival 1 only, rival 2 never"
    )


async def test_still_racing_with_no_target_in_hand_founds_a_record(monkeypatch, optimistic):
    """T-e2. Nothing matched in T1; rivals on both attempts, the first refused.
    With no target in hand the article founds its own record."""
    await _need_db()
    _, _, _ = optimistic
    g, tag = _direction(), _tag()
    x, px = await _seeded(gist=g)
    founded: list[uuid.UUID] = []

    async def rival(call: int) -> None:
        if call <= 2:
            founded.append(await _rival_founds(f"Rival {call} {tag}", _at(g, FLOOR / 3)))

    await _alone(monkeypatch, px, rival)

    rows = await _records_of(x)
    assert len(rows) == 1 and rows[0][1] == "new_event"
    assert rows[0][0] not in founded


async def test_a_target_merged_before_the_last_attempt_lands_in_its_survivor(monkeypatch, optimistic):
    """Review 2026-12-10 (3). T1 verified T; a refused rival forces the retry;
    before the last lock take T is folded into S. The article lands in S (the
    merge's word), never a new record."""
    await _need_db()
    _, answers, _ = optimistic
    g, tag = _direction(), _tag()
    t_title = f"Flyover cracks reported {tag}"
    answers[t_title] = YES
    async with session_scope() as s:
        target = await _record(s, t_title, _at(g, FLOOR / 2))
        survivor = await _record(s, f"Flyover closed for repairs {tag}", _direction())
    x, px = await _seeded(gist=g)

    async def before(call: int) -> None:
        if call == 1:
            await _rival_founds(f"Rival {tag}", _at(g, FLOOR / 3))
        if call == 2:
            assert await merge.apply(
                merge.Merge(absorbed=target, survivor=survivor, noul=0.95, via=None, whole=True)
            )

    await _alone(monkeypatch, px, before)

    assert await _records_of(x) == [(survivor, "verified")]


async def test_a_target_merged_meanwhile_stays_in_hand_when_the_rival_judge_fails(monkeypatch, optimistic):
    """Final review 2026-12-10 (1). T1 verified T; before the first lock T is
    folded into S and a rival appears; the retry's judge call fails. The
    survivor stays the target in hand: the article lands in S, no new record."""
    await _need_db()
    _, answers, probes = optimistic
    g, tag = _direction(), _tag()
    t_title = f"Tanker runs aground off the coast {tag}"
    answers[t_title] = YES
    async with session_scope() as s:
        target = await _record(s, t_title, _at(g, FLOOR / 2))
        survivor = await _record(s, f"Oil spill spreads along the coast {tag}", _direction())
    x, px = await _seeded(gist=g)
    calls = {"n": 0}

    async def the_retry_times_out() -> None:
        calls["n"] += 1
        if calls["n"] == 2:
            raise TimeoutError

    probes.append(the_retry_times_out)

    async def before(call: int) -> None:
        if call == 1:
            assert await merge.apply(
                merge.Merge(absorbed=target, survivor=survivor, noul=0.95, via=None, whole=True)
            )
            await _rival_founds(f"Rival {tag}", _at(g, FLOOR / 3))

    await _alone(monkeypatch, px, before)

    assert [e for e, _ in await _records_of(x)] == [survivor]


async def test_an_exact_key_target_is_kept_and_its_rivals_are_never_judged(monkeypatch, optimistic):
    """Review 2026-12-10 (4). T1 matched on the canonical URL, which legacy
    attaches on without asking Jev. A rival Jev would call certain neither
    replaces it nor costs a call."""
    await _need_db()
    asked, answers, _ = optimistic
    g, tag = _direction(), _tag()
    url = f"https://example.test/exact/{tag}"
    async with session_scope() as s:
        old = await _record(s, f"Exact key record {tag}", _direction())
        aid, _ = await _article(s, f"Earlier copy {tag}", None, url)
        await _member(s, old, aid, "verified")
    x, px = await _seeded(gist=g, url=url)
    rival_title = f"Rival Jev is sure of {tag}"
    answers[rival_title] = (1.0, 0.0)

    async def rival(call: int) -> None:
        if call == 1:
            await _rival_founds(rival_title, _at(g, FLOOR / 3))

    await _alone(monkeypatch, px, rival)

    assert await _records_of(x) == [(old, "url_exact")]
    assert asked == [], "no rival of an exact-key target is judged"


async def test_rivals_the_judge_failed_on_stay_rivals_and_the_last_attempt_says_so(
    monkeypatch, optimistic
):
    """Review 2026-12-10 (6a, 6b). The retry's judge call times out: its rivals
    were not judged, so they are rivals again under the last lock; the article
    attaches to the target in hand and one warning names what was left."""
    await _need_db()
    _, answers, probes = optimistic
    monkeypatch.setattr(consumer, "logger", structlog.get_logger())
    g, tag = _direction(), _tag()
    t_title = f"Power grid fails across the city {tag}"
    answers[t_title] = YES
    async with session_scope() as s:
        target = await _record(s, t_title, _at(g, FLOOR / 2))
    x, px = await _seeded(gist=g)
    calls = {"n": 0}

    async def second_call_times_out() -> None:
        calls["n"] += 1
        if calls["n"] == 2:
            raise TimeoutError

    probes.append(second_call_times_out)

    async def rival(call: int) -> None:
        if call == 1:
            await _rival_founds(f"Rival {tag}", _at(g, FLOOR / 3))

    with capture_logs() as logs:
        await _alone(monkeypatch, px, rival)

    assert await _records_of(x) == [(target, "verified")]
    failed = [e for e in logs if e["event"] == "optimistic_rival_judge_failed"]
    assert len(failed) == 1 and failed[0]["unjudged"] == 1, logs
    left = [e for e in logs if e["event"] == "optimistic_attach_with_unjudged_rivals"]
    assert len(left) == 1, logs
    assert left[0]["rivals"] == 1 and left[0]["target"] == str(target) and left[0]["founded"] is False


async def test_the_match_lock_is_free_while_jev_judges(monkeypatch, optimistic):
    """T-f. In T1 and in the retry's judge, another session can take the match
    lock: no model call ever runs under it."""
    await _need_db()
    _, answers, probes = optimistic
    g, tag = _direction(), _tag()
    t_title = f"Metro fare hike rolled back {tag}"
    answers[t_title] = YES
    async with session_scope() as s:
        await _record(s, t_title, _at(g, FLOOR / 2))
    x, px = await _seeded(gist=g)
    free: list[bool] = []

    async def lock_is_free() -> None:
        async with session_scope() as s:
            free.append(
                (
                    await s.execute(
                        text("SELECT pg_try_advisory_xact_lock(hashtext(:k))"), {"k": MATCH_LOCK}
                    )
                ).scalar_one()
            )

    probes.append(lock_is_free)

    async def rival(call: int) -> None:
        if call == 1:
            await _rival_founds(f"Rival {tag}", _at(g, FLOOR / 3))

    await _alone(monkeypatch, px, rival)

    assert len(free) == 2, "T1's judge and the retry's judge"
    assert all(free), "Jev was asked while the match lock was held"


async def _blocked_by(pid: int) -> bool:
    """Whether some backend is queued behind backend `pid`'s locks. Polled,
    bounded: the outcome is the lock state, not a timing."""
    for _ in range(200):
        async with session_scope() as s:
            waiting = (
                await s.execute(
                    text("SELECT count(*) FROM pg_stat_activity WHERE CAST(:p AS int) = ANY(pg_blocking_pids(pid))"),
                    {"p": pid},
                )
            ).scalar_one()
        if waiting:
            return True
        await asyncio.sleep(0.05)
    return False


async def _source_count(eid: uuid.UUID):
    async with session_scope() as s:
        return (
            await s.execute(
                text("SELECT projection->>'source_count' FROM events WHERE id = :e"), {"e": str(eid)}
            )
        ).scalar_one()


async def test_a_projection_rebuild_waits_for_the_record_and_reads_what_was_committed_meanwhile():
    """T-g. Another transaction holds the record's row and adds a member; the
    rebuild queues on the row BEFORE it reads the members, so once the holder
    commits it counts the new member. A rebuild that read first would wait only
    at its write, then write the stale count over the holder's."""
    await _need_db()
    async with session_scope() as s:
        eid = await _record(s, f"Projection lock {_tag()}", _direction())

    async with session_scope() as holder:
        await holder.execute(
            text("SELECT 1 FROM events WHERE id = :e FOR NO KEY UPDATE"), {"e": str(eid)}
        )
        aid, _ = await _article(holder, f"Second outlet {_tag()}")
        await _member(holder, eid, aid, "verified")
        pid = (await holder.execute(text("SELECT pg_backend_pid()"))).scalar_one()
        task = asyncio.create_task(consumer._rebuild_projection(eid))
        try:
            assert await _blocked_by(pid), "the rebuild never queued on the record's row"
            assert not task.done()
        except BaseException:
            task.cancel()
            raise
    await asyncio.wait_for(task, RACE_TIMEOUT_S)

    assert await _source_count(eid) == "2", "the rebuild counted the member committed while it waited"


async def test_a_rebuild_and_a_merge_into_the_same_record_both_complete(monkeypatch):
    """Finding 1 (review 2026-12-10). The rebuild holds the survivor's lock when
    merge.apply starts; the merge queues behind it, then the rebuild finishes
    and the merge folds. With a projection lock other than the row the merge
    holds FOR UPDATE, the two deadlocked and Postgres killed one."""
    await _need_db()
    monkeypatch.setattr(merge, "mark_event_dirty", _noop)
    async with session_scope() as s:
        survivor = await _record(s, f"Survivor {_tag()}", _direction())
        absorbed = await _record(s, f"Absorbed {_tag()}", _direction())
    real, locked, go, pid = consumer._lock_record, asyncio.Event(), asyncio.Event(), {}

    async def pausing(session, event_id):
        await real(session, event_id)
        if not locked.is_set():  # the standalone rebuild only; the merge's own rebuild goes on
            pid["rebuild"] = (await session.execute(text("SELECT pg_backend_pid()"))).scalar_one()
            locked.set()
            await go.wait()

    monkeypatch.setattr(consumer, "_lock_record", pausing)
    rebuild = asyncio.create_task(consumer._rebuild_projection(survivor))
    await asyncio.wait_for(locked.wait(), RACE_TIMEOUT_S)
    fold = asyncio.create_task(
        merge.apply(merge.Merge(absorbed=absorbed, survivor=survivor, noul=0.95, via=None, whole=True))
    )
    try:
        assert await _blocked_by(pid["rebuild"]), "the merge never queued behind the rebuild"
    finally:
        go.set()
    outcomes = await asyncio.wait_for(asyncio.gather(rebuild, fold, return_exceptions=True), RACE_TIMEOUT_S)

    assert outcomes == [None, True], outcomes
    assert await _source_count(survivor) == "2"


def _deadlock() -> DBAPIError:
    orig = asyncpg.exceptions.DeadlockDetectedError("deadlock detected")
    err = DBAPIError("INSERT INTO entities ...", None, orig)
    err.__cause__ = orig
    return err


async def test_entities_that_keep_deadlocking_raise_and_redelivery_heals_them(
    monkeypatch, optimistic
):
    """T-h. T3 (entities, no match lock) retries a deadlock, then RAISES so the
    stream redelivers; the attach (T2) is already committed. The redelivery
    finds the article attached, re-runs the upsert, and the entities appear."""
    await _need_db()
    name = f"Zorvath Keline {_tag()}"
    x, px = await _seeded(
        gist=_direction(), entities=[{"name": name, "type": "person", "role": "actor"}]
    )
    real = consumer._upsert_entities
    failing = {"on": True, "calls": 0}

    async def upsert(*a, **k):
        if failing["on"]:
            failing["calls"] += 1
            raise _deadlock()
        return await real(*a, **k)

    monkeypatch.setattr(consumer, "_upsert_entities", upsert)

    with pytest.raises(Exception):  # noqa: B017 — whatever the wrapper raises, the handler must not swallow it
        await asyncio.wait_for(consumer.handle_enriched_item(px), RACE_TIMEOUT_S)
    assert failing["calls"] >= 3, "a deadlock is retried before it is raised"
    rows = await _records_of(x)
    assert len(rows) == 1, "the attach committed before the entities"

    failing["on"] = False
    await asyncio.wait_for(consumer.handle_enriched_item(px), RACE_TIMEOUT_S)

    async with session_scope() as s:
        found = (
            await s.execute(
                text(
                    "SELECT count(*) FROM article_entities ae JOIN entities e ON e.id = ae.entity_id "
                    "JOIN event_entities ee ON ee.entity_id = e.id AND ee.event_id = :ev "
                    "WHERE ae.article_id = :a AND e.name = :n"
                ),
                {"a": str(x), "ev": str(rows[0][0]), "n": name},
            )
        ).scalar_one()
    assert found == 1, "the redelivery wrote the article's and the record's entity links"
    assert await _records_of(x) == rows, "the redelivery did not attach again"


async def _cve_record(s, cve: str) -> uuid.UUID:
    """A record whose founding article's enrichment names `cve`."""
    eid = await _record(s, f"CVE record {_tag()}", None)
    await s.execute(
        text(
            "UPDATE enrichments SET lens_fields = jsonb_build_object('cyber', "
            "jsonb_build_object('cve_ids', jsonb_build_array(CAST(:c AS text)))) "
            "WHERE article_id IN (SELECT article_id FROM event_memberships WHERE event_id = :e)"
        ),
        {"c": cve, "e": str(eid)},
    )
    return eid


async def test_rivals_by_cve_are_members_after_s0_this_attempt_did_not_judge():
    """The exact-key half of the rival check: a member written after s0 whose
    ARTICLE names our CVE is a rival; one written before s0, or on a record
    this attempt judged, is not."""
    await _need_db()
    cve = f"CVE-2099-{uuid.uuid4().int % 10**8}"
    async with session_scope() as s:
        await _cve_record(s, cve)
    async with session_scope() as s:
        s0 = (await s.execute(text("SELECT coalesce(max(seq), 0) FROM event_memberships"))).scalar_one()
    after = await _under_the_lock(lambda s: _cve_record(s, cve))
    judged = await _under_the_lock(lambda s: _cve_record(s, cve))

    async with session_scope() as s:
        rivals = await consumer._rivals(s, s0, gist=None, url=None, cve_ids=[cve], judged={judged})

    assert rivals == [after]


# ── the rulings and the switch ───────────────────────────────────────────────


async def test_a_stale_stored_verdict_does_not_hide_a_rival(monkeypatch, optimistic):
    """Ruling: `judged` is what THIS attempt's T1 judged. A repair-mode verdict
    for the article against record R, stored earlier, must not keep a rival that
    joins R after s0 out of the rivals."""
    await _need_db()
    _, answers, _ = optimistic
    g, tag = _direction(), _tag()
    r_title = f"Stale verdict record {tag}"
    answers[r_title] = YES
    async with session_scope() as s:
        stale = await _record(s, r_title, _direction())
    x, px = await _seeded(gist=g)
    async with session_scope() as s:
        await s.execute(
            text(
                "INSERT INTO event_match_verdicts (article_id, event_id, noul, model, mode) "
                "VALUES (:a, :e, 0.1, 'm', 'repair')"
            ),
            {"a": str(x), "e": str(stale)},
        )

    async def rival(call: int) -> None:
        if call == 1:
            await _rival_joins(stale, gist=_at(g, FLOOR / 3))

    await _alone(monkeypatch, px, rival)

    assert [e for e, _ in await _records_of(x)] == [stale], (
        "the rival on the stale-verdict record was judged and joined"
    )


async def test_read_committed_is_asserted_before_the_optimistic_path_writes(
    monkeypatch, optimistic
):
    """Ruling: s0 is only a lower bound under READ COMMITTED. Under REPEATABLE
    READ the path refuses rather than attach on a stale snapshot."""
    await _need_db()
    real_scope = consumer.session_scope

    @asynccontextmanager
    async def repeatable_read(*a, **k):
        async with real_scope(*a, **k) as s:
            await s.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"))
            yield s

    x, px = await _seeded(gist=_direction())
    monkeypatch.setattr(consumer, "session_scope", repeatable_read)

    with pytest.raises(Exception) as refused:  # noqa: B017 — an assertion; its exact type is the implementation's
        await asyncio.wait_for(consumer.handle_enriched_item(px), RACE_TIMEOUT_S)
    assert "legacy _attach ran" not in str(refused.value), (
        "the optimistic path must refuse, not fall back"
    )
    assert (
        "isolation" in str(refused.value).lower() or "read committed" in str(refused.value).lower()
    )
    assert await _records_of(x) == []


async def test_by_default_the_legacy_path_runs_and_the_optimistic_one_never_does(
    monkeypatch, quiet
):
    await _need_db()
    fields = type(get_settings()).model_fields
    assert fields["prism_match"].default == "legacy"
    assert fields["prism_correlate_concurrency"].default == 1
    called: list = []

    async def spy(*a, **k):
        called.append(a)
        raise AssertionError("the optimistic path ran under PRISM_MATCH=legacy")

    monkeypatch.setattr(consumer, "_attach_optimistic", spy, raising=False)
    monkeypatch.setattr(get_settings(), "prism_match", "legacy")
    x, px = await _seeded(headline=f"Legacy default {_tag()}")

    await consumer.handle_enriched_item(px)

    assert called == []
    assert len(await _records_of(x)) == 1


async def test_a_legacy_redelivery_does_not_upsert_the_entities_again(monkeypatch, quiet):
    """Review 2026-12-10 (5). Legacy writes the entities with the attach, in one
    transaction; its redelivery resumes at the projection, as before T-010."""
    await _need_db()
    monkeypatch.setattr(get_settings(), "prism_match", "legacy")
    real = consumer._upsert_entities
    calls: list = []

    async def counting(*a, **k):
        calls.append(a)
        return await real(*a, **k)

    monkeypatch.setattr(consumer, "_upsert_entities", counting)
    x, px = await _seeded(headline=f"Legacy redelivery {_tag()}")

    await consumer.handle_enriched_item(px)
    await consumer.handle_enriched_item(px)

    assert len(calls) == 1, "the attach upserted; the redelivery did not"


async def test_optimistic_without_confirm_falls_back_to_legacy_with_a_warning(monkeypatch, quiet):
    """The optimistic path needs Jev's word on every attach (confirm); under any
    other verify mode it runs legacy and says so."""
    await _need_db()
    monkeypatch.setattr(get_settings(), "prism_match", "optimistic")
    monkeypatch.setattr(get_settings(), "prism_event_verify", "live")
    monkeypatch.setattr(
        consumer, "logger", structlog.get_logger()
    )  # a pinned module logger escapes capture_logs
    monkeypatch.setattr(consumer, "_fallback_warned", set())  # once per process: start this one fresh
    real = consumer._attach
    legacy: list = []

    async def counting(*a, **k):
        legacy.append(a)
        return await real(*a, **k)

    monkeypatch.setattr(consumer, "_attach", counting)
    x, px = await _seeded(headline=f"Fallback {_tag()}")
    y, py = await _seeded(headline=f"Fallback again {_tag()}")

    with capture_logs() as logs:
        await consumer.handle_enriched_item(px)
        await consumer.handle_enriched_item(py)

    assert len(legacy) == 2, "the legacy _attach made both decisions"
    assert len(await _records_of(x, y)) == 2
    warned = [e for e in logs if e["log_level"] == "warning" and "optimistic" in str(e)]
    assert len(warned) == 1, f"one warning per reason per process, not per article: {logs}"


async def test_a_missing_seq_column_is_probed_at_most_once_a_minute(monkeypatch):
    """Review 2026-12-10 (6c). Before the API has migrated, every article would
    ask information_schema; a minute after the last probe it asks again."""
    await _need_db()
    monkeypatch.setattr(get_settings(), "prism_match", "optimistic")
    monkeypatch.setattr(get_settings(), "prism_event_verify", "confirm")
    monkeypatch.setattr(consumer, "_seq_migrated", False)
    monkeypatch.setattr(consumer, "_seq_probed_at", time.monotonic())  # just probed, found missing

    async with session_scope() as s:
        assert not await consumer._optimistic_ready(s), "inside the minute: not asked again"
        monkeypatch.setattr(
            consumer, "_seq_probed_at", time.monotonic() - consumer.SEQ_PROBE_INTERVAL_S
        )
        assert await consumer._optimistic_ready(s), "a minute on: asked, and the column is there"
