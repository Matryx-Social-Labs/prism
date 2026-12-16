"""Extraction v2 hard facts: identifiers, figures, place, form (T-012 piece A).

The model is asked to COPY codes, figure spans and place names from the article;
verify_facts keeps only what the article actually carries, matched on normalised
copies of both sides while the model's own strings are what is stored.
"""

import json
from pathlib import Path

import pytest

from common.config import get_settings
from enrichment import schemas
from enrichment.facts import verify_facts
from enrichment.schemas import ArticleExtraction, Place, SharedExtraction


@pytest.fixture(autouse=True)
def _facts_on(monkeypatch):
    """verify_facts stores nothing with the flag off; these tests are about the rules."""
    monkeypatch.setenv("PRISM_EXTRACT_FACTS", "on")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _shared(**kw) -> SharedExtraction:
    return SharedExtraction.model_validate({"headline_summary": "Something happened.", **kw})


# --- identifiers -------------------------------------------------------------


@pytest.mark.parametrize("value", ["Z1073", "FZ107", "73"])
def test_identifier_inside_a_longer_token_is_dropped(value):
    shared = _shared(identifiers=[{"kind": "flight", "value": value}])

    out, rejects = verify_facts(shared, "Flight FZ1073 diverted", "The plane FZ1073 landed in Kochi.")

    assert out.identifiers == []
    assert sum(rejects.values()) == 1


def test_identifier_differing_only_in_case_is_kept_as_the_model_wrote_it():
    shared = _shared(identifiers=[{"kind": "flight", "value": "ai 171"}])

    out, _ = verify_facts(shared, "", "Air India flight AI 171 crashed after take-off.")

    assert [i.value for i in out.identifiers] == ["ai 171"]


def test_identifier_with_an_off_list_kind_becomes_other():
    shared = _shared(identifiers=[{"kind": "aircraft", "value": "VT-AN7"}])

    out, _ = verify_facts(shared, "", "The aircraft, registered VT-AN7, was a Boeing.")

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


@pytest.mark.parametrize(
    ("value", "reason"),
    [
        ("9876543210", "identifier_sensitive"),
        ("+91 98765 43210", "identifier_sensitive"),
        ("1234 5678 9012", "identifier_sensitive"),
        ("ABCDE1234F", "identifier_sensitive"),
        ("(022) 2345-6789", "identifier_sensitive"),
        ("302", "identifier_not_a_code"),  # a section of law
        ("2026", "identifier_not_a_code"),  # a year
    ],
)
def test_sensitive_shapes_and_short_numbers_are_refused_even_when_verbatim(value, reason):
    shared = _shared(identifiers=[{"value": value}])

    out, rejects = verify_facts(shared, "", f"The record reads {value} in full.")

    assert out.identifiers == []
    assert rejects == {reason: 1}


@pytest.mark.parametrize("value", ["12951", "FZ1073", "CVE-2026-1234", "KA-01-AB-1234"])
def test_codes_are_kept_when_verbatim(value):
    shared = _shared(identifiers=[{"value": value}])

    out, _ = verify_facts(shared, "", f"The record reads {value} in full.")

    assert [i.value for i in out.identifiers] == [value]


@pytest.mark.parametrize("text", ["ವಿಮಾನ FZ1073ನಲ್ಲಿ ಪ್ರಯಾಣ", "விமானம் FZ1073இல் தரையிறங்கியது", "ರೈಲು 12951ರಲ್ಲಿ"])
def test_a_code_carrying_an_attached_indic_case_suffix_is_kept(text):
    value = "12951" if "12951" in text else "FZ1073"
    shared = _shared(identifiers=[{"value": value}])

    out, _ = verify_facts(shared, "", text)

    assert [i.value for i in out.identifiers] == [value]


def test_an_identifier_with_no_digit_is_dropped():
    out, rejects = verify_facts(_shared(identifiers=[{"value": "VT-ANB"}]), "", "registered VT-ANB")

    assert out.identifiers == []
    assert rejects == {"identifier_no_digit": 1}


@pytest.mark.parametrize(("value", "text"), [("FZ1073", "Flight FZ 1073 landed"), ("A1" * 41, "A1" * 41)],
                         ids=["separator-differs", "over-80-chars"])
def test_an_identifier_not_matched_exactly_is_dropped(value, text):
    out, rejects = verify_facts(_shared(identifiers=[{"value": value}]), "", text)

    assert out.identifiers == []
    assert rejects == {"identifier_not_verbatim": 1}


