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
from sqlalchemy.exc import SQLAlchemyError

from api.schemas import ClaimOut, SpeakerClaims
from common import outlets
from common.db import session_scope
from common.languages import LANGUAGES
from common.outlets import Outlet
from correlation import edition
from correlation.edition import EDITION_MAX, SUBJECT_CAP, headline, quote, select, window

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


def _row(n: int, slugs: list[str], subject: str | None = None, at: dt.datetime = T) -> dict:
    return {"id": str(uuid.UUID(int=n)), "source_slugs": slugs,
            "subject_path": subject if subject is not None else f"s{n}.x", "last_updated_at": at}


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


def test_ties_break_on_languages_then_recency_then_id():
    # Arrange
    later_high_id = _row(3, ["a_en", "b_en"], at=T + dt.timedelta(hours=1))
    two_languages = _row(5, ["a_en", "c_hi"], at=T)
    later_low_id = _row(2, ["a_en", "b_en"], at=T + dt.timedelta(hours=1))
    earlier = _row(1, ["a_en", "b_en"], at=T)

    # Act
    chosen = select([earlier, later_high_id, later_low_id, two_languages], REG)

    # Assert
    assert _ids(chosen) == _ids([two_languages, later_low_id, later_high_id, earlier])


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


def _claim(words: str, lang: str, speech: str = "direct") -> ClaimOut:
    return ClaimOut(id=words[:4], quote_text=words, quote_start=0, quote_end=len(words), article_id="a",
                    source_name=f"Outlet {lang}", url=None, published_at="2026-12-11T10:00:00+00:00", lang=lang,
                    speech=speech)


def test_the_quote_is_direct_speech_in_the_readers_language_first():
    # Arrange
    groups = [
        SpeakerClaims(speaker="Reported", claims=[_claim("he said that it would open", "hi", "reported")]),
        SpeakerClaims(speaker="Asha Rao", role="Mayor", claims=[_claim("We will open it", "en"),
                                                                _claim("हम इसे खोलेंगे", "hi")]),
    ]

    # Act
    hi, kn = quote(groups, "hi"), quote(groups, "kn")

    # Assert
    assert hi == {"text": "हम इसे खोलेंगे", "lang": "hi", "speaker": "Asha Rao", "role": "Mayor",
                  "outlet": "Outlet hi", "published_at": "2026-12-11T10:00:00+00:00"}
    assert kn["text"] == "We will open it", "none in Kannada: the first direct quote"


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
                     headlines: list[dict] | None = None, subject: str = "politics.x") -> str:
        eid = str(uuid.uuid4())
        self.events.append(eid)
        projection = {"source_slugs": slugs, "headlines": headlines or [], "latest_published_at": seen.isoformat()}
        await s.execute(
            text("INSERT INTO events (id, title, sector, subject_path, projection, first_seen_at, last_updated_at) "
                 "VALUES (:i, :t, 'politics', :sp, CAST(:p AS jsonb), :w, :w)"),
            {"i": eid, "t": title, "sp": subject, "p": json.dumps(projection), "w": seen},
        )
        return eid

    async def report(self, s, event: str, slug: str, title: str, *, body: str = "x", said: dict | None = None) -> None:
        raw, art = str(uuid.uuid4()), str(uuid.uuid4())
        self.raws.append(raw)
        await s.execute(
            text("INSERT INTO raw_items (id, source_id, external_id, url, title, published_at, language, raw, relevance) "
                 "SELECT :r, id, :x, :u, :t, :p, language, '{}', 'relevant' FROM sources WHERE slug = :s"),
            {"r": raw, "x": f"ed-{raw}", "u": f"https://example.org/ed/{raw}", "t": title, "p": T, "s": slug},
        )
        await s.execute(text("INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
                             "VALUES (:a, :r, :b, 'feed', 1)"), {"a": art, "r": raw, "b": body})
        await s.execute(text("INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
                             "VALUES (gen_random_uuid(), :e, :a, 'new_event', true)"), {"e": event, "a": art})
        if said:
            await s.execute(text("INSERT INTO enrichments (id, article_id, shared_fields) "
                                 "VALUES (gen_random_uuid(), :a, CAST(:sf AS jsonb))"),
                            {"a": art, "sf": json.dumps({"claims": [said]})})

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


