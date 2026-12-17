"""Origin detection's pure half (T-014): datelines, wire tags, shingles, cont_dup.
Every text here is invented for the test."""

import random
import uuid
from datetime import UTC, datetime, timedelta

import pytest

from enrichment.origin import (
    MIN_SHINGLES,
    ORIGIN_COUNT_LANGUAGES,
    ORIGIN_MIN_CONTAINMENT,
    Candidate,
    coverage,
    independent_count,
    pick_origin,
    shingles,
    strip_dateline,
    wire_of,
)

WIRE = """NEW DELHI, Dec 15 (PTI) The state transport department on Monday announced a new schedule for night buses connecting the city with three district towns, officials said.

Under the plan, forty additional buses will run between ten at night and five in the morning, and passengers will be able to book seats through the department's website and at depot counters.

An official said the department had received many requests from shift workers and students who travel late and found few options after the last regular service.

The buses will be fitted with tracking devices and each will carry a conductor trained in first aid, the official added.

Fares will remain the same as the daytime service for the first three months, after which the department will review demand on each route.

PTI ABC XYZ"""

# The same wire text as an outlet runs it: its own dateline, the last paragraph cut, one paragraph added.
COPY = """New Delhi: The state transport department on Monday announced a new schedule for night buses connecting the city with three district towns, officials said.

Under the plan, forty additional buses will run between ten at night and five in the morning, and passengers will be able to book seats through the department's website and at depot counters.

An official said the department had received many requests from shift workers and students who travel late and found few options after the last regular service.

The buses will be fitted with tracking devices and each will carry a conductor trained in first aid, the official added.

Residents' groups in the eastern suburbs welcomed the move."""

HOROSCOPE_MON = """Daily horoscope for the signs, prepared by our astrology desk for readers.
Aries: a quiet morning gives way to a busy afternoon at work.
Taurus: an old friend calls with news about a family wedding.
Gemini: spend less on travel and save for a larger plan later.
Cancer: a pending document finally reaches your desk before lunch.
Leo: your patience with a colleague is noticed by a senior.
Virgo: walk more in the evening and sleep earlier than usual.
Libra: a small repair at home costs less than you feared.
Scorpio: a letter from abroad brings a welcome offer of help."""

HOROSCOPE_TUE = """Daily horoscope for the signs, prepared by our astrology desk for readers.
Aries: keep your opinions to yourself during the meeting today.
Taurus: a neighbour asks for a favour that you can easily grant.
Gemini: the garden needs attention before the weekend rains arrive.
Cancer: reading something new lifts your mood by the evening.
Leo: an unexpected bill can be settled with careful planning.
Virgo: a short trip to the market turns into a pleasant outing.
Libra: listen closely to a younger relative who needs advice.
Scorpio: finish the oldest task on your list before starting another."""

MARKET_MON = """Closing prices of selected stocks on the exchange, in rupees, with the change from the previous close.
Acme Steel 412.35 up 2.10
Bharat Cement 388.50 down 1.25
Coastal Shipping 1204.80 up 15.60
Delta Textiles 96.45 down 0.85
Eastern Power 233.10 up 3.40
Forest Paper 157.75 down 2.05
Granite Holdings 2875.00 up 41.20
Harbour Logistics 645.30 down 7.15
Indus Foods 512.90 up 4.80
Jade Pharma 1789.65 down 22.40"""

MARKET_TUE = """Closing prices of selected stocks on the exchange, in rupees, with the change from the previous close.
Acme Steel 415.20 up 2.85
Bharat Cement 386.95 down 1.55
Coastal Shipping 1221.40 up 16.60
Delta Textiles 95.70 down 0.75
Eastern Power 236.25 up 3.15
Forest Paper 155.60 down 2.15
Granite Holdings 2911.35 up 36.35
Harbour Logistics 639.05 down 6.25
Indus Foods 518.40 up 5.50
Jade Pharma 1770.10 down 19.55"""


