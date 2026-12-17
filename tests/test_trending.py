"""Trending stories: the serving contract (scoping + the merge redirect that keeps
shared links stable) and story labels."""

import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from api.main import app
from common.db import session_scope
from correlation.stories import _label

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def test_serving_scope_and_merge_redirect():
    """List scoping + the merge redirect (a merged story's slug resolves to the
    canonical one, so an old share link never breaks)."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    canonical, merged, anchor = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    a_slug, b_slug = f"active-{tag}", f"merged-{tag}"
    try:
        async with session_scope() as s:
            await s.execute(text("INSERT INTO events (id, title) VALUES (:i, 't')"), {"i": str(anchor)})
            await s.execute(
                text(
                    'INSERT INTO stories (id,slug,label,"cast",member_event_ids,anchor_event_id,regions,source_count,velocity,status) '
                    "VALUES (:i,:sl,:lb,'[\"A\"]'::jsonb,'[]'::jsonb,:a,ARRAY['IN-KA'],5,3,'active')"
                ),
                {"i": str(canonical), "sl": a_slug, "lb": "Active story", "a": str(anchor)},
            )
            await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:e, :s)"),
                            {"e": str(anchor), "s": str(canonical)})
            await s.execute(
                text(
                    'INSERT INTO stories (id,slug,label,"cast",member_event_ids,source_count,velocity,status,merged_into) '
                    "VALUES (:i,:sl,'Merged','[]'::jsonb,'[]'::jsonb,4,2,'dormant',:into)"
                ),
                {"i": str(merged), "sl": b_slug, "into": str(canonical)},
            )
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            slugs = {x["slug"] for x in (await ac.get("/api/v1/trending?limit=50")).json()["stories"]}
            assert a_slug in slugs and b_slug not in slugs  # merged/dormant excluded from the list

            ka = {x["slug"] for x in (await ac.get("/api/v1/trending?state=IN-KA")).json()["stories"]}
            tn = {x["slug"] for x in (await ac.get("/api/v1/trending?state=IN-TN")).json()["stories"]}
            assert a_slug in ka and a_slug not in tn  # geo scope filters

            # A shared link to the MERGED story resolves to the canonical one.
            d = (await ac.get(f"/api/v1/trending/{b_slug}")).json()
            assert d["canonical_slug"] == a_slug
            # The story's id is the survivor's (the one POST /me/reads resolves), the same for every reader.
            assert d["id"] == str(canonical)
            assert (await ac.get(f"/api/v1/trending/{a_slug}")).json()["id"] == str(canonical)

            assert (await ac.get(f"/api/v1/trending/no-such-{tag}")).status_code == 404
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = ANY(:ids)"), {"ids": [str(canonical), str(merged)]})
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(anchor)})


async def test_subject_scope_reads_the_hero_records_subject_path():
    """Education and Civic & Safety are subject roots, not sectors (their records
    are sector `other`), so ?sector= cannot reach them: the Stories page lit the
    EDU and CIV chips and listed everything. ?subject= filters on the hero
    record's subject_path, the node and everything under it."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    edu_ev, civ_ev, edu, civ = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    try:
        async with session_scope() as s:
            for ev, path in ((edu_ev, "education.exams"), (civ_ev, "civic")):
                await s.execute(
                    text("INSERT INTO events (id, title, sector, subject_path) VALUES (:i, 't', 'other', :p)"),
                    {"i": str(ev), "p": path},
                )
            for sid, slug, hero in ((edu, f"edu-{tag}", edu_ev), (civ, f"civ-{tag}", civ_ev)):
                await s.execute(
                    text(
                        'INSERT INTO stories (id,slug,label,"cast",member_event_ids,hero_event_id,anchor_event_id,sector,'
                        "source_count,velocity,status) VALUES (:i,:sl,'x','[]'::jsonb,'[]'::jsonb,:h,:h,'other',4,1,'active')"
                    ),
                    {"i": str(sid), "sl": slug, "h": str(hero)},
                )
                await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:h, :i)"),
                                {"h": str(hero), "i": str(sid)})
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            async def slugs(**p):
                r = await ac.get("/api/v1/trending", params={"limit": 50, **p})
                return {x["slug"] for x in r.json()["stories"]}

            assert f"edu-{tag}" in await slugs(subject="education")
            assert f"civ-{tag}" not in await slugs(subject="education")
            assert f"civ-{tag}" in await slugs(subject="civic")
            assert f"edu-{tag}" not in await slugs(subject="civic")
            # A prefix of a name is not its parent: `edu` is not `education`.
            assert f"edu-{tag}" not in await slugs(subject="edu")
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = ANY(:ids)"), {"ids": [str(edu), str(civ)]})
            await s.execute(text("DELETE FROM events WHERE id = ANY(:ids)"), {"ids": [str(edu_ev), str(civ_ev)]})



