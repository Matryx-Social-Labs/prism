"""T-019 phase 2: the four label sets drawn from production verdicts (tools/gold_bands)."""

from datetime import UTC, datetime

from tools.gold_bands import SETS, payload, quotas

ROW = {
    "set": "attach_band", "lo": 0.55, "hi": 0.60, "noul": 0.57, "article_id": "a1", "event_id": "e1",
    "record_headline": "Court rules on dam", "record_summary": "s", "record_first": datetime(2026, 11, 2, 9, 5, tzinfo=UTC),
    "outlet": "thehindu", "published_at": None, "language": "en", "raw_title": "Dam ruling",
    "headline": "Court rules on dam height", "article_summary": "t",
}


def test_quotas_split_a_set_across_its_bands_and_sum_to_its_size():
    assert quotas(100, 4) == [25, 25, 25, 25]
    assert quotas(200, 6) == [34, 34, 33, 33, 33, 33]
    assert all(sum(quotas(n, len(bands))) == n for _, bands, n in SETS.values())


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
