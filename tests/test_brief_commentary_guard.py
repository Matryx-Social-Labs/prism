"""A brief that talks about its input is dropped, never stored or served.

Production 2026-09-27: the Markets brief of "Journalist Biography Profile" read
"…no listed-company or policy announcement in the provided text", and a Reader
brief opened "The provided article text describes the professional background of
a journalist". A brief naming what the reports leave open ("the reports do not
yet say whether…") is the product working and must survive.

Nor does a brief rate the coverage's tone: production 2026-11-24, the landing's
lens demo printed a Reader brief calling the outlets "uniformly positive and
neutral in tone". The sentence goes; the rest of the brief, and a person's own
tone, stay. MAHINDRA, TONE_ONLY and RATINGS are real stored briefs (T-008-b
public-API sample); SURVIVORS add the probes the reviews used.
"""

import json
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

import correlation.briefs as briefs
from common.db import session_scope
from correlation.schemas import LensBriefs

ASYNC = pytest.mark.asyncio(loop_scope="session")

META = ("These stories carry no direct market catalyst: they are regional law-and-order items with no "
        "listed-company or policy announcement in the provided text.")
# Reader brief of a Mahindra & Mahindra results record, 2026-11, as stored.
MAHINDRA = ("Mahindra & Mahindra reported second-quarter standalone net profit growth of 12.15% year on year, "
            "exceeding analyst estimates. Coverage across NDTV and The Economic Times is uniformly neutral — there is "
            "no dispute about the numbers, only about how to weigh strong auto demand against cost and rural "
            "headwinds. The next test is whether Mahindra can hold pricing and volumes as input costs persist, and "
            "whether the farm segment recovers with rural sentiment.")
MAHINDRA_KEPT = ("Mahindra & Mahindra reported second-quarter standalone net profit growth of 12.15% year on year, "
                 "exceeding analyst estimates. The next test is whether Mahindra can hold pricing and volumes as input "
                 "costs persist, and whether the farm segment recovers with rural sentiment.")
TONE_ONLY = ("Coverage across Indian outlets is uniformly positive or neutral — there is no competing narrative, only "
             "differing emphasis on the deal's value and the Kohli context.")
# A person's tone, a doping test and outlet names with dots are news, not a rating.
SURVIVORS = [
    "Malik himself struck an optimistic tone, saying he saw potential for improving India-Pakistan relations "
    "and future bilateral engagement.",
    "Australian cricketer Chris Lynn has been suspended for one month after testing positive for cocaine.",
    "The open questions are significant — the articles do not detail accuracy rates, validation across skin tones "
    "and ethnicities, or how such predictions would be used in care.",
    # Review probes: a result, a stance, a person's tone behind a reporting verb.
    "Infosys reported positive quarterly results.",
    "The Hindu reported that the minister struck a conciliatory tone.",
    "Reports said the Governor struck a conciliatory tone.",
    "Reports say India will remain neutral in the dispute.",
    "Media reports said the match will be played at a neutral site in Dubai.",
    "At a press conference, the minister struck a defiant tone.",
    "Press freedom groups were positive about the ruling.",
    "Police reported two critically injured.",
    "Analyst reports are upbeat on the stock.",
    "Lab reports are positive in 14 of 20 samples.",
    "The CAG reports were critical of the ministry.",
    "The RBI kept its neutral stance, according to reports.",
    "The minister described the talks in positive terms.",
]
RATINGS = [
    TONE_ONLY,
    "Coverage so far, from The Hindu and Scroll.in, is neutral and thin: neither reports quotes from students.",
    "Outlets differ mainly in tone — some stress the vandalism and ultimatum, others the detentions.",
    "The move, reported uniformly and neutrally by Deccan Herald, The Hindu and Prajavani, puts the rollout on hold.",
    "The overwhelmingly neutral-to-supportive coverage suggests the story is a straightforward political update.",
    "All five Indian reports strike the same critical tone, framing the episode as parental negligence.",
    "Coverage across Telangana Today, The Hindu, and Sakshi is uniform in tone, with no pharmacy-industry pushback "
    "reported so far.",
    "All three reports neutrally relay his statement.",
]

NEWS = ("An avalanche struck the base camp of Himlung Himal in Nepal, leaving ten people missing. "
        "The reports do not yet say whether search operations are under way.")


async def _db_reachable() -> bool:
    try:
        async with session_scope() as s:
            await s.execute(text("SELECT 1"))
        return True
    except (SQLAlchemyError, OSError):
        return False


async def _event() -> uuid.UUID:
    eid = uuid.uuid4()
    async with session_scope() as s:
        await s.execute(text("INSERT INTO events (id,title,summary,sector,last_updated_at,projection) "
                             "VALUES (:i,'Avalanche at Himlung base camp','Ten missing.','world',now(),'{}'::jsonb)"),
                        {"i": str(eid)})
    return eid


