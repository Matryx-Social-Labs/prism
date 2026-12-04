"""Extraction v2 hard facts: identifiers, figures, place, form (T-012 piece A).

The model is asked to COPY codes, figure spans and place names from the article;
verify_facts keeps only what the article actually carries, matched on normalised
copies of both sides while the model's own strings are what is stored.
"""

import json
from pathlib import Path

import pytest

from common.config import get_settings
from enrichment.facts import verify_facts
from enrichment.schemas import ArticleExtraction, SharedExtraction


def _shared(**kw) -> SharedExtraction:
    return SharedExtraction.model_validate({"headline_summary": "Something happened.", **kw})


# --- identifiers -------------------------------------------------------------


def test_identifier_inside_a_longer_token_is_dropped():
    shared = _shared(identifiers=[{"kind": "flight", "value": "73"}])

    out, rejects = verify_facts(shared, "Flight FZ1073 diverted", "The plane FZ1073 landed in Kochi.")

    assert out.identifiers == []
    assert rejects["identifier_not_verbatim"] == 1


def test_identifier_differing_only_in_case_is_kept_as_the_model_wrote_it():
    shared = _shared(identifiers=[{"kind": "flight", "value": "ai 171"}])

    out, _ = verify_facts(shared, "", "Air India flight AI 171 crashed after take-off.")

    assert [i.value for i in out.identifiers] == ["ai 171"]


def test_identifier_with_an_off_list_kind_becomes_other():
    shared = _shared(identifiers=[{"kind": "aircraft", "value": "VT-ANB"}])

    out, _ = verify_facts(shared, "", "The aircraft, registered VT-ANB, was a Boeing.")

    assert out.identifiers[0].kind == "other"


def test_identifier_empty_and_duplicate_values_are_dropped():
    shared = _shared(identifiers=[{"value": "FIR 12/2026"}, {"value": "fir 12/2026"}, {"value": " "}])

    out, _ = verify_facts(shared, "", "Police registered FIR 12/2026 on Monday.")

    assert [i.value for i in out.identifiers] == ["FIR 12/2026"]


def test_identifiers_are_capped_at_ten():
    text = " ".join(f"T{n}" for n in range(12))
    shared = _shared(identifiers=[{"kind": "train", "value": f"T{n}"} for n in range(12)])

    out, _ = verify_facts(shared, "", text)

    assert [i.value for i in out.identifiers] == [f"T{n}" for n in range(10)]


def test_identifier_found_in_the_title_alone_is_kept():
    shared = _shared(identifiers=[{"kind": "cve", "value": "CVE-2026-1234"}])

    out, _ = verify_facts(shared, "Patch CVE-2026-1234 now", "A flaw in the router was disclosed.")

    assert len(out.identifiers) == 1


# --- figures -----------------------------------------------------------------


def test_figure_with_a_quantity_its_span_does_not_state_is_dropped():
    shared = _shared(figures=[{"quantity": 180, "counts": "passengers aboard", "span": "174 passengers"}])

    out, rejects = verify_facts(shared, "", "The plane carried 174 passengers and crew.")

    assert out.figures == []
    assert rejects["figure_quantity_mismatch"] == 1


def test_figure_in_lakh_passes_the_digit_rule():
    shared = _shared(figures=[{"quantity": 500000, "unit": "INR", "counts": "compensation", "span": "₹5 lakh"}])

    out, _ = verify_facts(shared, "", "The family will receive ₹5 lakh as compensation.")

    assert out.figures[0].quantity == 500000


def test_figure_in_indian_grouping_passes_the_digit_rule():
    shared = _shared(figures=[{"quantity": 174000, "counts": "people", "span": "1,74,000 people"}])

    out, _ = verify_facts(shared, "", "About 1,74,000 people were evacuated.")

    assert len(out.figures) == 1


def test_figure_stated_in_words_skips_the_digit_rule():
    shared = _shared(figures=[{"quantity": 3, "counts": "deaths", "span": "three people died"}])

    out, _ = verify_facts(shared, "", "In the collapse three people died.")

    assert len(out.figures) == 1


def test_figure_whose_span_is_a_translation_is_dropped():
    shared = _shared(figures=[{"quantity": 12, "counts": "deaths", "span": "12 people died"}])

    out, rejects = verify_facts(shared, "", "हादसे में 12 लोगों की मौत हो गई।")

    assert out.figures == []
    assert rejects["figure_not_verbatim"] == 1


def test_devanagari_digit_article_matches_an_ascii_digit_span():
    shared = _shared(figures=[{"quantity": 12, "counts": "deaths", "span": "12 लोगों की मौत"}])

    out, _ = verify_facts(shared, "", "हादसे में १२ लोगों की मौत हो गई।")

    assert out.figures[0].span == "12 लोगों की मौत"


def test_ascii_digit_article_matches_a_devanagari_digit_span():
    shared = _shared(figures=[{"quantity": 12, "counts": "deaths", "span": "१२ लोगों की मौत"}])

    out, _ = verify_facts(shared, "", "हादसे में 12 लोगों की मौत हो गई।")

    assert out.figures[0].span == "१२ लोगों की मौत"