@pytest.mark.parametrize("subject", ["%", "educatio_", "_ducation", "education.exam_"])
async def test_a_subject_is_a_node_name_not_a_like_pattern(subject):
    """?subject= went into LIKE unescaped: `%` or a name with `_` for a letter listed the
    stories of a real node by wildcard (T-096-g)."""
    if not await _db_reachable():
        pytest.skip("no database")
    tag = uuid.uuid4().hex[:8]
    ev, sid = uuid.uuid4(), uuid.uuid4()
    try:
        async with session_scope() as s:
            await s.execute(text("INSERT INTO events (id, title, sector, subject_path) VALUES (:i, 't', 'other', "
                                 "'education.exams.results')"), {"i": str(ev)})
            await s.execute(
                text('INSERT INTO stories (id,slug,label,"cast",member_event_ids,hero_event_id,anchor_event_id,sector,'
                     "source_count,velocity,status) VALUES (:i,:sl,'x','[]'::jsonb,'[]'::jsonb,:h,:h,'other',4,1,'active')"),
                {"i": str(sid), "sl": f"edu-{tag}", "h": str(ev)},
            )
            await s.execute(text("INSERT INTO story_events (event_id, story_id) VALUES (:h, :i)"),
                            {"h": str(ev), "i": str(sid)})
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as ac:
            async def slugs(**p):
                r = await ac.get("/api/v1/trending", params={"limit": 50, **p})
                assert r.status_code == 200
                return {x["slug"] for x in r.json()["stories"]}

            assert f"edu-{tag}" in await slugs(subject="education.exams")  # the real node still lists it
            assert f"edu-{tag}" not in await slugs(subject=subject)
    finally:
        async with session_scope() as s:
            await s.execute(text("DELETE FROM stories WHERE id = :i"), {"i": str(sid)})
            await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(ev)})

# --- story labels: a headline, in a script the reader can read ---------------

# Verbatim from production: label as it rendered vs the hero's actual headline.
ASSAM_CAST = ["BJP", "Amit Shah", "Asom Gana Parishad"]
ASSAM_HEADLINE = "Assam flood toll rises: 21 killed in a day; over 5.6 lakh affected"
HINDI_HEADLINE = "ट्रंप बोले-ईरान से दोस्ताना बातचीत चल रही है"
KANNADA_HEADLINE = "ರಾಹುಲ್ ಸಭೆ ಅಂತ್ಯ, ಬೆಂಗಳೂರಿನತ್ತ ಡಿಕೆಶಿ"


def test_the_headline_beats_the_cast_list():
    """The regression. Cast names who is involved and never says what happened."""
    assert _label(ASSAM_CAST, ASSAM_HEADLINE) == ASSAM_HEADLINE


def test_english_headline_beats_the_heros_own_non_latin_title():
    """5 of the 10 most-trending heroes carried Devanagari or Kannada titles while
    an English headline sat unused in the same event's projection."""
    assert _label(ASSAM_CAST, HINDI_HEADLINE, ASSAM_HEADLINE) == ASSAM_HEADLINE


def test_prisms_headline_beats_the_outlets_english_headline():
    """The hero's title is Prism's own headline; the English headline in the
    projection is an outlet's, clickbait included (audit 2026-09-27: arcs titled
    "…Here's all you need to know"). A readable Prism headline wins."""
    outlet = "Assam floods: Here's all you need to know"
    assert _label(ASSAM_CAST, ASSAM_HEADLINE, outlet) == ASSAM_HEADLINE


def test_a_latin_headline_is_used_without_a_translation():
    """en_title is absent for events we never translated; a Latin title is already
    readable, so it must not fall through to the cast."""
    assert _label(ASSAM_CAST, ASSAM_HEADLINE, None) == ASSAM_HEADLINE


def test_cast_is_the_last_resort_for_an_unreadable_headline():
    """3 of 24 heroes had neither an English headline nor a Latin title. Three
    readable names beat a sentence the audience cannot read."""
    for unreadable in (HINDI_HEADLINE, KANNADA_HEADLINE):
        assert _label(ASSAM_CAST, unreadable, None) == "BJP · Amit Shah · Asom Gana Parishad"


def test_latin_detection_tolerates_curly_quotes_and_digits():
    """Real headlines carry ‘smart quotes’, em-dashes and numerals — none of which
    are ASCII. An `isascii()` check here would have dumped these to the cast list."""
    headline = "Chambal mining crackdown facing ‘practical constraints’ — 21 held"
    assert _label(ASSAM_CAST, headline, None) == headline


def test_developing_story_only_when_there_is_nothing_at_all():
    assert _label([], None, None) == "Developing story"
    # A cast-less story with an unreadable title still shows it — never blank a card.
    assert _label([], HINDI_HEADLINE, None) == HINDI_HEADLINE