async def _stored(eid) -> dict:
    async with session_scope() as s:
        proj = (await s.execute(text("SELECT projection FROM events WHERE id = :i"), {"i": str(eid)})).scalar_one()
    return proj.get("lens_briefs") or {}


async def _stored_points(eid) -> dict:
    async with session_scope() as s:
        proj = (await s.execute(text("SELECT projection FROM events WHERE id = :i"), {"i": str(eid)})).scalar_one()
    return proj.get("lens_points") or {}


async def _drop(eid):
    async with session_scope() as s:
        await s.execute(text("DELETE FROM events WHERE id = :i"), {"i": str(eid)})


def test_a_tone_rating_sentence_is_cut_and_the_news_kept():
    assert briefs.strip_tone_ratings(MAHINDRA) == MAHINDRA_KEPT
    assert briefs.strip_tone_ratings(TONE_ONLY) == ""
    for rating in RATINGS:
        assert briefs.strip_tone_ratings(rating) == "", rating
    for news in SURVIVORS:
        assert briefs.strip_tone_ratings(news) == news, news


def test_an_untouched_brief_keeps_its_paragraphs():
    two = NEWS + "\n\nPolice said the search resumes at dawn."
    assert briefs.strip_tone_ratings(two) == two


def test_a_cut_keeps_abbreviations_and_paragraph_breaks_whole():
    assert briefs.strip_tone_ratings("The U.S. coverage is neutral. Dr. Rao said 3 died.") == "Dr. Rao said 3 died."
    assert briefs.strip_tone_ratings("Police said 3 died. Coverage is uniformly neutral.\n\nThe probe continues.") \
        == "Police said 3 died.\n\nThe probe continues."
    assert briefs.strip_tone_ratings("Sitharaman said growth is 'robust.' Coverage is uniformly neutral.") \
        == "Sitharaman said growth is 'robust.'"


def test_points_lose_tone_ratings_and_go_with_their_brief():
    read = briefs.without_tone({"text": MAHINDRA, "points": ["Coverage is uniformly positive", "Q3 margins"]})
    assert read == {"text": MAHINDRA_KEPT, "points": ["Q3 margins"]}


@ASYNC
async def test_persist_drops_a_commentary_brief_and_keeps_the_news():
    if not await _db_reachable():
        pytest.skip("no database")
    eid = await _event()
    try:
        await briefs.persist_briefs(eid, {"markets": {"text": META, "points": ["x"]},
                                          "reader": {"text": NEWS, "points": []},
                                          "cyber": {"text": TONE_ONLY, "points": ["Watch the deal value"]}})
        assert await _stored(eid) == {"reader": NEWS}
        assert "cyber" not in await _stored_points(eid)  # no points without their brief
        await briefs.persist_briefs(eid, {"reader": MAHINDRA})
        assert await _stored(eid) == {"reader": MAHINDRA_KEPT}
    finally:
        await _drop(eid)


@ASYNC
async def test_a_generated_commentary_brief_is_never_returned(monkeypatch):
    """The API serves what generate_briefs returns before persisting it, so the
    drop has to happen here too, not only at the store."""
    if not await _db_reachable():
        pytest.skip("no database")
    eid = await _event()

    async def _chat(**kw):
        return LensBriefs.model_validate({"reader": {"text": MAHINDRA}, "markets": {"text": META},
                                          "cyber": {"text": TONE_ONLY}})

    monkeypatch.setattr(briefs, "structured_chat", _chat)
    try:
        out = await briefs.generate_briefs(eid, ["reader", "markets", "cyber"])
        assert set(out) == {"reader"}
        assert out["reader"]["text"] == MAHINDRA_KEPT
    finally:
        await _drop(eid)


@ASYNC
async def test_the_repair_dry_run_writes_nothing_and_apply_cuts_and_journals(tmp_path):
    if not await _db_reachable():
        pytest.skip("no database")
    from tools.repair_tone_briefs import run

    eid = await _event()
    journal, review = tmp_path / "j.jsonl", tmp_path / "cuts.tsv"
    old = {"lens_briefs": {"reader": MAHINDRA, "cyber": TONE_ONLY},
           "lens_points": {"reader": ["Coverage is uniformly positive", "Q3 margins"], "cyber": ["Watch the deal"]}}
    try:
        async with session_scope() as s:
            await s.execute(text("UPDATE events SET projection = CAST(:p AS jsonb) WHERE id = :i"),
                            {"i": str(eid), "p": json.dumps(old)})
        await run(write=False, journal=journal, review=review)
        assert await _stored(eid) == old["lens_briefs"]
        assert not journal.exists()
        assert f"{eid}\tcyber\t{TONE_ONLY}" in review.read_text()
        await run(write=True, journal=journal, review=review)
        assert await _stored(eid) == {"reader": MAHINDRA_KEPT}
        assert await _stored_points(eid) == {"reader": ["Q3 margins"]}
        logged = [json.loads(line) for line in journal.read_text().splitlines()]
        assert {"id": str(eid), **old} in logged
    finally:
        await _drop(eid)