@pytest.mark.parametrize(
    ("text", "starts", "wire"),
    [
        (WIRE, "The state transport department", "PTI"),
        (
            "MUMBAI, Dec 15 (Reuters) - Shares of the port operator rose.",
            "Shares of the port",
            "Reuters",
        ),
        (
            "Pune (Maharashtra) [India], Dec 15 (ANI): The district court heard the plea.",
            "The district court",
            "ANI",
        ),
        (
            "नई दिल्ली, 15 दिसंबर (भाषा) राज्य परिवहन विभाग ने रात की बसों की नई समय सारणी जारी की।",
            "राज्य परिवहन विभाग",
            "PTI",
        ),
        ("लखनऊ, 15 दिसंबर (आईएएनएस)। नगर निगम ने सड़कों की मरम्मत शुरू की।", "नगर निगम ने", "IANS"),
        ("भोपाल, 15 दिसंबर (वार्ता) राज्य सरकार ने नई योजना शुरू की।", "राज्य सरकार ने", "UNI"),
        ("Chennai (PTI): The corporation began repairing roads.", "The corporation began", "PTI"),
    ],
)
def test_a_wire_dateline_is_stripped_and_the_wire_named(text, starts, wire):
    assert strip_dateline(text).startswith(starts)
    assert wire_of(text) == wire


def test_the_editor_initials_line_is_stripped():
    assert strip_dateline(WIRE).endswith("review demand on each route.")


def test_a_text_without_a_wire_tag_is_left_alone():
    text = "The council met on Monday. It said the (new) budget would be tabled soon."
    assert strip_dateline(text) == text
    assert wire_of(text) is None


def test_a_sentence_naming_the_wire_is_not_a_dateline():
    text = "The Press Trust of India (PTI) said on Monday that the council would meet again."
    assert strip_dateline(text) == text
    assert wire_of(text) is None


def test_a_page_author_that_is_not_a_string_names_no_wire():
    assert wire_of("The council met on Monday.", ["Press Trust of India"]) is None
    assert wire_of("The council met on Monday.", 7) is None


def test_the_page_author_names_the_wire_when_the_text_does_not():
    assert wire_of("The council met on Monday.", "Press Trust of India") == "PTI"
    assert wire_of("The council met on Monday.", "IANS") == "IANS"
    assert wire_of("The council met on Monday.", "Staff Reporter") is None


def test_kannada_shingles_keep_vowel_signs():
    assert "ಬೆಂಗಳೂರು ನಗರದಲ್ಲಿ ಇಂದು ಭಾರಿ ಮಳೆ" in shingles("ಬೆಂಗಳೂರು ನಗರದಲ್ಲಿ ಇಂದು ಭಾರಿ ಮಳೆ ಸುರಿಯಿತು")


def test_shingles_keep_digits():
    assert "acme steel 412 35 up" in shingles(MARKET_MON)


def test_a_wire_copy_with_an_added_paragraph_and_a_cut_tail_matches():
    a, b = shingles(strip_dateline(WIRE)), shingles(strip_dateline(COPY))
    assert min(len(a), len(b)) >= MIN_SHINGLES
    assert coverage(b, a)[0] >= ORIGIN_MIN_CONTAINMENT


@pytest.mark.parametrize(("one", "two"), [(HOROSCOPE_MON, HOROSCOPE_TUE), (MARKET_MON, MARKET_TUE)])
def test_one_template_with_different_content_does_not_match(one, two):
    a, b = shingles(one), shingles(two)
    assert min(len(a), len(b)) >= MIN_SHINGLES
    assert pick_origin(b, [_cand(one, 0)]) is None


def test_coverage_reports_each_direction():
    a, b = {"x", "y"}, {"x", "y", "z", "w"}
    assert coverage(a, b) == (1.0, 0.5)
    assert coverage(set(), b) == (0.0, 0.0)


T0 = datetime(2026, 12, 15, 6, 0, tzinfo=UTC)


def _cand(text, minutes):
    return Candidate(uuid.uuid4(), T0 + timedelta(minutes=minutes), shingles(text))


