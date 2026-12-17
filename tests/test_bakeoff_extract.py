"""tools/bakeoff_extract.py without a database, a network or a model: nothing is spent.

The sample must be balanced per language and spread over outlets and lengths, every model's
calls must count against one folder budget, a refusal must reach the table as a refusal (not as
the fallback model's answer), and the figures the switch/stay call rests on (gold quotes found,
the monthly projection) must be the arithmetic they claim to be.
"""

import argparse
import asyncio
import json
from collections import Counter

import pytest

from common.config import get_settings
from tools import bakeoff_extract as bake


def _cands(spec: dict[str, dict[str, int]]) -> list[dict]:
    """{language: {source: how many}} -> candidate rows, lengths 120, 121, ... per source."""
    out = []
    for lang, sources in spec.items():
        for src, n in sources.items():
            out += [{"id": f"{lang}-{src}-{i}", "language": lang, "source": src, "words": 120 + i} for i in range(n)]
    return out


def test_pick_takes_equal_shares_per_language_and_only_the_languages_asked():
    cands = _cands({"en": {"a": 50, "b": 50}, "hi": {"c": 40}, "fr": {"d": 40}})
    picked = bake.pick(cands, per_language=10, languages=["en", "hi"], seed=1)
    assert Counter(r["language"] for r in picked) == {"en": 10, "hi": 10}


def test_pick_takes_what_there_is_when_a_language_is_short():
    picked = bake.pick(_cands({"en": {"a": 50}, "kn": {"k": 3}}), per_language=10, languages=["en", "kn"], seed=1)
    assert Counter(r["language"] for r in picked) == {"en": 10, "kn": 3}


def test_pick_spreads_a_language_over_its_outlets_rather_than_the_biggest_one():
    # One outlet carries 95% of the language: a random draw would be almost all of it.
    cands = _cands({"en": {"big": 950, "s1": 10, "s2": 10, "s3": 10, "s4": 10}})
    picked = bake.pick(cands, per_language=20, languages=["en"], seed=3)
    by_source = Counter(r["source"] for r in picked)
    assert set(by_source) == {"big", "s1", "s2", "s3", "s4"}
    assert by_source["big"] <= 5  # outlets in turn: 20 over 5 outlets is 4 each


def test_pick_spreads_over_short_middle_and_long_articles():
    cands = _cands({"en": {"a": 300}})  # lengths 120..419
    picked = bake.pick(cands, per_language=9, languages=["en"], seed=5)
    words = sorted(r["words"] for r in picked)
    assert words[0] < 220 and words[-1] >= 320 and any(220 <= w < 320 for w in words)


def test_pick_is_the_same_draw_for_the_same_seed_and_another_for_another():
    cands = _cands({"en": {"a": 100, "b": 100}, "hi": {"c": 100}})
    ids = lambda seed: [r["id"] for r in bake.pick(cands, per_language=15, languages=["en", "hi"], seed=seed)]  # noqa: E731
    assert ids(7) == ids(7)
    assert ids(7) != ids(8)


def test_a_model_named_twice_is_run_twice_under_its_own_label():
    assert bake.labelled(["g/flash", "o/luna", "g/flash"]) == [("g/flash", "g/flash"), ("o/luna", "o/luna"),
                                                               ("g/flash#2", "g/flash")]


def test_a_provider_pin_parses_and_a_spec_without_a_model_is_a_usage_error():
    assert bake.provider_pin("z/glm=fireworks/flex, z-ai") == ("z/glm", ["fireworks/flex", "z-ai"])
    with pytest.raises(argparse.ArgumentTypeError):
        bake.provider_pin("openai/flex")


def test_the_budget_counts_every_models_calls_in_the_folder(tmp_path):
    row = {"ok": True, "attempts": [{"cost": 0.25}], "warmup": False}
    bake.calls_path(tmp_path, "g/flash").write_text(json.dumps(row) + "\n" + json.dumps(row) + "\n")
    bake.calls_path(tmp_path, "o/luna").write_text(json.dumps(row) + "\n")
    own = bake.calls_path(tmp_path, "o/luna")
    assert bake.spent_elsewhere(tmp_path, own, ceiling=0.01) == pytest.approx(0.50)


