"""The edition (T-038): the day's few most corroborated records, one document per language.

The selection rule is pure (select) and tested on plain rows; the window, the
document and the stored version are tested against the database.
"""

import datetime as dt
import json
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, SQLAlchemyError

from api.schemas import ClaimOut, SpeakerClaims
from common import outlets
from common.config import get_settings
from common.db import session_scope
from common.languages import LANGUAGES
from common.outlets import Outlet
from correlation import edition
from correlation.edition import EDITION_MAX, SUBJECT_CAP, headline, quote, select, window
from enrichment.claims import speaker_key
from enrichment.renderings import claim_key

T = dt.datetime(2026, 12, 11, 12, 0, tzinfo=dt.UTC)


def _outlet(slug: str, publisher: str, language: str) -> Outlet:
    return Outlet(slug=slug, publisher=publisher, name=f"Outlet {publisher}", code="X", origin="national",
                  language=language, country="IN")


REG = {
    "a_en": _outlet("a_en", "a", "en"),
    "a_kn": _outlet("a_kn", "a", "kn"),  # the same publisher's Kannada feed
    "b_en": _outlet("b_en", "b", "en"),
    "c_hi": _outlet("c_hi", "c", "hi"),
    "d_kn": _outlet("d_kn", "d", "kn"),
    "nvd": _outlet("nvd", "nvd", "ta"),  # a raw-record feed: never an outlet, its language never counted
}


def _row(n: int, slugs: list[str], subject: str | None = "own", at: dt.datetime = T) -> dict:
    """`subject` "own" gives the record a subject no other row has."""
    return {"id": str(uuid.UUID(int=n)), "source_slugs": slugs,
            "subject_path": f"s{n}.x" if subject == "own" else subject, "first_seen_at": at,
            "last_updated_at": T}  # the same for all: a rank on it falls through to id


def _ids(rows: list[dict]) -> list[str]:
    return [r["id"] for r in rows]


# ── The selection rule ──────────────────────────────────────────────────────


def test_select_keeps_at_most_seven_most_corroborated_first():
    # Arrange: eight records of two outlets (newest last) and an older one of three
    pairs = [_row(n, ["a_en", "b_en"], at=T + dt.timedelta(hours=n)) for n in range(1, 9)]
    three = _row(20, ["a_en", "b_en", "c_hi"], at=T - dt.timedelta(days=1))

    # Act
    chosen = select([*pairs, three], REG)

    # Assert
    assert len(chosen) == EDITION_MAX
    assert _ids(chosen) == [three["id"]] + _ids(pairs[::-1][: EDITION_MAX - 1])


def test_subject_cap_is_applied_while_walking_so_the_edition_still_fills():
    # Arrange: four politics records lead the ranking; six of other subjects follow
    politics = [_row(n, ["a_en", "b_en", "c_hi"], subject=f"politics.p{n}") for n in range(1, 5)]
    others = [_row(n, ["a_en", "b_en"]) for n in range(10, 16)]

    # Act
    chosen = select([*politics, *others], REG)

    # Assert: two politics, then five others (a cap after truncation would leave five items)
    assert _ids(chosen) == _ids(politics[:SUBJECT_CAP]) + _ids(others[: EDITION_MAX - SUBJECT_CAP])
    assert [r["subject"] for r in chosen[:2]] == ["politics", "politics"]


def test_records_with_no_subject_are_not_capped_as_one_subject():
    # Arrange
    unplaced = [_row(n, ["a_en", "b_en"], subject=None) for n in range(1, 4)]

    # Act
    chosen = select(unplaced, REG)

    # Assert
    assert sorted(_ids(chosen)) == sorted(_ids(unplaced))
    assert {r["subject"] for r in chosen} == {None}


def test_outlets_are_publishers_not_feeds_and_raw_record_feeds_never_count():
    # Arrange
    one_publisher = _row(1, ["a_en", "a_kn"])
    news_and_raw = _row(2, ["b_en", "nvd"])
    two_and_raw = _row(3, ["b_en", "c_hi", "nvd"])

    # Act
    chosen = select([one_publisher, news_and_raw, two_and_raw], REG)

    # Assert
    assert _ids(chosen) == [two_and_raw["id"]]
    assert (chosen[0]["outlets"], chosen[0]["languages"]) == (2, 2)


