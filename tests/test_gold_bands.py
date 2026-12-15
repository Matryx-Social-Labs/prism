"""T-019 phase 2: the four label sets drawn from production verdicts (tools/gold_bands)."""

from datetime import UTC, datetime

from tools.gold_bands import SETS, _bands, count_sql, payload, pick_sql, quotas, take

ROW = {
    "set": "attach_band", "lo": 0.55, "hi": 0.60, "noul": 0.57, "article_id": "a1", "event_id": "e1",
    "record_headline": "Court rules on dam", "record_summary": "s", "record_first": datetime(2026, 11, 2, 9, 5, tzinfo=UTC),
    "outlet": "thehindu", "published_at": None, "language": "en", "raw_title": "Dam ruling",
    "headline": "Court rules on dam height", "article_summary": "t",
    "band_n": 412, "model": "jev", "created_at": datetime(2026, 11, 3, tzinfo=UTC), "until": "u", "seed": "s",
}


def test_quotas_split_a_set_across_its_bands_and_sum_to_its_size():
    assert quotas(100, 4) == [25, 25, 25, 25]
    assert quotas(200, 6) == [34, 34, 33, 33, 33, 33]
    assert all(sum(quotas(n, len(bands))) == n for *_, bands, n in SETS.values())


def test_payload_is_the_attach_task_with_the_machine_answer_hidden():
    p = payload(ROW)
    assert p["kind"] == "attach_identity"
    assert p["record"] == {"headline": "Court rules on dam", "summary": "s", "first_reported": "2026-11-02 09:05"}
    assert p["article"]["title"] == "Dam ruling" and p["article"]["published"] == ""
    # The labeller is served every key except those starting "_" (api/routes/label.py): the score,
    # the set and the ids that join the label back to its verdict must all be hidden there.
    shown = {k for k in p if not k.startswith("_")}
    assert shown == {"kind", "record", "article"}
    assert "0.57" not in str({k: p[k] for k in shown})
    assert (p["_set"], p["_noul"], p["_article_id"], p["_event_id"], p["_band"]) == ("attach_band", 0.57, "a1", "e1", "0.55-0.60")
    # What a later reweighting and a per-judge split need, and no later draw can rebuild.
    assert (p["_band_n"], p["_judge"], p["_judged_at"]) == (412, "jev", "2026-11-03T00:00:00+00:00")


def test_bands_are_half_open_and_share_their_edges():
    bands = _bands(0.55, 0.85, 0.05)
    assert len(bands) == 6 and bands[0][0] == 0.55 and bands[-1][1] == 0.85
    assert all(a[1] == b[0] for a, b in zip(bands, bands[1:], strict=False))


def test_an_article_is_taken_once_a_set_and_the_overdraw_fills_its_place():
    rows = [{"article_id": a} for a in ["a1", "a1", "a2", "a3", "a4"]]
    seen: set = set()
    assert [r["article_id"] for r in take(rows, 3, seen)] == ["a1", "a2", "a3"]
    # The next band of the same set does not take them again.
    assert [r["article_id"] for r in take(rows, 3, seen)] == ["a4"]


def test_every_set_counts_the_pool_it_picks_from():
    for pool, pair, show, _, _ in SETS.values():
        count, pick = count_sql(pool), pick_sql(pool, pair, show)
        assert pool in count and pool in pick, "the population must be counted under the pick's own filters"
        assert "$2" in pool, "no upper time bound: a count and a pick a second apart would differ"
        assert pick.count("md5(") == 2 and "LIMIT $6" in pick