def test_labels_map_to_distinct_files_and_back():
    paths = [bake.calls_path(bake.DEFAULT_DIR, x) for x in ("g/flash", "g/flash#2", "o/luna")]
    assert len(set(paths)) == 3
    assert [bake.label_of(p) for p in paths] == ["g/flash", "g/flash#2", "o/luna"]


def test_the_fallback_model_is_off_while_the_bakeoff_runs(tmp_path, monkeypatch):
    """A refusal answered by PRISM_MODEL_FALLBACK would be stored ok under the candidate's name."""
    (tmp_path / "articles.jsonl").write_text(json.dumps(
        {"id": "a1", "language": "en", "stratum": "sample", "title": "t", "source": "s", "published_at": None,
         "text": "x"}) + "\n")
    seen = []

    async def fake_execute(runner, articles, arms, concurrency):
        seen.append((runner.model, runner.providers, get_settings().prism_model_fallback, arms))

    monkeypatch.setattr(bake, "execute", fake_execute)
    monkeypatch.setattr(get_settings(), "openrouter_api_key", "k")
    monkeypatch.setattr(get_settings(), "prism_model_fallback", "z-ai/glm-5.3-flash")
    monkeypatch.setattr(get_settings(), "prism_extract_providers", "google-ai-studio/flex")
    inc = get_settings().prism_model_extract
    args = argparse.Namespace(dir=tmp_path, models=[inc, "o/luna", inc], provider=[("o/luna", ["openai/flex"])],
                              budget=1.0, ceiling=0.01, concurrency=2, languages=None)
    assert asyncio.run(bake.run(args)) == 0
    assert seen == [(inc, ["google-ai-studio/flex"], "", ["off"]), ("o/luna", ["openai/flex"], "", ["off"]),
                    (inc, ["google-ai-studio/flex"], "", ["off"])]
    assert get_settings().prism_model_fallback == "z-ai/glm-5.3-flash"  # put back afterwards


def test_run_refuses_a_candidate_without_a_pinned_endpoint(tmp_path, monkeypatch):
    """Unpinned, OpenRouter picks any host: GLM's differ 4x in price, Haiku's Bedrock hosts have no
    structured output — a schema failure would be the host's, not the model's."""
    monkeypatch.setattr(get_settings(), "openrouter_api_key", "k")
    monkeypatch.setattr(bake, "execute", pytest.fail)
    inc = get_settings().prism_model_extract
    args = argparse.Namespace(dir=tmp_path, models=[inc, "a/haiku"], provider=None, budget=1.0, ceiling=0.01,
                              concurrency=1, languages=None)
    assert asyncio.run(bake.run(args)) == 2


def test_run_refuses_unless_the_incumbent_comes_first(tmp_path, monkeypatch):
    """Every agreement figure is read against the incumbent: a candidate first would compare to nothing."""
    monkeypatch.setattr(get_settings(), "openrouter_api_key", "k")
    monkeypatch.setattr(bake, "execute", pytest.fail)
    args = argparse.Namespace(dir=tmp_path, models=["o/luna"], provider=[("o/luna", ["openai/flex"])], budget=1.0,
                              ceiling=0.01, concurrency=1, languages=None)
    assert asyncio.run(bake.run(args)) == 2


def _call(article: str, claims: list[dict], ok: bool = True) -> dict:
    shared = {"headline_summary": "S.", "claims": [{"claim_text": c["quote_text"], **c} for c in claims]}
    return {"article": article, "ok": ok, "output": {"shared": shared} if ok else None}


ARTS = {
    "art-1": {"language": "en", "text": 'M. Vijay Bhaskar said: "A preliminary report has already been submitted to '
                                        'the government and a final one follows." Anita Dipke said nothing.'},
    "art-2": {"language": "en", "text": "x"},
    "art-3": {"language": "en", "text": "x"},
}


GOLD = {
    0: ("art-1", "M. Vijay Bhaskar", "A preliminary report has already been submitted to the government and a final [...]", True, "agree"),
    1: ("art-1", "Anita Dipke", "We were receiving marriage proposals for Abhijeet [...]", True, "agree"),
    2: ("art-2", "senior forest official", "The tiger that left Tadoba as a young sub-adult [...]", True, "agree"),
    3: ("art-3", "Unit 42", "narration, not a quote [...]", False, "agree"),
}