def test_a_quiet_day_is_not_padded_with_single_outlet_records():
    # Arrange
    eligible = [_row(n, ["a_en", "d_kn"]) for n in range(1, 4)]
    single = [_row(n, ["b_en"]) for n in range(10, 15)]

    # Act
    chosen = select([*single, *eligible], REG)

    # Assert
    assert sorted(_ids(chosen)) == sorted(_ids(eligible))


def test_ties_break_on_languages_then_first_seen_then_id():
    # Arrange
    later_high_id = _row(3, ["a_en", "b_en"], at=T + dt.timedelta(hours=1))
    two_languages = _row(5, ["a_en", "c_hi"], at=T)
    later_low_id = _row(2, ["a_en", "b_en"], at=T + dt.timedelta(hours=1))
    earlier = _row(1, ["a_en", "b_en"], at=T)

    # Act
    chosen = select([earlier, later_high_id, later_low_id, two_languages], REG)

    # Assert
    assert _ids(chosen) == _ids([two_languages, later_low_id, later_high_id, earlier])


def test_a_removed_record_is_dropped_and_the_next_takes_its_place():
    # Arrange
    rows = [_row(n, ["a_en", "b_en"], at=T + dt.timedelta(hours=n)) for n in range(1, 9)]
    lead = rows[-1]

    # Act
    chosen = select(rows, REG, {lead["id"]: "remove"})

    # Assert
    assert _ids(chosen) == _ids(rows[::-1][1: EDITION_MAX + 1])


def test_pinned_records_lead_among_themselves_in_the_rules_order():
    # Arrange: the two lowest-ranked of eight pinned
    rows = [_row(n, ["a_en", "b_en"], at=T + dt.timedelta(hours=n)) for n in range(1, 9)]
    low, lower = rows[1], rows[0]

    # Act
    chosen = select(rows, REG, {lower["id"]: "pin", low["id"]: "pin"})

    # Assert: still seven, the pins first in the rule's order, then the rest of the ranking
    assert _ids(chosen) == [low["id"], lower["id"]] + _ids(rows[::-1][: EDITION_MAX - 2])


def test_more_pins_than_the_edition_holds_keep_the_best_ranked_pins_only():
    # Arrange: nine records pinned, one not and best-ranked of all
    pinned = [_row(n, ["a_en", "b_en"], at=T + dt.timedelta(hours=n)) for n in range(1, 10)]
    best = _row(20, ["a_en", "b_en", "c_hi"])

    # Act
    chosen = select([*pinned, best], REG, {p["id"]: "pin" for p in pinned})

    # Assert
    assert _ids(chosen) == _ids(pinned[::-1][:EDITION_MAX])


def test_a_pin_never_makes_a_one_outlet_record_eligible():
    # Arrange
    single, pair = _row(1, ["a_en"]), _row(2, ["a_en", "b_en"])

    # Act
    chosen = select([single, pair], REG, {single["id"]: "pin"})

    # Assert
    assert _ids(chosen) == [pair["id"]]


def test_a_pin_is_not_held_by_the_subject_cap_but_counts_toward_it():
    # Arrange: four politics records and one other; three politics pinned, the best-ranked one not
    politics = [_row(n, ["a_en", "b_en", "c_hi"][: 3 if n == 1 else 2], subject=f"politics.p{n}") for n in range(1, 5)]
    other = _row(9, ["a_en", "b_en"])

    # Act
    chosen = select([*politics, other], REG, {p["id"]: "pin" for p in politics[1:]})

    # Assert: all three pins past the cap of two, then the unpinned politics record is held by them
    assert _ids(chosen) == _ids(politics[1:]) + [other["id"]]


def test_the_window_is_the_24_hours_to_the_edition_hour_ist():
    # Act
    start, end = window(dt.date(2026, 12, 12))

    # Assert: 06:00 IST is 00:30 UTC
    assert start == dt.datetime(2026, 12, 11, 0, 30, tzinfo=dt.UTC)
    assert end == dt.datetime(2026, 12, 12, 0, 30, tzinfo=dt.UTC)


# ── The item's headline and quote ───────────────────────────────────────────


def _record(title: str, by: str | None, headlines: list[dict]) -> dict:
    return {"title": title, "headline_by": by, "headlines": headlines}


