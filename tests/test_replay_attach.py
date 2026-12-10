"""tools/replay_attach (T-010 phase 4): the comparison flags a difference, and the oracle
times out the same way wherever a path asks it. No database, no production."""

import uuid

import pytest

import correlation.clustering as clustering
import correlation.consumer as consumer
from correlation.verify import Candidate
from tools import replay_attach as ra

ART, OLD, NEW, FOUNDER = (uuid.uuid4() for _ in range(4))


def test_the_comparison_flags_a_record_and_a_follow_up_difference():
    same = ra.Outcome("new", "a1")
    assert ra.differs(same, ra.Outcome("new", "a1")) is None
    assert ra.differs(same, ra.Outcome("a9", None)) == "record+follow: unexplained (read it)"
    assert ra.differs(same, ra.Outcome("new", "a2")) == "follow: unexplained (read it)"
    assert ra.differs(same, ra.Outcome("new", None, misses=1)) == "follow: oracle miss on one path only (tool artefact)"
    assert ra.differs(same, ra.Outcome("error: TimeoutError", None)).endswith("a path raised")


@pytest.fixture
def oracle(monkeypatch):
    rows = [{"article_id": ART, "event_id": OLD, "founder": None, "noul": 0.9, "story_noul": 0.1,
             "lede_noul": None, "lede_story_noul": None},
            # a record production founded on FOUNDER; the replay founded its own copy under NEW
            {"article_id": ART, "event_id": uuid.uuid4(), "founder": FOUNDER, "noul": 0.2, "story_noul": 0.9,
             "lede_noul": 0.85, "lede_story_noul": 0.1}]
    o = ra.Oracle(rows, {NEW: FOUNDER})
    ra.install(o, monkeypatch.setattr)
    return o


@pytest.mark.parametrize("judge", [lambda: clustering.judge_story, lambda: consumer.judge_story],
                         ids=["legacy and T1 (clustering)", "optimistic rival judge (consumer)"])
async def test_a_stored_verdict_answers_and_a_miss_times_out_on_both_paths(oracle, judge):
    blocks = {OLD: "b", NEW: "b", FOUNDER: "b"}
    verdicts, _, _ = await judge()(article_id=ART, block="a", candidates=[Candidate(OLD, None), Candidate(NEW, None)],
                                   blocks=blocks)
    assert [(v.same, v.follows) for v in verdicts] == [(0.9, 0.1), (0.2, 0.9)], "by record id, then by founder"
    with pytest.raises(TimeoutError):  # one unknown candidate times the whole call out, as live
        await judge()(article_id=ART, block="a", candidates=[Candidate(OLD, None), Candidate(FOUNDER, None)],
                      blocks=blocks)
    assert (oracle.calls, oracle.misses) == (2, 1)


async def test_the_second_reading_is_answered_for_the_record_lede_blocks_named(oracle):
    ra.LEDE_EVENT.set(NEW)
    assert (await clustering.judge_ledes(article_id=ART, report="a", record="b"))[:2] == (0.85, 0.1)
    ra.LEDE_EVENT.set(OLD)  # stored without a second reading
    with pytest.raises(TimeoutError):
        await clustering.judge_ledes(article_id=ART, report="a", record="b")