QUOTE = "A preliminary report has already been submitted to the government and a final one follows."


def test_gold_counts_a_kept_quote_with_its_speaker_and_a_failed_call_as_a_miss():
    calls = [
        _call("art-1", [{"speaker": "Vijay Bhaskar", "quote_text": QUOTE}]),
        _call("art-2", [], ok=False),  # a refusal is a miss, not a smaller n
    ]
    assert bake.gold_found(calls, GOLD, ARTS) == (1, 1, 3)


def test_gold_counts_the_words_under_the_wrong_speaker_as_found_but_not_attributed():
    calls = [_call("art-1", [{"speaker": "Anita Dipke", "quote_text": QUOTE}])]
    assert bake.gold_found(calls, GOLD, ARTS) == (1, 0, 2)


def test_gold_does_not_count_a_quote_verify_claims_would_drop():
    """Production never shows a span that is not in the article: proposing it is not finding it."""
    calls = [_call("art-1", [{"speaker": "Vijay Bhaskar", "quote_text": "A preliminary report has already been "
                                                                         "submitted to the government and a final plan"}])]
    assert bake.gold_found(calls, GOLD, ARTS) == (0, 0, 2)


def test_gold_leaves_out_the_items_the_labellers_said_no_to():
    calls = [_call("art-3", [{"speaker": "Unit 42", "quote_text": "narration, not a quote at all"}])]
    assert bake.gold_found(calls, GOLD, ARTS) == (0, 0, 0)


def test_a_speaker_matches_on_most_of_its_name_and_keeps_indic_vowel_signs():
    assert bake.same_speaker("senior forest official", "a senior forest official")
    assert bake.same_speaker("M. Vijay Bhaskar", "Vijay Bhaskar")
    assert not bake.same_speaker("Delhi Government", "Delhi Police")
    assert bake.same_speaker("सिद्धारमैया", "मुख्यमंत्री सिद्धारमैया")
    assert not bake.same_speaker("सिद्धारमैया", "सिद्धू")
    assert not bake.same_speaker("सिद्धारमैया", "रमेश")  # with its vowel signs gone both hold "रम"


def test_monthly_weights_each_language_by_production_share_not_the_sample_share():
    # The sample is equal parts; production is 90% English.
    cost = {"en": 0.001, "hi": 0.003}
    assert bake.monthly(cost, {"en": 900, "hi": 100}, per_day=1000) == pytest.approx(1000 * 30 * (0.9 * 0.001 + 0.1 * 0.003))


def test_monthly_spreads_over_the_measured_languages_only_and_is_none_without_any():
    cost = {"en": 0.001}
    assert bake.monthly(cost, {"en": 500, "ta": 500}, per_day=100) == pytest.approx(100 * 30 * 0.001)
    assert bake.monthly(cost, {"ta": 500}, per_day=100) is None


def test_cosine():
    assert bake.cosine([1.0, 0.0], [1.0, 0.0]) == pytest.approx(1.0)
    assert bake.cosine([1.0, 0.0], [0.0, 2.0]) == pytest.approx(0.0)
    assert bake.cosine([0.0, 0.0], [1.0, 0.0]) == 0.0


def _row(article: str, lang: str, names: list[str], cost: float, *, ok: bool = True, error: str | None = None) -> dict:
    shared = {"headline_summary": "Gates opened at dawn.", "headline": "Dam opens gates",
              "entities": [{"name": n} for n in names], "claims": []}
    return {"article": article, "language": lang, "stratum": "sample", "arm": "off", "ok": ok, "error": error,
            "secs": 1.0, "warmup": False, "output": {"shared": shared} if ok else None,
            "attempts": [{"prompt_tokens": 100, "cached_tokens": 0, "output_tokens": 50, "cost": cost,
                          "provider": "p", "served_model": "m", "finish_reason": "stop"}]}