def test_the_headline_is_the_lead_outlets_own_else_an_outlets_in_the_language():
    # Arrange
    rec = _record("Own line", None, [{"lang": "en", "title": "A newer line", "source_slug": "b_en"},
                                     {"lang": "hi", "title": "हिंदी पंक्ति", "source_slug": "c_hi"}])
    lead = ("Outlet a", "en")

    # Act
    en, hi, kn = (headline(lang, rec, lead, REG) for lang in ("en", "hi", "kn"))

    # Assert
    assert en == {"text": "Own line", "lang": "en", "outlet": "Outlet a"}, "the lead's own before a newer outlet's"
    assert hi == {"text": "हिंदी पंक्ति", "lang": "hi", "outlet": "Outlet c"}
    assert kn == en, "no Kannada line: the lead's own, as printed"


def test_a_prism_written_title_is_never_printed():
    # Arrange: a lead found by chance under Prism's own words
    rec = _record("Prism line", "prism", [{"lang": "en", "title": "Outlet line", "source_slug": "b_en"}])
    bare = _record("Prism line", "prism", [])

    # Act
    kn = headline("kn", rec, ("Outlet a", "en"), REG)
    none = headline("en", bare, None, REG)

    # Assert
    assert kn == {"text": "Outlet line", "lang": "en", "outlet": "Outlet b"}
    assert none is None
    assert headline("en", bare, ("Outlet a", "en"), REG) is None, "a lead, but only Prism's words: none"


def test_a_lead_outlet_with_no_language_counts_as_english():
    # Arrange: an outlet's English line exists too
    rec = _record("Own line", None, [{"lang": "en", "title": "A newer line", "source_slug": "b_en"}])

    # Act
    en = headline("en", rec, ("Outlet a", None), REG)

    # Assert
    assert en == {"text": "Own line", "lang": "en", "outlet": "Outlet a"}


def _line(lang: str, slug: str) -> dict:
    return {"lang": lang, "title": f"{lang} line", "source_slug": slug}


def test_with_no_lead_and_no_line_in_the_language_english_comes_first_then_the_first_code():
    # Arrange
    with_english = _record("Prism line", "prism", [_line("hi", "c_hi"), _line("kn", "d_kn"), _line("en", "b_en")])
    english_not_first_code = _record("Prism line", "prism", [_line("bn", "c_hi"), _line("en", "b_en")])
    without = _record("Prism line", "prism", [_line("ta", "d_kn"), _line("hi", "c_hi")])

    # Act
    ta, kn = headline("ta", with_english, None, REG), headline("kn", without, None, REG)

    # Assert
    assert ta == headline("ta", english_not_first_code, None, REG) == {"text": "en line", "lang": "en",
                                                                         "outlet": "Outlet b"}
    assert kn == {"text": "hi line", "lang": "hi", "outlet": "Outlet c"}, "no English: the first language code"


def test_a_line_from_an_unregistered_source_is_never_printed():
    # Arrange: no outlet to credit for the Hindi line
    rec = _record("Prism line", "prism", [_line("hi", "gone_feed"), _line("en", "b_en")])

    # Act
    hi = headline("hi", rec, None, REG)

    # Assert
    assert hi == {"text": "en line", "lang": "en", "outlet": "Outlet b"}


def _claim(words: str, lang: str, speech: str = "direct", *, translated: bool = False) -> ClaimOut:
    return ClaimOut(id=words[:4], quote_text=words, quote_start=0, quote_end=len(words), article_id="a",
                    source_name=f"Outlet {lang}", url=None, published_at="2026-12-11T10:00:00+00:00", lang=lang,
                    speech=speech, translated=translated)


def test_the_quote_is_direct_speech_in_the_readers_language_first():
    # Arrange
    groups = [
        SpeakerClaims(speaker="Reported", claims=[_claim("he said that it would open", "hi", "reported")]),
        SpeakerClaims(speaker="Asha Rao", role="Mayor", claims=[_claim("We will open it", "en"),
                                                                _claim("हम इसे खोलेंगे", "hi", translated=True)]),
        SpeakerClaims(speaker="Ravi Kumar", role="Engineer", claims=[_claim("पुल अगले हफ्ते खुलेगा", "hi")]),
    ]

    # Act
    hi, kn = quote(groups, "hi"), quote(groups, "kn")

    # Assert: the Hindi rendering of the mayor's words is an outlet's translation, never printed
    assert hi == {"text": "पुल अगले हफ्ते खुलेगा", "lang": "hi", "speaker": "Ravi Kumar", "role": "Engineer",
                  "outlet": "Outlet hi", "published_at": "2026-12-11T10:00:00+00:00"}
    assert kn["text"] == "We will open it", "none in Kannada: the first direct quote"