# --- figures -----------------------------------------------------------------


def test_figure_with_a_quantity_its_span_does_not_state_is_dropped():
    shared = _shared(figures=[{"quantity": 180, "counts": "passengers aboard", "span": "174 passengers"}])

    out, rejects = verify_facts(shared, "", "The plane carried 174 passengers and crew.")

    assert out.figures == []
    assert rejects["figure_quantity_mismatch"] == 1


@pytest.mark.parametrize(
    ("quantity", "span"),
    [
        (174, "174 passengers were aboard"),
        (0, "0 deaths"),
        (10, "10–12 dead"),
        (15_000_000, "1.5 crore"),
        (25_000_000_000, "₹2,500 crore"),
        (2_500_000, "25 lakh"),
        (500_000, "₹5 lakh"),
        (0.25, "0.25%"),
        (174_000, "1,74,000 people"),
        (-3.5, "-3.5 degrees"),
        (1.23456789, "1.23456789 units"),
        (2024, "In 2024, 174 people died"),  # magnitude and relevance are labelled in phase 2, not checked here
    ],
)
def test_a_quantity_equal_to_one_number_in_its_span_is_kept(quantity, span):
    shared = _shared(figures=[{"quantity": quantity, "counts": "x", "span": span}])

    out, rejects = verify_facts(shared, "", f"Reported: {span}.")

    assert len(out.figures) == 1, rejects


@pytest.mark.parametrize(
    ("quantity", "span"),
    [  # the three rejected in the T-012 phase 2 bench (diag-1 §4)
        (29_920_600_000, "প্রায় ২ হাজার ৯৯২ কোটি ৬ লাখ টাকা"),
        (27_500_000, "୨ କୋଟି ୭୫ ଲକ୍ଷ ଟଙ୍କା"),
        (33_000_000, "୩ କୋଟି ୩୦ ଲକ୍ଷ ଟଙ୍କା"),
        (7_067, "৭ হাজার ৬৭ জন সড়ক দুর্ঘটনায় আহত হয়েছেন"),  # round 2 (diag-2 §2): a bare number ends the amount
    ],
)
def test_an_amount_written_in_scale_word_parts_is_kept(quantity, span):
    shared = _shared(figures=[{"quantity": quantity, "counts": "amount", "unit": "INR", "span": span}])

    out, rejects = verify_facts(shared, "", f"খবর: {span}।")

    assert len(out.figures) == 1, rejects


@pytest.mark.parametrize(
    ("quantity", "span"),
    [  # separate counts or amounts are not parts of one amount
        (180, "174 passengers"),
        (5, "2 injured, 3 dead"),
        (27_500_000, "₹2 crore for roads and ₹75 lakh for schools"),
        (7_067, "7 thousand, 67 injured"),
        (12_000, "7 thousand 5000 people"),  # a trailing number at or above the last scale is not a part
        # Review (PR #309): above a thousand every part carries its own scale word; scales only climb
        # over a number written below them ("২ হাজার ৯৯২ কোটি"), never over another amount.
        (500_020, "5 lakh 20 people"),
        (2_000_050_000_000, "2 lakh 5 crore"),
    ],
)
def test_a_quantity_no_number_or_scaled_amount_in_its_span_states_is_dropped(quantity, span):
    shared = _shared(figures=[{"quantity": quantity, "counts": "x", "span": span}])

    out, rejects = verify_facts(shared, "", f"Reported: {span}.")

    assert out.figures == []
    assert rejects["figure_quantity_mismatch"] == 1


@pytest.mark.parametrize("quantity", [7, 17, 0])
def test_a_quantity_that_is_only_part_of_a_number_in_its_span_is_dropped(quantity):
    shared = _shared(figures=[{"quantity": quantity, "counts": "aboard", "span": "174 passengers were aboard"}])

    out, rejects = verify_facts(shared, "", "In all, 174 passengers were aboard.")

    assert out.figures == []
    assert rejects["figure_quantity_mismatch"] == 1


@pytest.mark.parametrize("quantity", ["NaN", "inf", "-inf", "1e999", 1e999, float("nan"), True])
def test_a_non_finite_or_boolean_quantity_is_none(quantity):
    shared = _shared(figures=[{"quantity": quantity, "counts": "x", "span": "12 dead"}])

    assert shared.figures[0].quantity is None
    assert verify_facts(shared, "", "12 dead")[0].figures == []