def test_report_reads_every_model_against_the_incumbent_and_prices_the_mix(tmp_path, monkeypatch, capsys):
    inc = get_settings().prism_model_extract
    monkeypatch.setattr(get_settings(), "prism_embed_model", "not-production")  # gist left out, said so
    arts = [{"id": "a1", "language": "en", "stratum": "sample", "title": "t", "text": "x"},
            {"id": "a2", "language": "hi", "stratum": "sample", "title": "t", "text": "x"}]
    (tmp_path / "articles.jsonl").write_text("".join(json.dumps(a) + "\n" for a in arts))
    (tmp_path / "mix.json").write_text(json.dumps({"languages": {"en": 900, "hi": 100}}))
    files = {
        inc: [_row("a1", "en", ["Kerala", "Idukki"], 0.002), _row("a2", "hi", ["Kerala"], 0.004)],
        f"{inc}#2": [_row("a1", "en", ["Kerala", "Idukki"], 0.002), _row("a2", "hi", ["Kerala"], 0.004)],
        "a/haiku": [_row("a1", "en", ["Kerala"], 0.001),
                   _row("a2", "hi", [], 0.001, ok=False, error="LlmContentBlocked: a/haiku refused")],
    }
    for label, rows in files.items():
        bake.calls_path(tmp_path, label).write_text("".join(json.dumps(r) + "\n" for r in rows))
    assert bake.report(tmp_path) == 0
    out = capsys.readouterr().out
    assert "gist cosine left out" in out
    quality = [ln.strip() for ln in out.splitlines() if "jaccard" in ln]
    haiku = [ln for ln in quality if ln.startswith("all  a/haiku")][0]
    assert "refused 1 of 2" in haiku and "jaccard 0.500 (n=1)" in haiku and "USD/art 0.00100 (n=1)" in haiku  # the refusal is left out of cost
    floor = [ln for ln in quality if ln.startswith(f"all  {inc}#2")][0]
    assert "jaccard 1.000 (n=2)" in floor
    own = [ln for ln in quality if ln.startswith(f"all  {inc} ")][0]
    assert "jaccard -" in own  # the incumbent is not scored against itself
    money = [ln for ln in out.splitlines() if ln.strip().startswith("a/haiku") and "/day" in ln][0]
    # haiku (sorts before the incumbent): 0.001 an article in both languages; incumbent 0.9 * 0.002 + 0.1 * 0.004 = 0.0022 -> 330 vs 150 a month at 5k
    assert "5,000/day 150.00" in money and "vs incumbent -180.00" in money and "left out 1 of 2" in money


def test_report_scores_gist_agreement_with_the_embedder(tmp_path, monkeypatch, capsys):
    import common.embeddings

    inc = get_settings().prism_model_extract
    arts = [{"id": "a1", "language": "en", "stratum": "sample", "title": "t", "text": "x"}]
    (tmp_path / "articles.jsonl").write_text(json.dumps(arts[0]) + "\n")
    (tmp_path / "mix.json").write_text(json.dumps({"languages": {"en": 1}}))
    same, other = _row("a1", "en", ["K"], 0.001), _row("a1", "en", ["K"], 0.001)
    other["output"]["shared"]["headline_summary"] = "Something else entirely."
    for label, row in ((inc, same), (f"{inc}#2", same), ("o/luna", other)):
        bake.calls_path(tmp_path, label).write_text(json.dumps(row) + "\n")
    vec = {"Gates opened at dawn.": [1.0, 0.0], "Something else entirely.": [0.0, 1.0]}
    monkeypatch.setattr(common.embeddings, "embed_texts_sync",
                        lambda texts: [vec[t.split(". ", 1)[1]] for t in texts])
    assert bake.report(tmp_path) == 0
    quality = [ln.strip() for ln in capsys.readouterr().out.splitlines() if "gist cos" in ln]
    assert "gist cos 1.000 (n=1)" in [ln for ln in quality if ln.startswith(f"all  {inc}#2")][0]
    assert "gist cos 0.000 (n=1)" in [ln for ln in quality if ln.startswith("all  o/luna")][0]


def test_report_refuses_when_the_incumbent_never_ran(tmp_path, monkeypatch):
    """Otherwise every agreement figure prints "-" and reads as "nothing to compare"."""
    (tmp_path / "articles.jsonl").write_text(json.dumps({"id": "a1", "language": "en", "stratum": "sample",
                                                         "title": "t", "text": "x"}) + "\n")
    (tmp_path / "mix.json").write_text(json.dumps({"languages": {"en": 1}}))
    bake.calls_path(tmp_path, "o/luna").write_text(json.dumps(_row("a1", "en", [], 0.001)) + "\n")
    with pytest.raises(SystemExit, match="incumbent"):
        bake.report(tmp_path)