def test_an_outlets_translation_is_never_printed_as_the_speakers_words():
    # Arrange
    rendering = _claim("हम इसे खोलेंगे", "hi", translated=True)
    groups = [SpeakerClaims(speaker="Asha Rao", claims=[rendering, _claim("We will open it", "en")])]

    # Act / Assert
    assert quote(groups, "hi")["text"] == "We will open it"
    assert quote([SpeakerClaims(speaker="Asha Rao", claims=[rendering])], "hi") is None


def test_no_direct_speech_means_no_quote():
    # Arrange
    groups = [SpeakerClaims(speaker="R", claims=[_claim("he said that it would open", "hi", "reported")])]

    # Act / Assert
    assert quote(groups, "hi") is None
    assert quote([], "en") is None


# ── Against the database ────────────────────────────────────────────────────


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


class World:
    """Rows a test inserts, removed afterwards."""

    def __init__(self) -> None:
        self.tag = uuid.uuid4().hex[:8]
        self.events: list[str] = []
        self.sources: list[str] = []
        self.raws: list[str] = []
        self.stories: list[str] = []
        self.days: list[dt.date] = []

    async def source(self, s, publisher: str, language: str) -> str:
        slug = f"ed-{self.tag}-{len(self.sources)}"
        sid = str(uuid.uuid4())
        self.sources.append(sid)
        await s.execute(
            text("INSERT INTO sources (id, slug, name, source_type, publisher, country, language) "
                 "VALUES (:i, :s, :n, 'rss', :p, 'IN', :l)"),
            {"i": sid, "s": slug, "n": f"Outlet {publisher}", "p": f"{publisher}-{self.tag}", "l": language},
        )
        outlets.reset_cache()
        return slug

    async def record(self, s, seen: dt.datetime, slugs: list[str], *, title: str = "t",
                     headlines: list[dict] | None = None, subject: str | None = "politics.x") -> str:
        eid = str(uuid.uuid4())
        self.events.append(eid)
        projection = {"source_slugs": slugs, "headlines": headlines or [], "latest_published_at": seen.isoformat()}
        await s.execute(
            text("INSERT INTO events (id, title, sector, subject_path, projection, first_seen_at, last_updated_at) "
                 "VALUES (:i, :t, 'politics', :sp, CAST(:p AS jsonb), :w, :w)"),
            {"i": eid, "t": title, "sp": subject, "p": json.dumps(projection), "w": seen},
        )
        return eid

    async def report(self, s, event: str, slug: str, title: str, *, body: str = "x", said: dict | None = None,
                     image: str | None = None) -> str:
        raw, art = str(uuid.uuid4()), str(uuid.uuid4())
        self.raws.append(raw)
        await s.execute(
            text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance, "
                 "image_url) SELECT :r, id, :x, :u, :t, :p, language, '{}', 'relevant', :img FROM sources WHERE slug = :s"),
            {"r": raw, "x": f"ed-{raw}", "u": f"https://example.org/ed/{raw}", "t": title, "p": T, "s": slug,
             "img": image},
        )
        await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                             "VALUES (:a, :r, :b, 'feed', 1)"), {"a": art, "r": raw, "b": body})
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                             "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": event, "a": art})
        if said:
            await s.execute(text("INSERT INTO enrichments (id, article_id, shared_fields) "
                                 "VALUES (gen_random_uuid(), :a, CAST(:sf AS jsonb))"),
                            {"a": art, "sf": json.dumps({"claims": [said]})})
        return art

    async def story(self, s, members: list[str], *, status: str, anchored: bool) -> str:
        sid = str(uuid.uuid4())
        self.stories.append(sid)
        slug = f"ed-{self.tag}-story-{len(self.stories)}"
        await s.execute(
            text('INSERT INTO stories (id, slug, label, "cast", member_event_ids, source_count, velocity, status, '
                 "anchor_event_id) VALUES (:i, :s, :l, '[]'::jsonb, CAST(:m AS jsonb), 2, 0, :st, :a)"),
            {"i": sid, "s": slug, "l": f"Story {len(self.stories)}", "m": json.dumps(members), "st": status,
             "a": members[0] if anchored else None},
        )
        for m in members if anchored else []:
            await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"), {"e": m, "s": sid})
        return slug

    async def cleanup(self) -> None:
        async with session_scope() as s:
            p = {"e": self.events, "r": self.raws, "src": self.sources, "st": self.stories, "d": self.days}
            await s.execute(text("DELETE FROM editions WHERE date = ANY(CAST(:d AS date[]))"), p)
            await s.execute(text("DELETE FROM story_events WHERE story_id = ANY(CAST(:st AS uuid[]))"), p)
            await s.execute(text("DELETE FROM stories WHERE id = ANY(CAST(:st AS uuid[]))"), p)
            await s.execute(text("DELETE FROM event_memberships WHERE event_id = ANY(CAST(:e AS uuid[]))"), p)
            await s.execute(text("DELETE FROM enrichments WHERE article_id IN (SELECT id FROM articles "
                                 "WHERE raw_item_id = ANY(CAST(:r AS uuid[])))"), p)
            await s.execute(text("DELETE FROM articles WHERE raw_item_id = ANY(CAST(:r AS uuid[]))"), p)
            await s.execute(text("DELETE FROM raw_items WHERE id = ANY(CAST(:r AS uuid[]))"), p)
            await s.execute(text("DELETE FROM sources WHERE id = ANY(CAST(:src AS uuid[]))"), p)
            await s.execute(text("DELETE FROM events WHERE id = ANY(CAST(:e AS uuid[]))"), p)
        outlets.reset_cache()
        outlets.reset_monitored_cache()