def test_figure_stated_in_words_skips_the_digit_rule():
    shared = _shared(figures=[{"quantity": 3, "counts": "deaths", "span": "three people died"}])

    out, _ = verify_facts(shared, "", "In the collapse three people died.")

    assert len(out.figures) == 1


def test_figure_whose_span_is_a_translation_is_dropped():
    shared = _shared(figures=[{"quantity": 12, "counts": "deaths", "span": "12 people died"}])

    out, rejects = verify_facts(shared, "", "हादसे में 12 लोगों की मौत हो गई।")

    assert out.figures == []
    assert rejects["figure_not_verbatim"] == 1


@pytest.mark.parametrize(
    ("span", "text"),
    [("12 लोगों की मौत", "हादसे में १२ लोगों की मौत हो गई।"), ("१२ लोगों की मौत", "हादसे में 12 लोगों की मौत हो गई।")],
    ids=["devanagari-article", "devanagari-span"],
)
def test_devanagari_and_ascii_digits_match_each_other(span, text):
    shared = _shared(figures=[{"quantity": 12, "counts": "deaths", "span": span}])

    out, _ = verify_facts(shared, "", text)

    assert out.figures[0].span == span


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


def test_a_place_found_in_its_own_script_keeps_its_english_name_unchecked():
    shared = _shared(place={"name_en": "Chennai", "name": "சென்னை"})

    out, _ = verify_facts(shared, "", "சென்னையில் கனமழை")

    assert (out.place.name, out.place.name_en) == ("சென்னை", "Chennai")


def test_an_english_name_in_the_text_never_rescues_an_unfound_place():
    shared = _shared(place={"name_en": "Chennai", "name": "சென்னை"})

    out, rejects = verify_facts(shared, "", "Floods. https://example.in/chennai-rain-news")

    assert out.place is None
    assert rejects["place_not_verbatim"] == 1


def test_a_place_without_an_english_name_is_fine():
    out, _ = verify_facts(_shared(place={"name": "Hunsur", "name_en": None}), "", "Rain in Hunsur.")

    assert (out.place.name, out.place.name_en) == ("Hunsur", None)


def test_the_english_name_is_written_before_the_name_the_article_prints():
    props = list(Place.model_json_schema()["properties"])

    assert props.index("name_en") < props.index("name")


def test_place_found_with_an_unfound_district_keeps_the_place_without_it():
    shared = _shared(place={"name": "Hunsur", "level": "megacity", "district": "Mysuru", "state": "Karnataka"})

    out, _ = verify_facts(shared, "", "A wall fell in Hunsur, Karnataka, on Sunday.")

    assert out.place.name == "Hunsur"
    assert out.place.district is None and out.place.state == "Karnataka" and out.place.level is None


@pytest.mark.parametrize(
    ("name", "text", "kept"),
    [
        ("Goa", "Floods in Goalpara district.", False),
        ("Goa", "Floods in North Goa today.", True),
        ("Kullu", "LANDSLIDE IN KULLU", True),
        ("ullu", "Landslide in Kullu.", False),
        ("சென்னை", "சென்னையில் கனமழை", True),
    ],
)
def test_place_matches_casefolded_from_a_word_edge(name, text, kept):
    out, _ = verify_facts(_shared(place={"name": name}), "", text)

    assert (out.place is not None) is kept


def test_place_district_and_state_follow_the_same_edges():
    shared = _shared(place={"name": "Hunsur", "district": "Mysuru", "state": "Goa"})

    out, _ = verify_facts(shared, "", "A wall fell in Hunsur, MYSURU district, near Goalpara.")

    assert out.place.district == "Mysuru" and out.place.state is None


@pytest.mark.parametrize(
    ("event_type", "form", "want"),
    [("Court (a ruling, hearing or order)", "report (one happening)", ("court", "report"))],
)
def test_an_echoed_gloss_folds_to_its_value(event_type, form, want):
    out, rejects = verify_facts(_shared(event_type=event_type, form=form), "", "x")

    assert (out.event_type, out.form) == want
    assert rejects == {}