def test_an_attempt_keeps_the_providers_own_refusal_signals():
    """Claude and OpenAI refusals do not raise LlmContentBlocked (an empty answer, a schema failure): the
    paid run must store the signals, or the report cannot tell a refusal from a broken reply afterwards."""
    from types import SimpleNamespace

    from tools import bench_extract_facts as bench

    usage = SimpleNamespace(prompt_tokens=10, completion_tokens=0, prompt_tokens_details=SimpleNamespace(cached_tokens=0),
                            model_extra={"cost": 0.0001})
    choice = SimpleNamespace(message=SimpleNamespace(content=None, refusal="I can't help with that."),
                             finish_reason="content_filter", model_extra={"native_finish_reason": "refusal"})
    attempts: list[dict] = []
    bench._ATTEMPTS.set(attempts)
    asyncio.run(bench._capture(SimpleNamespace(choices=[choice], usage=usage, model="m", model_extra={}), "s", "m"))
    assert attempts[0]["native_finish_reason"] == "refusal" and attempts[0]["refusal"] is True


@pytest.mark.parametrize(("error", "attempt", "expected"), [
    ("LlmContentBlocked: m refused", {}, True),
    ("LlmEmptyResponse: empty response (finish_reason=content_filter)", {"finish_reason": "content_filter"}, True),
    ("ValueError: structured_chat failed after 2", {"refusal": True}, True),
    ("LlmEmptyResponse: empty response (finish_reason=error)", {"native_finish_reason": "SAFETY"}, True),
    ("ValueError: structured_chat failed after 2", {"finish_reason": "length"}, False),
    (None, {"finish_reason": "stop"}, False),
])
def test_a_refusal_is_read_from_the_error_or_any_attempts_signals(error, attempt, expected):
    assert bake.refused({"ok": False, "error": error, "attempts": [attempt]}) is expected


def test_a_refusal_the_retry_answered_is_not_a_refusal():
    row = {"ok": True, "error": None, "attempts": [{"finish_reason": "content_filter"}, {"finish_reason": "stop"}]}
    assert bake.refused(row) is False


def test_each_language_gets_its_own_saving_and_the_rerun_none(tmp_path, monkeypatch, capsys):
    inc = get_settings().prism_model_extract
    monkeypatch.setattr(get_settings(), "prism_embed_model", "not-production")
    arts = [{"id": "a1", "language": "en", "stratum": "sample", "title": "t", "text": "x"},
            {"id": "a2", "language": "hi", "stratum": "sample", "title": "t", "text": "x"}]
    (tmp_path / "articles.jsonl").write_text("".join(json.dumps(a) + "\n" for a in arts))
    (tmp_path / "mix.json").write_text(json.dumps({"languages": {"en": 900, "hi": 100}}))
    files = {inc: [_row("a1", "en", [], 0.002), _row("a2", "hi", [], 0.004)],
             f"{inc}#2": [_row("a1", "en", [], 0.0001), _row("a2", "hi", [], 0.0001)],  # read its own cache
             "a/haiku": [_row("a1", "en", [], 0.001), _row("a2", "hi", [], 0.001)]}
    for label, rows in files.items():
        bake.calls_path(tmp_path, label).write_text("".join(json.dumps(r) + "\n" for r in rows))
    assert bake.report(tmp_path) == 0
    lines = [ln.strip() for ln in capsys.readouterr().out.splitlines()]
    # hi: 10% of production x (0.001 - 0.004) x 5,000 a day x 30 = -45.00 a month
    hi = [ln for ln in lines if ln.startswith("hi   a/haiku") and "a month" in ln][0]
    assert "5,000/day -45.00" in hi and "n=1 vs 1" in hi
    assert not any(ln.startswith(("en   " + inc + "#2", "hi   " + inc + "#2")) and "a month" in ln for ln in lines)
    rerun = [ln for ln in lines if ln.startswith(f"{inc}#2") and "/day" in ln][0]
    assert "vs incumbent" not in rerun