@pytest_asyncio.fixture(loop_scope="session")
async def world():
    if not await _db_reachable():
        pytest.skip("no database")
    w = World()
    yield w
    await w.cleanup()


DAY = dt.date(2018, 3, 14)  # before any other test's records
START, END = window(DAY)
EPS = dt.timedelta(microseconds=1)


async def _pair(world: World, s) -> list[str]:
    return [await world.source(s, "a", "en"), await world.source(s, "b", "en")]


@pytest.mark.asyncio(loop_scope="session")
async def test_candidates_are_first_seen_from_the_edition_hour_to_the_next(world):
    # Arrange
    async with session_scope() as s:
        two = await _pair(world, s)
        at_start = await world.record(s, START, two)
        before_end = await world.record(s, END - EPS, two)
        await world.record(s, START - EPS, two)
        await world.record(s, END, two)

    # Act
    async with session_scope() as s:
        rows = await edition.candidates(s, DAY)

    # Assert
    assert {r["id"] for r in rows} == {at_start, before_end}


@pytest.mark.asyncio(loop_scope="session")
async def test_candidates_are_only_served_records(world):
    # Arrange: a record wholly from raw-record feeds, and one of no source, are never served
    async with session_scope() as s:
        served = await world.record(s, START, await _pair(world, s))
        await world.record(s, START, ["nvd", "cisa_kev"])
        await world.record(s, START, [])

    # Act
    async with session_scope() as s:
        rows = await edition.candidates(s, DAY)

    # Assert
    assert [r["id"] for r in rows] == [served]


async def _two_record_day(world: World) -> dict:
    """R1 (first seen later): an English lead headline, a Hindi outlet headline, a direct English quote, a
    story of two records. R2: no subject, a story of three."""
    async with session_scope() as s:
        en, hi = await world.source(s, "en", "en"), await world.source(s, "hi", "hi")
        r1 = await world.record(s, START + dt.timedelta(hours=2), [en, hi], title="Bridge opens",
                                headlines=[{"lang": "en", "title": "Bridge opens", "source_slug": en},
                                           {"lang": "hi", "title": "पुल खुला", "source_slug": hi}])
        r2 = await world.record(s, START + dt.timedelta(hours=1), [en, hi], title="Rain", subject=None,
                                headlines=[{"lang": "en", "title": "Rain", "source_slug": en}])
        older = [await world.record(s, START - dt.timedelta(days=3), [en]) for _ in range(3)]
        said = {"speaker": "Asha Rao", "quote_text": "We will open the bridge next week"}
        await world.report(s, r1, en, "Bridge opens",
                           body='Asha Rao said, "We will open the bridge next week," at the site.', said=said)
        await world.report(s, r1, hi, "पुल खुला")
        story1 = await world.story(s, [r1, older[0]], status="active", anchored=True)
        story2 = await world.story(s, [r2, *older[1:]], status="active", anchored=True)
    async with session_scope() as s:
        docs = await edition.edition(s, DAY)
        outlets_read = (await outlets.monitored(s)).outlets
    return {"r1": r1, "r2": r2, "stories": (story1, story2), "docs": docs, "outlets_read": outlets_read}