def test_flag_off_stores_no_facts_whatever_the_model_sent(monkeypatch):
    monkeypatch.setenv("PRISM_EXTRACT_FACTS", "off")
    get_settings.cache_clear()
    shared = _shared(
        event_type="data_breach", form="report", place={"name": "Hunsur"},
        identifiers=[{"value": "12951"}], figures=[{"quantity": 3, "counts": "deaths", "span": "3 dead"}],
    )

    out, rejects = verify_facts(shared, "", "Train 12951 near Hunsur: 3 dead.")

    assert (out.identifiers, out.figures, out.place, out.form) == ([], [], None, None)
    assert out.event_type == "other"
    assert rejects == {"event_type_off_list": 1}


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

    # A bare number is kept as a value for verify_facts to judge; None is no item.
    assert [(i.kind, i.value) for i in shared.identifiers] == [("other", "CVE-2026-1"), ("other", "7")]
    assert shared.place.name == "Delhi"
    assert shared.figures == []


def test_place_without_a_usable_name_is_none():
    assert _shared(place={"district": "Pune"}).place is None


def test_numeric_string_quantity_is_parsed():
    shared = _shared(figures=[{"quantity": "1,74,000", "counts": "people", "span": "1,74,000"}, "junk"])

    assert shared.figures[0].quantity == 174000
    assert len(shared.figures) == 1


def test_a_single_object_where_a_list_belongs_is_one_item():
    shared = _shared(figures={"quantity": 3, "counts": "deaths", "span": "3 dead"}, identifiers={"value": "12951"})

    assert len(shared.figures) == 1 and shared.identifiers[0].value == "12951"


@pytest.mark.parametrize(("raw", "want"), [(12951.0, "12951"), (12951, "12951"), (" FZ1073 ", "FZ1073")])
def test_a_numeric_identifier_becomes_its_written_code(raw, want):
    assert _shared(identifiers=[{"value": raw}]).identifiers[0].value == want


def test_a_boolean_identifier_is_dropped_and_logged(monkeypatch):
    logged = []
    monkeypatch.setattr(schemas.logger, "info", lambda event, **kw: logged.append((event, kw)))

    shared = _shared(identifiers=[{"value": True}, {"value": "12951"}])

    assert [i.value for i in shared.identifiers] == ["12951"]
    assert logged == [("extraction_item_malformed", {"model": "Identifier"})]


def test_a_place_instance_is_kept():
    place = Place(name="Hunsur")

    assert SharedExtraction(headline_summary="x", place=place).place == place


def test_the_fact_fields_come_last_in_the_schema():
    props = list(SharedExtraction.model_json_schema()["properties"])

    assert props[-4:] == ["identifiers", "figures", "place", "form"]


@pytest.mark.parametrize("stance", [{"label": "critical", "toward": "govt"}, "critical"])
def test_old_stored_output_with_stance_and_sentiment_still_validates(stance):
    old = {"shared": {"event_type": "data_breach", "headline_summary": "x", "stance": stance, "sentiment": -0.4}}

    extraction = ArticleExtraction.model_validate(old)

    assert extraction.shared.event_type == "data_breach"
    assert "stance" not in extraction.shared.model_dump()


# --- fallback prompt -----------------------------------------------------------


def test_fallback_prompt_drops_stance_and_sentiment_and_carries_every_input(monkeypatch):
    path = Path(__file__).parent.parent / "common/prompts/fallbacks/extract-shared.json"
    system = json.loads(path.read_text())[0]["content"]
    monkeypatch.delenv("PRISM_LANGFUSE_ENABLED", raising=False)
    get_settings.cache_clear()
    from common.observability import fetch_prompt

    sentinels = {"title": "TITLE-SENTINEL", "source": "SOURCE-SENTINEL", "published_at": "DATE-SENTINEL",
                 "text": "TEXT-SENTINEL"}
    try:
        compiled = json.dumps(fetch_prompt("extract-shared").compile(**sentinels))
    finally:
        get_settings.cache_clear()

    assert "stance:" not in system and "sentiment:" not in system
    assert "any field the schema says to copy" in system
    assert all(value in compiled for value in sentinels.values())


# --- review round 2: labelled sensitive values, null members, bare numbers ----


@pytest.mark.parametrize("value", ["Aadhaar 1234 5678 9012", "PAN: ABCDE1234F", "A/c 123456789012", "2345 6789"])
def test_a_sensitive_number_is_refused_with_a_label_in_front_of_it(value):
    shared = _shared(identifiers=[{"kind": "other", "value": value}])

    out, rejects = verify_facts(shared, "Notice", f"The notice printed {value} in full.")

    assert out.identifiers == []
    assert rejects == {"identifier_sensitive": 1}