def test_pick_origin_takes_the_first_read_root_at_or_above_the_bar():
    own = shingles(strip_dateline(COPY))
    later = _cand(strip_dateline(WIRE), 30)
    first = _cand(strip_dateline(WIRE), 10)
    unrelated_earlier = _cand(HOROSCOPE_MON, 0)
    assert pick_origin(own, [later, unrelated_earlier, first]) == first


def test_pick_origin_breaks_a_fetched_at_tie_by_id():
    own = shingles(strip_dateline(COPY))
    a, b = (Candidate(i, T0, own) for i in sorted([uuid.uuid4(), uuid.uuid4()], reverse=True))
    assert pick_origin(own, [a, b]) == b


def test_under_min_shingles_on_either_side_there_is_no_origin():
    short = "The council met on Monday and said the new budget would be tabled within the next two weeks."
    assert len(shingles(short)) < MIN_SHINGLES
    assert pick_origin(shingles(short), [_cand(short, 0)]) is None
    full = shingles(strip_dateline(WIRE))
    part = set(list(full)[: MIN_SHINGLES - 1])  # wholly inside `full`: cont_dup 1.0
    assert pick_origin(full, [Candidate(uuid.uuid4(), T0, part)]) is None
    assert pick_origin(part, [Candidate(uuid.uuid4(), T0, full)]) is None


# A flash: the wire's first paragraphs as an outlet runs them. A long story: the flash, then much more.
FLASH = " ".join(strip_dateline(WIRE).split("\n\n")[:4])
LONG = FLASH + " " + " ".join(
    f"Paragraph {n} of the follow-up adds new reporting from the depots, the unions and the riders about route {n}."
    for n in range(1, 21)
)


def test_a_flash_wholly_inside_an_earlier_long_story_is_its_copy():
    story = _cand(LONG, 0)
    assert pick_origin(shingles(FLASH), [story]) == story


def test_a_long_story_that_embeds_an_earlier_flash_is_not_its_copy():
    own, flash = shingles(LONG), _cand(FLASH, 0)
    assert len(flash.shingles) >= MIN_SHINGLES and coverage(own, flash.shingles)[1] == 1.0
    assert pick_origin(own, [flash]) is None


def _set(n: int, prefix: str = "s") -> set[str]:
    return {f"{prefix}{i}" for i in range(n)}


def test_cont_dup_exactly_at_the_bar_counts_and_just_under_does_not():
    own = _set(1000)
    at = Candidate(uuid.uuid4(), T0, _set(700) | _set(500, "pad"))  # 700 / 1000 = the bar
    under = Candidate(uuid.uuid4(), T0, _set(699) | _set(500, "pad"))
    assert ORIGIN_MIN_CONTAINMENT == 0.7 and coverage(own, at.shingles)[0] == ORIGIN_MIN_CONTAINMENT
    assert pick_origin(own, [at]) == at
    assert pick_origin(own, [under]) is None


def test_exactly_min_shingles_on_either_side_counts_and_one_under_does_not():
    root = Candidate(uuid.uuid4(), T0, _set(MIN_SHINGLES))
    assert pick_origin(_set(MIN_SHINGLES), [root]) == root
    assert pick_origin(_set(MIN_SHINGLES - 1), [root]) is None
    assert pick_origin(_set(MIN_SHINGLES - 1), [Candidate(uuid.uuid4(), T0, _set(MIN_SHINGLES - 1))]) is None
    # a long enough text, 39 of its 40 inside a root one shingle too short: cont_dup 0.975, no origin
    assert pick_origin(_set(MIN_SHINGLES), [Candidate(uuid.uuid4(), T0, _set(MIN_SHINGLES - 1))]) is None


def test_the_flag_has_no_on_value_yet():
    from pydantic import ValidationError

    from common.config import Settings

    assert Settings(prism_origin="shadow").prism_origin == "shadow"
    with pytest.raises(ValidationError, match="prism_origin"):
        Settings(prism_origin="on")


# independent_count: a record's accounts. A member is (article id, origin id, language, masthead).
def _m(masthead, origin=None, lang="en"):
    return (uuid.uuid4(), origin, lang, masthead)