@pytest.mark.asyncio(loop_scope="session")
async def test_every_language_gets_the_same_items_with_its_own_headline(world):
    # Arrange / Act
    day = await _two_record_day(world)
    en, hi = day["docs"]["en"], day["docs"]["hi"]

    # Assert
    assert set(day["docs"]) == set(LANGUAGES)
    assert [i["id"] for i in en["items"]] == [i["id"] for i in hi["items"]] == [day["r1"], day["r2"]]
    assert en["items"][0]["headline"] == {"text": "Bridge opens", "lang": "en", "outlet": "Outlet en"}
    assert hi["items"][0]["headline"] == {"text": "पुल खुला", "lang": "hi", "outlet": "Outlet hi"}
    assert hi["items"][0]["quote"]["text"] == "We will open the bridge next week"
    assert (en["items"][0]["outlets"], en["items"][0]["languages"]) == (2, 2)


@pytest.mark.asyncio(loop_scope="session")
async def test_the_days_overrides_apply_in_every_language(world):
    # Arrange: three records, best first; the third pinned, the first removed (rows go with the events)
    async with session_scope() as s:
        two = await _pair(world, s)
        best, mid, low = [await world.record(s, START + dt.timedelta(hours=h), two) for h in (3, 2, 1)]
        merged = await world.record(s, START, two)
        await s.execute(text("UPDATE events SET merged_into = :m WHERE id = :i"), {"m": mid, "i": merged})
        for eid, action in ((low, "pin"), (best, "remove"), (merged, "pin")):
            await s.execute(text("INSERT INTO edition_overrides (date, event_id, action, actor) VALUES (:d, :e, :a, 'f')"),
                            {"d": DAY, "e": eid, "a": action})

    # Act
    async with session_scope() as s:
        docs = await edition.edition(s, DAY)
        listed = await edition.overrides(s, DAY)

    # Assert: and a pin left on a merged record is never listed as a live one
    assert {lang: [i["id"] for i in d["items"]] for lang, d in docs.items()} == {lang: [low, mid] for lang in LANGUAGES}
    assert {o["event_id"] for o in listed} == {low, best}


@pytest.mark.asyncio(loop_scope="session")
async def test_the_document_carries_its_day_language_and_the_outlets_prism_reads(world):
    # Arrange / Act
    day = await _two_record_day(world)
    hi = day["docs"]["hi"]
    r1, r2 = hi["items"]

    # Assert
    assert (hi["date"], hi["lang"]) == (DAY.isoformat(), "hi")
    assert hi["outlets_read"] == day["outlets_read"] > 0
    assert r1["latest_published_at"] == (START + dt.timedelta(hours=2)).isoformat()
    assert (r1["subject"], r2["subject"]) == ("politics", None)


@pytest.mark.asyncio(loop_scope="session")
async def test_each_item_names_its_own_story_and_its_developments(world):
    # Arrange / Act
    day = await _two_record_day(world)
    r1, r2 = day["docs"]["en"]["items"]

    # Assert
    assert r1["story"] == {"slug": day["stories"][0], "name": "Story 1", "developments": 2}
    assert r2["story"] == {"slug": day["stories"][1], "name": "Story 2", "developments": 3}


async def _story_item(world: World, status: str, *, anchored: bool, cycle: bool = False) -> dict:
    """The edition's one item, its record in a story of two (`cycle`: merged into a story merged back)."""
    async with session_scope() as s:
        eid = await world.record(s, START, await _pair(world, s))
        sibling = await world.record(s, START - dt.timedelta(days=3), [])
        slug = await world.story(s, [eid, sibling], status=status, anchored=anchored)
        if cycle:
            other = await world.story(s, [], status="active", anchored=False)
            await s.execute(text("UPDATE stories a SET merged_into = b.id FROM stories b "
                                 "WHERE (a.slug, b.slug) IN ((:x, :y), (:y, :x))"), {"x": slug, "y": other})
    async with session_scope() as s:
        (item,) = (await edition.edition(s, DAY))["en"]["items"]
    return item