@pytest.mark.parametrize("value", ["CVE-2026-12345", "W.P.(C) 12345/2026", "KA 01 AB 1234", "2081234"])
def test_a_long_code_with_its_own_separators_is_not_mistaken_for_a_sensitive_number(value):
    shared = _shared(identifiers=[{"kind": "other", "value": value}])

    out, rejects = verify_facts(shared, "Notice", f"The order cites {value} today.")

    assert [i.value for i in out.identifiers] == [value]
    assert rejects == {}


def test_a_null_kind_or_counts_keeps_the_item_the_article_supports():
    shared = _shared(
        identifiers=[{"kind": None, "value": "FZ1073"}],
        figures=[{"quantity": 174, "counts": None, "span": "174 died"}],
    )

    out, _ = verify_facts(shared, "Flight FZ1073", "Officials said 174 died aboard FZ1073.")

    assert [(i.kind, i.value) for i in out.identifiers] == [("other", "FZ1073")]
    assert [(f.quantity, f.counts) for f in out.figures] == [(174, "")]


def test_an_identifier_sent_as_a_bare_number_is_still_the_code():
    shared = _shared(identifiers=[12951])

    out, _ = verify_facts(shared, "Train 12951 late", "The 12951 Rajdhani ran late.")

    assert [i.value for i in out.identifiers] == ["12951"]


@pytest.mark.parametrize("form", [["report"], {"type": "report"}, 3])
def test_a_form_that_is_not_a_string_does_not_fail_the_paid_extraction(form):
    shared = _shared(form=form, event_type=["crime"])

    assert shared.form is None
    assert shared.event_type == "other"


def test_a_scaled_amount_is_read_on_the_normalised_span():
    # Review (PR #309): the scale words are keyed on _norm; a span with a joiner in the word missed them.
    from enrichment.facts import _scaled_amounts

    assert _scaled_amounts("5 la\u200bkh") == {500_000}


# Typed here independently of enrichment/facts.py::_SCALES, so a mistyped word there fails.
# A stem (\u0c15\u0c4b\u0c1f, \u0bb2\u0b9f\u0bcd\u0b9a, \u0d06\u0d2f\u0d3f\u0d30) is what the article writes before an attached suffix.
SCALE_WORDS = {
    10**7: {"en": ["crore"], "hi": ["\u0915\u0930\u094b\u0921\u093c", "\u0915\u0930\u094b\u0921"], "mr": ["\u0915\u094b\u091f\u0940"], "sa/ne": ["\u0915\u094b\u091f\u093f"], "bn/as": ["\u0995\u09cb\u099f\u09bf"],
            "or": ["\u0b15\u0b4b\u0b1f\u0b3f"], "gu": ["\u0a95\u0ab0\u0acb\u0aa1"], "pa": ["\u0a15\u0a30\u0a4b\u0a5c"], "kn": ["\u0c95\u0ccb\u0c9f\u0cbf"], "te": ["\u0c15\u0c4b\u0c1f"], "ta": ["\u0b95\u0bcb\u0b9f\u0bbf"],
            "ml": ["\u0d15\u0d4b\u0d1f\u0d3f"], "ur": ["\u06a9\u0631\u0648\u0691"]},
    10**5: {"en": ["lakh"], "hi/mr": ["\u0932\u093e\u0916"], "bn": ["\u09b2\u09be\u0996", "\u09b2\u0995\u09cd\u09b7"], "or": ["\u0b32\u0b15\u0b4d\u0b37"], "gu": ["\u0ab2\u0abe\u0a96"], "pa": ["\u0a32\u0a71\u0a16"],
            "kn": ["\u0cb2\u0c95\u0ccd\u0cb7"], "te": ["\u0c32\u0c15\u0c4d\u0c37"], "ta": ["\u0bb2\u0b9f\u0bcd\u0b9a"], "ml": ["\u0d32\u0d15\u0d4d\u0d37"], "ur": ["\u0644\u0627\u06a9\u06be"]},
    10**3: {"en": ["thousand"], "hi/mr": ["\u0939\u091c\u093c\u093e\u0930", "\u0939\u091c\u093e\u0930"], "bn": ["\u09b9\u09be\u099c\u09be\u09b0"], "as": ["\u09b9\u09be\u099c\u09be\u09f0"], "or": ["\u0b39\u0b1c\u0b3e\u0b30"],
            "gu": ["\u0ab9\u0a9c\u0abe\u0ab0"], "pa": ["\u0a39\u0a1c\u0a3c\u0a3e\u0a30", "\u0a39\u0a1c\u0a3e\u0a30"], "kn": ["\u0cb8\u0cbe\u0cb5\u0cbf\u0cb0"], "te": ["\u0c35\u0c47\u0c32", "\u0c35\u0c46\u0c2f\u0c4d\u0c2f"], "ta": ["\u0b86\u0baf\u0bbf\u0bb0"],
            "ml": ["\u0d06\u0d2f\u0d3f\u0d30"], "ur": ["\u06c1\u0632\u0627\u0631"]},
    10**2: {"en": ["hundred"]},
}
# Each word as a part of a larger amount, so no single number in the span states the quantity
# ("2 crore" alone passes on its digits): only reading the word as its scale keeps the figure.
SCALE_SPANS = {10**7: ("2 {} 75 lakh", 27_500_000), 10**5: ("3 crore 40 {}", 34_000_000),
               10**3: ("7 {} 99", 7_099), 10**2: ("3 thousand 4 {}", 3_400)}