def test_span_differing_from_the_article_only_by_a_zwnj_matches():
    shared = _shared(figures=[{"quantity": 4, "counts": "injured", "span": "4 ಜನರಿಗೆ ಗಾಯ"}])

    out, _ = verify_facts(shared, "", "ಅಪಘಾತದಲ್ಲಿ 4 ಜನ‌ರಿಗೆ ಗಾಯ ಆಗಿದೆ.")

    assert len(out.figures) == 1


def test_figure_without_a_quantity_is_dropped():
    shared = _shared(figures=[{"quantity": "many", "counts": "injured", "span": "many were injured"}])

    out, _ = verify_facts(shared, "", "Many were injured in the stampede.")

    assert out.figures == []


def test_figure_with_an_overlong_span_is_dropped():
    span = "5 " + "word " * 60
    shared = _shared(figures=[{"quantity": 5, "counts": "x", "span": span}])

    out, rejects = verify_facts(shared, "", span)

    assert out.figures == []
    assert rejects["figure_span_long"] == 1


def test_figure_off_list_bound_becomes_none_and_figures_cap_at_eight():
    text = " ".join(f"{n} things" for n in range(1, 11))
    figs = [{"quantity": n, "counts": "things", "bound": "roughly", "span": f"{n} things"} for n in range(1, 11)]
    shared = _shared(figures=figs)

    out, _ = verify_facts(shared, "", text)

    assert len(out.figures) == 8
    assert all(f.bound is None for f in out.figures)


# --- place, form, event_type ---------------------------------------------------


def test_place_not_in_the_article_is_dropped():
    shared = _shared(place={"name": "Bengaluru", "level": "city"})

    out, rejects = verify_facts(shared, "", "A building collapsed in Mysuru.")

    assert out.place is None
    assert rejects["place_not_verbatim"] == 1


def test_place_found_with_an_unfound_district_keeps_the_place_without_it():
    shared = _shared(place={"name": "Hunsur", "level": "megacity", "district": "Mysuru", "state": "Karnataka"})

    out, _ = verify_facts(shared, "", "A wall fell in Hunsur, Karnataka, on Sunday.")

    assert out.place.name == "Hunsur"
    assert out.place.district is None and out.place.state == "Karnataka" and out.place.level is None


def test_form_is_normalised_and_off_list_becomes_none():
    assert verify_facts(_shared(form="Live Blog"), "", "x")[0].form == "live_blog"
    assert verify_facts(_shared(form="press release"), "", "x")[0].form is None


def test_off_list_event_type_folds_to_other_and_is_counted():
    out, rejects = verify_facts(_shared(event_type="data_breach"), "", "x")

    assert out.event_type == "other"
    assert rejects["event_type_off_list"] == 1


def test_listed_event_type_written_loosely_is_kept():
    out, _ = verify_facts(_shared(event_type="Government Action"), "", "x")

    assert out.event_type == "government_action"


def test_verify_facts_does_not_mutate_its_input():
    shared = _shared(event_type="nope", identifiers=[{"value": "ZZ9"}], place={"name": "Nowhere"})
    before = shared.model_dump()

    verify_facts(shared, "", "nothing here")

    assert shared.model_dump() == before


# --- schema shape repair -------------------------------------------------------


def test_bare_string_identifier_and_bare_string_place_are_coerced():
    shared = _shared(identifiers=["CVE-2026-1", 7, None], place="Delhi", figures=None)

    assert shared.identifiers[0].kind == "other" and shared.identifiers[0].value == "CVE-2026-1"
    assert len(shared.identifiers) == 1
    assert shared.place.name == "Delhi"
    assert shared.figures == []


def test_place_without_a_usable_name_is_none():
    assert _shared(place={"district": "Pune"}).place is None


def test_numeric_string_quantity_is_parsed():
    shared = _shared(figures=[{"quantity": "1,74,000", "counts": "people", "span": "1,74,000"}, "junk"])

    assert shared.figures[0].quantity == 174000
    assert len(shared.figures) == 1


@pytest.mark.parametrize("stance", [{"label": "critical", "toward": "govt"}, "critical"])
def test_old_stored_output_with_stance_and_sentiment_still_validates(stance):
    old = {"shared": {"event_type": "data_breach", "headline_summary": "x", "stance": stance, "sentiment": -0.4}}

    extraction = ArticleExtraction.model_validate(old)

    assert extraction.shared.event_type == "data_breach"
    assert "stance" not in extraction.shared.model_dump()


# --- fallback prompt -----------------------------------------------------------


def test_fallback_prompt_drops_stance_and_sentiment_and_still_compiles(monkeypatch):
    path = Path(__file__).parent.parent / "common/prompts/fallbacks/extract-shared.json"
    system = json.loads(path.read_text())[0]["content"]
    monkeypatch.delenv("PRISM_LANGFUSE_ENABLED", raising=False)
    get_settings.cache_clear()
    from common.observability import fetch_prompt

    compiled = fetch_prompt("extract-shared").compile(title="t", source="s", published_at="p", text="x")

    assert "stance:" not in system and "sentiment:" not in system
    assert "any field the schema says to copy" in system
    assert compiled