@pytest.mark.asyncio(loop_scope="session")
async def test_a_shadow_story_grouped_before_the_judge_is_left_out(world):
    assert (await _story_item(world, "shadow", anchored=False))["story"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_judge_built_shadow_story_is_left_out(world):
    assert (await _story_item(world, "shadow", anchored=True))["story"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_story_that_does_not_resolve_leaves_the_item_without_one(world):
    # Arrange / Act: a merge cycle makes the story lookup raise
    item = await _story_item(world, "active", anchored=True, cycle=True)

    # Assert
    assert item["story"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_quote_judged_an_outlets_translation_is_not_printed(world, monkeypatch):
    # Arrange: the verdicts are on, as the record page reads them, and judge the only quote a translation
    monkeypatch.setattr(get_settings(), "prism_quote_verdicts_serve", True)
    words = "We will open the bridge next week"
    async with session_scope() as s:
        a, b = await _pair(world, s)
        eid = await world.record(s, START, [a, b])
        art = await world.report(s, eid, a, "t", body=f'Asha Rao said, "{words}," at the site.',
                                 said={"speaker": "Asha Rao", "quote_text": words})
        await s.execute(text("INSERT INTO claim_verdicts (event_id, speaker_key, card_hash, verdicts) "
                             "VALUES (:e, :k, 'h', CAST(:v AS jsonb))"),
                        {"e": eid, "k": speaker_key("Asha Rao"), "v": json.dumps({"spoken": {claim_key(art, words): 0.0}})})

    # Act
    async with session_scope() as s:
        (item,) = (await edition.edition(s, DAY))["en"]["items"]

    # Assert
    assert item["quote"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_record_merged_or_deleted_after_selection_is_left_out(world):
    # Arrange
    async with session_scope() as s:
        two = await _pair(world, s)
        kept, merged = await world.record(s, START, two), await world.record(s, START, two)
    async with session_scope() as s:
        reg = await outlets.registry(s)
        chosen = select(await edition.candidates(s, DAY), reg)
        await s.execute(text("UPDATE events SET merged_into = :k WHERE id = :m"), {"k": kept, "m": merged})
        gone = {**chosen[0], "id": str(uuid.uuid4())}

        # Act
        docs = await edition.build(s, DAY, [*chosen, gone], reg)

    # Assert
    assert [i["id"] for i in docs["en"]["items"]] == [kept]


@pytest.mark.asyncio(loop_scope="session")
async def test_an_empty_day_is_written_and_an_unwritten_day_reads_none(world):
    # Arrange
    empty, unwritten = DAY - dt.timedelta(days=30), DAY - dt.timedelta(days=31)
    world.days += [empty, unwritten]

    # Act
    async with session_scope() as s:
        written = await edition.write_editions(s, empty, T)
    async with session_scope() as s:
        doc, missing = await edition.read_edition(s, empty, "en"), await edition.read_edition(s, unwritten, "en")

    # Assert
    assert written == len(LANGUAGES)
    assert doc["items"] == [] and doc["version"] == 1
    assert missing is None


@pytest.mark.asyncio(loop_scope="session")
async def test_only_the_language_whose_body_changed_gets_a_new_version(world):
    # Arrange
    world.days.append(DAY)
    async with session_scope() as s:
        a, b = await world.source(s, "a", "en"), await world.source(s, "b", "hi")
        eid = await world.record(s, START, [a, b], headlines=[{"lang": "en", "title": "One", "source_slug": a},
                                                              {"lang": "hi", "title": "एक", "source_slug": b}])

    # Act
    async with session_scope() as s:
        first = await edition.write_editions(s, DAY, T)
    async with session_scope() as s:
        again = await edition.write_editions(s, DAY, T + dt.timedelta(minutes=10))
        await s.execute(text("UPDATE events SET projection = jsonb_set(projection, '{headlines,1,title}', '\"दो\"') "
                             "WHERE id = :i"), {"i": eid})
    async with session_scope() as s:
        changed = await edition.write_editions(s, DAY, T + dt.timedelta(minutes=20))
        en, hi = await edition.read_edition(s, DAY, "en"), await edition.read_edition(s, DAY, "hi")

    # Assert
    assert (first, again, changed) == (len(LANGUAGES), 0, 1)
    assert (en["lang"], en["version"], en["updated_at"]) == ("en", 1, T.isoformat())
    assert (hi["lang"], hi["version"]) == ("hi", 2)
    assert hi["items"][0]["headline"]["text"] == "दो"


@pytest.mark.asyncio(loop_scope="session")
async def test_a_write_waits_for_another_writer_of_the_same_day(world):
    # Arrange: another writer holds the day's lock
    world.days.append(DAY)
    async with session_scope() as holder:
        await holder.execute(text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": f"edition:{DAY.isoformat()}"})

        # Act / Assert
        with pytest.raises(DBAPIError, match="lock timeout"):
            async with session_scope() as writer:
                await writer.execute(text("SET LOCAL lock_timeout = '300ms'"))
                await edition.write_editions(writer, DAY, T)


# ── The lead's photograph (spec 01 Decided #2, superseded for the lead) ─────


async def _photo_day(world: World, *, lead_image: str | None, second_image: str | None = None) -> tuple:
    """Two records; the lead (three outlets) and the second (two), each with one report that may carry a photo."""
    async with session_scope() as s:
        a, b, c = [await world.source(s, p, "en") for p in "abc"]
        lead = await world.record(s, START, [a, b, c], subject=None)
        second = await world.record(s, START, [a, b], subject=None)
        await world.report(s, lead, b, "t", image=lead_image)
        await world.report(s, second, a, "t", image=second_image)
    return lead, second


@pytest.fixture
def no_placeholders(monkeypatch):
    from common import images

    monkeypatch.setattr(images, "_placeholders", (0.0, frozenset()))
    monkeypatch.setattr(images, "_PLACEHOLDER_TTL_S", float("inf"))


@pytest.mark.asyncio(loop_scope="session")
async def test_only_the_lead_carries_its_photograph_with_its_outlets_credit(world, no_placeholders):
    # Arrange: both records have a photograph, one over plain http
    await _photo_day(world, lead_image="http://example.org/lead.jpg", second_image="https://example.org/2.jpg")

    # Act
    async with session_scope() as s:
        docs = await edition.edition(s, DAY)

    # Assert: in every language
    for doc in docs.values():
        first, second = doc["items"]
        assert first["photo"] == {"url": "https://example.org/lead.jpg", "credit": "Outlet b"}
        assert second["photo"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_pinned_lead_carries_the_photograph(world, no_placeholders):
    # Arrange: the second record pinned ahead of the lead
    _, second = await _photo_day(world, lead_image="https://example.org/lead.jpg", second_image="https://example.org/2.jpg")
    async with session_scope() as s:
        await s.execute(text("INSERT INTO edition_overrides (date, event_id, action, actor) VALUES (:d, :e, 'pin', 'f')"),
                        {"d": DAY, "e": second})

    # Act
    async with session_scope() as s:
        first, other = (await edition.edition(s, DAY))["en"]["items"]

    # Assert
    assert (first["id"], first["photo"]["url"], other["photo"]) == (second, "https://example.org/2.jpg", None)


@pytest.mark.asyncio(loop_scope="session")
async def test_a_lead_with_no_photograph_carries_none(world, no_placeholders):
    # Arrange
    await _photo_day(world, lead_image=None, second_image="https://example.org/2.jpg")

    # Act
    async with session_scope() as s:
        (first, second) = (await edition.edition(s, DAY))["en"]["items"]

    # Assert: the second's photograph is never promoted
    assert first["photo"] is None and second["photo"] is None


@pytest.mark.asyncio(loop_scope="session")
async def test_a_photograph_with_no_outlet_to_credit_is_never_printed(world, no_placeholders):
    # Arrange: the photo's source is not in the registry the document is built with
    lead, _ = await _photo_day(world, lead_image="https://example.org/lead.jpg")
    async with session_scope() as s:
        reg = await outlets.registry(s)
        chosen = select(await edition.candidates(s, DAY), reg)
        photographer = next(slug for slug, o in reg.items() if o.name == "Outlet b" and slug.startswith(f"ed-{world.tag}"))
        without = {slug: o for slug, o in reg.items() if slug != photographer}

        # Act
        docs = await edition.build(s, DAY, chosen, without)

    # Assert
    assert docs["en"]["items"][0]["id"] == lead
    assert docs["en"]["items"][0]["photo"] is None