def test_the_scale_table_is_the_words_typed_here():
    from enrichment.facts import _SCALES, _norm

    table = {(s, _norm(w)) for s, words in _SCALES.items() for w in words.split()}
    typed = {(s, _norm(w)) for s, langs in SCALE_WORDS.items() for words in langs.values() for w in words}
    assert table == typed


@pytest.mark.parametrize(
    ("scale", "word"), [(s, w) for s, langs in SCALE_WORDS.items() for words in langs.values() for w in words])
def test_every_scale_word_is_read_as_its_scale(scale, word):
    template, quantity = SCALE_SPANS[scale]
    span = template.format(word)
    shared = _shared(figures=[{"quantity": quantity, "counts": "amount", "span": span}])

    out, rejects = verify_facts(shared, "", f"Reported: {span}.")

    assert len(out.figures) == 1, rejects


@pytest.mark.parametrize(
    ("quantity", "span"),
    [
        (27_500_000, "2 \u0915\u0930\u094b\u0921\u093c 75 \u0932\u093e\u0916"),  # Latin digits, Indic scale words
        (27_500_000, "\u0968 crore \u096d\u096b lakh"),  # Devanagari digits, English scale words
        (7_099, "\u09ed thousand \u09ef\u09ef"),  # Bengali digits, English scale word
        (26_000_000, "2.5 crore 10 lakh"),  # a decimal part with a scale
        (205_000, "2 lakhs 5 thousands"),  # an English plural
        # Review (PR #309): punctuation after an English scale word is not a suffix that unmakes it
        (27_500_000, "2 crore 75 lakh."),
        (27_500_000, "(2 crore 75 lakh)"),
        (27_500_000, "2 crore 75 lakh; the rest"),
        (27_500_000, "2 crore 75 lakhs: the rest"),
        (3_400, "3 thousand 4 hundred."),
    ],
)
def test_mixed_digits_and_scale_words_decimals_and_plurals_are_read(quantity, span):
    shared = _shared(figures=[{"quantity": quantity, "counts": "amount", "span": span}])

    out, rejects = verify_facts(shared, "", f"Reported: {span}.")

    assert len(out.figures) == 1, rejects


def test_a_decimal_with_a_scale_is_its_full_amount():
    from enrichment.facts import _scaled_amounts

    assert _scaled_amounts("2.5 crore") == {25_000_000}


@pytest.mark.parametrize("span", ["2 thousand 3 hundredth", "2 lakh 3 thousandths"])
def test_a_word_that_only_starts_like_an_english_scale_word_is_not_one(span):
    # "hundredth" is an ordinal; an Indic word keeps its attached suffix (\u0c15\u0c4b\u0c1f\u0c4d\u0c32), an English one only a plural s.
    quantity = 2_300 if "hundredth" in span else 203_000
    shared = _shared(figures=[{"quantity": quantity, "counts": "x", "span": span}])

    out, rejects = verify_facts(shared, "", f"Reported: {span}.")

    assert out.figures == []
    assert rejects["figure_quantity_mismatch"] == 1