def test_one_wire_text_at_three_mastheads_is_one_account():
    a = _m("a")
    assert independent_count([a, _m("b", a[0]), _m("c", a[0])]) == 1


def test_a_masthead_running_the_wire_first_and_its_own_story_is_two_accounts():
    toi_wire = _m("toi")  # the wire text, read first at TOI: the root
    assert independent_count([toi_wire, _m("ht", toi_wire[0]), _m("toi")]) == 2, (
        "HT's copy is the wire's account, TOI's own story is TOI's"
    )


def test_copies_of_a_root_outside_the_record_beside_its_mastheads_own_report_are_two():
    root = uuid.uuid4()  # read at masthead a, a member of another record
    assert independent_count([_m("b", root), _m("c", root), _m("a")]) == 2


def test_two_copies_at_one_masthead_of_two_roots_outside_are_capped_at_one_outlet():
    assert independent_count([_m("x", uuid.uuid4()), _m("x", uuid.uuid4())]) == 1


@pytest.mark.parametrize("lang", ["hi", None])
def test_a_copy_in_an_unlabelled_language_or_none_counts_itself(lang):
    a = _m("a")
    assert independent_count([a, _m("b", a[0], lang=lang)]) == 2


def test_a_root_with_a_hindi_and_an_english_copy_is_two_accounts():
    a = _m("a")
    assert independent_count([a, _m("b", a[0], lang="hi"), _m("c", a[0])]) == 2


def test_a_root_copied_only_in_hindi_is_keyed_by_its_masthead_beside_its_refile():
    """The language gate decides which roots are keyed by text, not only which copies fold."""
    a, x = _m("a"), uuid.uuid4()
    members = [a, _m("b", a[0], lang="hi"), _m("a"), _m("c", x), _m("d", x)]
    assert independent_count(members) == 3


def test_a_copy_of_a_copy_is_not_expected_from_the_detector_and_counts_two():
    """Roots have no origin (a star), so the detector never writes this; pinned as it stands."""
    r = _m("a")
    x = _m("b", r[0])
    members = [r, x, _m("c", x[0])]
    assert independent_count(members) == 2
    assert 1 <= independent_count(members) <= 3


def test_a_mastheads_refile_of_its_own_text_is_one_account():
    a = _m("a")
    assert independent_count([a, _m("a", a[0])]) == 1


def test_known_over_count_a_mastheads_own_text_copied_elsewhere_and_its_second_report_count_two():
    """Truth is 1 (B adds nothing, A is one newsroom); telling A's own text from a wire's needs the wire tag."""
    a1 = _m("a")
    assert independent_count([a1, _m("b", a1[0]), _m("a")]) == 2


def test_with_no_origins_it_is_the_outlet_count():
    assert independent_count([_m("a"), _m("a"), _m("b"), _m("c")]) == 3


def test_it_sits_between_the_root_publisher_count_and_the_root_and_outlet_counts():
    """RP <= count <= min(roots, outlets), count >= 1, on small random records.
    RP folds a trusted copy under its root's masthead (phase 2's first definition);
    roots counts a trusted copy as its root and every other member as itself."""
    rng = random.Random(14)
    for _ in range(3000):
        pool = []  # (id, origin, lang, masthead); a copy's origin is an earlier root (a star)
        for _ in range(rng.randint(1, 8)):
            roots = [p[0] for p in pool if p[1] is None]
            origin = rng.choice(roots) if roots and rng.random() < 0.5 else None
            pool.append((uuid.uuid4(), origin, rng.choice(["en", "en", "hi", None]), rng.choice("abcd")))
        members = rng.sample(pool, rng.randint(1, len(pool)))
        masthead = {p[0]: p[3] for p in pool}
        trusted = [(i, o if o and lang in ORIGIN_COUNT_LANGUAGES else None, m) for i, o, lang, m in members]
        outlets = len({m for *_, m in members})
        rp = min(len({masthead[o] if o else m for _, o, m in trusted}), outlets)
        roots = len({o or i for i, o, _ in trusted})
        count = independent_count(members)
        assert 1 <= rp <= count <= min(roots, outlets), members