@pytest.mark.asyncio(loop_scope="session")
async def test_candidates_are_first_seen_from_the_edition_hour_to_the_next(world):
    # Arrange
    async with session_scope() as s:
        a, b = await world.source(s, "a", "en"), await world.source(s, "b", "en")
        at_start = await world.record(s, START, [a, b])
        before_end = await world.record(s, END - EPS, [a, b])
        await world.record(s, START - EPS, [a, b])
        await world.record(s, END, [a, b])

    # Act
    async with session_scope() as s:
        rows = await edition.candidates(s, DAY)

    # Assert
    assert {r["id"] for r in rows} == {at_start, before_end}


async def _two_record_day(world: World) -> dict:
    """R1 (newer): an English lead headline, a Hindi outlet headline, a direct English quote, a judge-built
    story of two records. R2: a shadow story holding it."""
    async with session_scope() as s:
        en, hi = await world.source(s, "en", "en"), await world.source(s, "hi", "hi")
        r1 = await world.record(s, START + dt.timedelta(hours=2), [en, hi], title="Bridge opens",
                                headlines=[{"lang": "en", "title": "Bridge opens", "source_slug": en},
                                           {"lang": "hi", "title": "पुल खुला", "source_slug": hi}])
        r2 = await world.record(s, START + dt.timedelta(hours=1), [en, hi], title="Rain", subject="weather.x",
                                headlines=[{"lang": "en", "title": "Rain", "source_slug": en}])
        sibling = await world.record(s, START - dt.timedelta(days=3), [en])
        said = {"speaker": "Asha Rao", "quote_text": "We will open the bridge next week"}
        await world.report(s, r1, en, "Bridge opens",
                           body='Asha Rao said, "We will open the bridge next week," at the site.', said=said)
        await world.report(s, r1, hi, "पुल खुला")
        story = await world.story(s, [r1, sibling], status="active", anchored=True)
        await world.story(s, [r2], status="shadow", anchored=False)
    async with session_scope() as s:
        chosen = select(await edition.candidates(s, DAY), await outlets.registry(s))
        docs = await edition.build(s, DAY, chosen)
    return {"r1": r1, "r2": r2, "story": story, "docs": docs}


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
async def test_an_item_names_its_story_and_a_shadow_story_is_left_out(world):
    # Arrange / Act
    day = await _two_record_day(world)
    r1, r2 = day["docs"]["en"]["items"]

    # Assert
    assert r1["story"] == {"slug": day["story"], "name": "Story 1", "developments": 2}
    assert r2["story"] is None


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
async def test_the_version_bumps_only_when_the_body_changes(world):
    # Arrange
    world.days.append(DAY)
    async with session_scope() as s:
        a, b = await world.source(s, "a", "en"), await world.source(s, "b", "en")
        eid = await world.record(s, START, [a, b], headlines=[{"lang": "en", "title": "One", "source_slug": a}])

    # Act
    async with session_scope() as s:
        first = await edition.write_editions(s, DAY, T)
    async with session_scope() as s:
        again = await edition.write_editions(s, DAY, T + dt.timedelta(minutes=10))
        same = await edition.read_edition(s, DAY, "en")
        await s.execute(text("UPDATE events SET projection = jsonb_set(projection, '{headlines,0,title}', '\"Two\"') "
                             "WHERE id = :i"), {"i": eid})
    async with session_scope() as s:
        changed = await edition.write_editions(s, DAY, T + dt.timedelta(minutes=20))
        bumped = await edition.read_edition(s, DAY, "en")

    # Assert
    assert (first, again, changed) == (len(LANGUAGES), 0, len(LANGUAGES))
    assert (same["version"], same["updated_at"]) == (1, T.isoformat())
    assert bumped["version"] == 2 and bumped["items"][0]["headline"]["text"] == "Two"
