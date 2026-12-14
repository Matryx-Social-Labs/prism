"""PRISM_FETCH_QUALITY (T-029): the page's own schema.org articleBody before
trafilatura's text, and a site's measured furniture lines removed.

Measured 2026-12-14 (task T-029): Inc42 is 97% snippet because trafilatura reads
its course adverts (140 words) while its JSON-LD carries the article (457);
Prajavani's articleBody is HTML-escaped markup; Amar Ujala's text can open with
the page's raw JSON metadata and carries label lines. The fixtures are real pages
cut down: the JSON-LD blocks are verbatim, the furniture strings are the measured
ones.
"""

import json
import time
from pathlib import Path

import pytest
from structlog.testing import capture_logs

from common.config import get_settings
from enrichment import fulltext

FIXTURES = Path(__file__).parent / "fixtures"
PRAJAVANI_URL = "https://www.prajavani.net/news/india-news/microsoft-azure-outage-indigo-flight-operations-restored-4461949"
PRAJAVANI_TITLE = "ಮೈಕ್ರೋಸಾಫ್ಟ್ ಸೇವೆ ಪುನರಾರಂಭ: ಯಥಾಸ್ಥಿತಿಯತ್ತ ಇಂಡಿಗೊ"
PRAJAVANI_PAGE = (FIXTURES / "fetch_quality_prajavani.html").read_text()
# The company's statement, as the page prints it.
PRAJAVANI_QUOTE = (
    "‘ನಮ್ಮ ಸೇವೆಗಳಲ್ಲಿ ವ್ಯತ್ಯಯವಾಗಿದ್ದನ್ನು ಗಮನಿಸಿದ್ದೇವು. ಆದ್ದರಿಂದಲೇ ನಮ್ಮ ತಂಡ ಆದಷ್ಟು ಬೇಗ ಸೇವೆಯನ್ನು ಪುನರಾರಂಭಿಸಿದೆ‘ "
    "ಎಂದು ಕಂಪನಿ ಹೇಳಿದೆ."
)
PRAJAVANI_PROMO = "ಅದೇ ವಿಶ್ವಾಸ, ಮತ್ತಷ್ಟು ವಿಶೇಷ"
PRAJAVANI_APP = "ಪ್ರಜಾವಾಣಿ ಆ್ಯಪ್ ಇಲ್ಲಿದೆ"
# A related story's headline the CMS writes between the articleBody's paragraphs.
PRAJAVANI_RELATED = "ಪಶ್ಚಿಮ ಬಂಗಾಳ ಗಣಿ ಸ್ಫೋಟ"

INC42_URL = "https://inc42.com/buzz/prism-ipo-day-2-subscription/"
INC42_TITLE = "PRISM IPO: Issue Subscribed 61% On Day 2 So Far, Retail Quota Oversubscribed"
INC42_PAGE = (FIXTURES / "fetch_quality_inc42.html").read_text()
INC42_TRAFILATURA = (FIXTURES / "fetch_quality_inc42.txt").read_text()  # its adverts, from the full page

AMARUJALA_URL = "https://www.amarujala.com/india-news/yusuf-pathan-threatens-defamation-suit-against-mahua-moitra-over-alleged-remarks-2026-12-12"
AMARUJALA_TITLE = "महुआ मोइत्रा की बढ़ीं मुश्किलें: यूसुफ पठान ने भेजा नोटिस, माफी के लिए दिया 48 घंटे का वक्त; क्या है मामला?"
AMARUJALA_PAGE = (FIXTURES / "fetch_quality_amarujala.html").read_text()  # JSON-LD, none of it an article
AMARUJALA_TRAFILATURA = (FIXTURES / "fetch_quality_amarujala.txt").read_text()  # stored in production
AMARUJALA_LABELS = {"विस्तार", "सार", "विज्ञापन"}

STORY = "Police said the campus was calm by evening and that examinations had been deferred to next week. " * 6
STORY_TITLE = "Campus calm as examinations deferred"
LISTED = "https://inc42.com/a"  # a host whose JSON-LD is tried first


class _Doc:
    def __init__(self, text: str | None):
        self.text, self.image = text, None


class _Resp:
    def __init__(self, page: str):
        self.text = page

    def raise_for_status(self):
        return None


@pytest.fixture
def serve(monkeypatch):
    """Serve `page`; trafilatura runs for real unless `extracted` stands in for it."""

    def _serve(page: str, mode: str, extracted: str | None = None):
        class _Client:
            def __init__(self, *a, **kw):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, *a):
                return False

            async def get(self, url):
                return _Resp(page)

        monkeypatch.setattr(fulltext.httpx, "AsyncClient", _Client)
        monkeypatch.setattr(get_settings(), "prism_fetch_quality", mode)
        if extracted is not None:
            monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", lambda *a, **kw: _Doc(extracted))

    return _serve


def _ld_page(obj: object) -> str:
    return f'<html><head><script type="application/ld+json">{json.dumps(obj)}</script></head><body></body></html>'


def _without_ld(page: str) -> str:
    head, _, rest = page.partition('<script type="application/ld+json">')
    return head + rest.partition("</script>")[2]


async def _fetch(url: str, title: str, body: str | None = None) -> tuple[str, str]:
    text, tier, _, _ = await fulltext.retrieve_fulltext(url, body, title)
    return text, tier


# ── which text wins ─────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_inc42_json_ld_wins_where_trafilatura_reads_the_adverts(serve):
    serve(INC42_PAGE, "on", INC42_TRAFILATURA)
    with capture_logs() as logs:
        text, tier = await _fetch(INC42_URL, INC42_TITLE)
    [line] = [e for e in logs if e["event"] == "fulltext_fetch_quality"]
    assert (line["log_level"], line["preferred"], line["would_win"]) == ("debug", True, "jsonld")
    assert tier == "direct"
    assert text.startswith("OYO parent PRISM’s initial public offering (IPO) has been subscribed 61%")
    ld_words = len(json.loads(INC42_PAGE.partition('ld+json">')[2].partition("</script>")[0])[0]["articleBody"].split())
    assert len(text.split()) >= ld_words > len(INC42_TRAFILATURA.split())


@pytest.mark.asyncio
async def test_prajavani_escaped_markup_comes_out_as_clean_prose(serve):
    """The JSON-LD fallback, where trafilatura found nothing."""
    serve(PRAJAVANI_PAGE, "on", "")
    text, tier = await _fetch(PRAJAVANI_URL, PRAJAVANI_TITLE)
    assert tier == "direct"
    assert "<" not in text and "&lt;" not in text and "&amp;" not in text and "&#" not in text
    assert PRAJAVANI_APP not in text and PRAJAVANI_PROMO not in text
    # The related stories between its paragraphs are other articles' headlines.
    assert PRAJAVANI_RELATED not in text
    # Paragraphs keep their breaks, and the quote is the page's, character for character.
    assert PRAJAVANI_QUOTE in text.split("\n")
    assert text.startswith("ನವದೆಹಲಿ: ಮೈಕ್ರೋಸಾಫ್ಟ್ ಅಜೂರ್ ಕ್ಲೌಡ್ ಸೇವೆಯಲ್ಲಿ")


@pytest.mark.asyncio
async def test_prajavani_furniture_leaves_trafilaturas_text(serve):
    serve(_without_ld(PRAJAVANI_PAGE), "on")
    text, tier = await _fetch(PRAJAVANI_URL, PRAJAVANI_TITLE)
    assert tier == "direct"
    assert PRAJAVANI_PROMO not in text and PRAJAVANI_APP not in text
    assert PRAJAVANI_QUOTE in text.split("\n")


@pytest.mark.asyncio
async def test_amarujala_without_json_ld_loses_its_metadata_blob_and_labels(serve):
    serve(AMARUJALA_PAGE, "on", AMARUJALA_TRAFILATURA)
    text, tier = await _fetch(AMARUJALA_URL, AMARUJALA_TITLE)
    lines = [ln.strip() for ln in text.split("\n")]
    assert tier == "direct"
    assert not text.lstrip().startswith("{") and '"_id"' not in text
    assert AMARUJALA_TITLE not in lines  # the headline repeated under the blob
    assert "Sat, 12 Dec 2026 08:52 PM IST" not in lines
    assert not AMARUJALA_LABELS & set(lines)
    assert not any(ln.startswith(("रहें हर खबर से अपडेट", "Get all India News in Hindi")) for ln in lines)
    # A sentence that merely contains सार is the article.
    inner = [ln for ln in AMARUJALA_TRAFILATURA.split("\n") if "सार" in ln and ln.strip() != "सार"]
    assert inner and all(ln in text.split("\n") for ln in inner)
    # Whole lines removed, never a line edited.
    kept = {ln.strip() for ln in AMARUJALA_TRAFILATURA.split("\n")}
    assert all(ln.strip() in kept for ln in text.split("\n"))
    assert text == text.lstrip()  # nothing left of the blob's line breaks


@pytest.mark.asyncio
async def test_a_page_without_json_ld_is_unchanged_from_off(serve):
    serve(_ld_page({"@type": "WebPage", "name": "x"}), "on", STORY)
    on = await _fetch(LISTED, STORY_TITLE)
    serve(_ld_page({"@type": "WebPage", "name": "x"}), "off", STORY)
    assert on == await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")


# ── the JSON-LD text passes the guards trafilatura's text passes ───────────


@pytest.mark.asyncio
async def test_a_teaser_article_body_falls_to_trafilatura(serve):
    teaser = "Police said the campus was calm by evening."
    assert len(teaser) < fulltext.MIN_USEFUL_CHARS
    serve(_ld_page({"@type": "NewsArticle", "articleBody": teaser}), "on", STORY)
    assert await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")


@pytest.mark.asyncio
async def test_an_off_title_article_body_falls_to_trafilatura(serve):
    other = "The finance minister presented the budget in parliament on Tuesday afternoon. " * 8
    serve(_ld_page({"@type": "NewsArticle", "articleBody": other}), "on", STORY)
    assert await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")


@pytest.mark.asyncio
async def test_an_article_body_shorter_than_the_feed_summary_falls_to_trafilatura(serve):
    summary = STORY[:450]
    serve(_ld_page({"@type": "NewsArticle", "articleBody": STORY[:420]}), "on", STORY)
    assert await _fetch(LISTED, STORY_TITLE, summary) == (STORY, "direct")


@pytest.mark.asyncio
@pytest.mark.parametrize("page", [
    '<html><head><script type="application/ld+json">{"@type": "NewsArticle", "articleBody": </script></head></html>',
    _ld_page({"@type": "NewsArticle", "articleBody": ["not", "a", "string"]}),
    _ld_page({"@type": "NewsArticle", "articleBody": {"text": STORY}}),
    _ld_page({"@type": ["NewsArticle"], "articleBody": None}),
    _ld_page({"@type": 7, "articleBody": STORY}),
    _ld_page({"@type": "LiveBlogPosting", "liveBlogUpdate": "not a list"}),
    _ld_page({"@type": "LiveBlogPosting", "liveBlogUpdate": [1, None, {"articleBody": 3}]}),
    _ld_page([1, "x", {"@graph": "nope"}]),
    "",
], ids=["broken-json", "list-body", "dict-body", "null-body", "int-type", "updates-not-a-list", "junk-updates",
        "junk-top-level", "empty-page"])
async def test_malformed_json_ld_never_raises_and_trafilatura_wins(serve, page):
    serve(page, "on", STORY)
    with capture_logs() as logs:
        assert await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")
    # Read as "no article", not caught as a failure.
    assert not [e for e in logs if e["event"] == "fulltext_fetch_quality_failed"]


@pytest.mark.asyncio
async def test_removing_furniture_never_costs_the_text_today_keeps(serve):
    """Stripped below the floor, trafilatura's own text is still stored."""
    extracted = STORY[:300] + "\n" + "\n".join(["विज्ञापन"] * 20)
    serve(_ld_page({"@type": "WebPage"}), "on", extracted)
    assert await _fetch("https://www.amarujala.com/a", STORY_TITLE) == (extracted, "direct")


@pytest.mark.asyncio
async def test_an_article_in_a_graph_with_a_type_list_is_read(serve):
    obj = {"@graph": [{"@type": "WebPage"}, {"@type": ["ReportageNewsArticle"], "articleBody": STORY + "LD."}]}
    serve(_ld_page(obj), "on", "")
    assert await _fetch("https://news.test/a", STORY_TITLE) == ((STORY + "LD.").strip(), "direct")


@pytest.mark.asyncio
async def test_entities_escaped_twice_over_are_resolved(serve):
    """NDTV's articleBody: `&amp;quot;` and `&amp;amp;nbsp;`."""
    body = STORY + "He said &amp;quot;we will reopen&amp;quot; and R&amp;amp;D&amp;amp;nbsp;labs stay shut."
    serve(_ld_page({"@type": "Article", "articleBody": body}), "on", "")
    text, _ = await _fetch("https://news.test/a", STORY_TITLE)
    assert text.endswith('He said "we will reopen" and R&D labs stay shut.')


@pytest.mark.asyncio
async def test_a_live_blog_reads_its_body_then_each_update_in_order(serve):
    obj = {
        "@type": "LiveBlogPosting",
        "articleBody": "Police said the campus was calm by evening.",
        "liveBlogUpdate": [
            {"@type": "BlogPosting", "headline": "Examinations deferred", "articleBody": STORY},
            {"@type": "BlogPosting", "headline": "Students return", "articleBody": "Classes resume on Monday, police said."},
        ],
    }
    serve(_ld_page(obj), "on", "")
    text, tier = await _fetch("https://news.test/live", STORY_TITLE)
    assert tier == "direct"
    assert text.split("\n") == [
        "Police said the campus was calm by evening.", "Examinations deferred", STORY.strip(),
        "Students return", "Classes resume on Monday, police said.",
    ]


# ── modes ───────────────────────────────────────────────────────────────────


def _never(*a, **kw):
    raise AssertionError("PRISM_FETCH_QUALITY=off ran the new path")


@pytest.mark.asyncio
@pytest.mark.parametrize(("page", "url", "title", "extracted"), [
    (PRAJAVANI_PAGE, PRAJAVANI_URL, PRAJAVANI_TITLE, None),
    (AMARUJALA_PAGE, AMARUJALA_URL, AMARUJALA_TITLE, AMARUJALA_TRAFILATURA),
], ids=["prajavani", "amarujala"])
async def test_off_is_todays_text(serve, monkeypatch, page, url, title, extracted):
    serve(page, "off", extracted)
    monkeypatch.setattr(fulltext, "_fetch_quality", _never)
    today = (fulltext.trafilatura.bare_extraction(page, url=url, include_comments=False, with_metadata=True).text
             if extracted is None else extracted)
    with capture_logs() as logs:
        assert await _fetch(url, title) == (today, "direct")
    assert not [e for e in logs if e["event"].startswith("fulltext_fetch_quality")]


@pytest.mark.asyncio
async def test_shadow_stores_todays_text_and_logs_one_line(serve):
    serve(PRAJAVANI_PAGE, "off")
    today = await _fetch(PRAJAVANI_URL, PRAJAVANI_TITLE)
    serve(PRAJAVANI_PAGE, "on")
    new, _ = await _fetch(PRAJAVANI_URL, PRAJAVANI_TITLE)
    serve(PRAJAVANI_PAGE, "shadow")
    with capture_logs() as logs:
        assert await _fetch(PRAJAVANI_URL, PRAJAVANI_TITLE) == today
    lines = [e for e in logs if e["event"] == "fulltext_fetch_quality"]
    assert len(lines) == 1
    line = lines[0]
    assert line["log_level"] == "info"
    assert {k: line[k] for k in ("host", "mode", "would_win")} == {
        "host": "prajavani.net", "mode": "shadow", "would_win": "trafilatura"}
    assert line["preferred"] is False and line["url"] == PRAJAVANI_URL
    assert line["ld_chars"] > 0 and line["trafilatura_chars"] == len(today[0])
    assert line["stripped_chars"] == len(today[0]) - len(new) > 0  # the promo and app lines
    assert new != today[0]


@pytest.mark.asyncio
async def test_shadow_reports_trafilatura_and_none(serve):
    serve(_ld_page({"@type": "NewsArticle", "articleBody": "too short"}), "shadow", STORY)
    with capture_logs() as logs:
        assert await _fetch("https://news.test/a", STORY_TITLE) == (STORY, "direct")
    serve(_ld_page({"@type": "WebPage"}), "shadow", "")
    with capture_logs() as more:
        assert await _fetch("https://news.test/a", STORY_TITLE, "the feed summary") == ("the feed summary", "body")
    seen = [(e["would_win"], e["preferred"]) for e in logs + more if e["event"] == "fulltext_fetch_quality"]
    assert seen == [("trafilatura", False), ("none", False)]


@pytest.mark.asyncio
async def test_a_failure_in_the_new_path_keeps_todays_text(serve, monkeypatch):
    serve(PRAJAVANI_PAGE, "on", STORY)
    monkeypatch.setattr(fulltext, "_fetch_quality", lambda *a, **kw: 1 / 0)
    with capture_logs() as logs:
        assert await _fetch(PRAJAVANI_URL, "Campus calm as examinations deferred") == (STORY, "direct")
    assert [e["event"] for e in logs if e["log_level"] == "warning"] == ["fulltext_fetch_quality_failed"]


# ── a host not measured: trafilatura first, the JSON-LD only in its place ──


@pytest.mark.asyncio
async def test_an_unmeasured_host_keeps_trafilaturas_good_text_over_a_longer_article_body(serve):
    longer = STORY * 2 + "ALSO READ | Another story's headline"
    serve(_ld_page({"@type": "NewsArticle", "articleBody": longer}), "shadow", STORY)
    with capture_logs() as logs:
        assert await _fetch("https://www.ndtv.com/a", STORY_TITLE) == (STORY, "direct")
    serve(_ld_page({"@type": "NewsArticle", "articleBody": longer}), "on", STORY)
    assert await _fetch("https://www.ndtv.com/a", STORY_TITLE) == (STORY, "direct")
    [line] = [e for e in logs if e["event"] == "fulltext_fetch_quality"]
    assert (line["preferred"], line["would_win"], line["ld_chars"]) == (False, "trafilatura", len(longer))


@pytest.mark.asyncio
async def test_an_unmeasured_host_gets_the_article_body_where_trafilatura_fails_the_guards(serve):
    adverts = "Learn from India's top founders through expert-led sessions and mentorship. " * 8
    serve(_ld_page({"@type": "NewsArticle", "articleBody": STORY}), "on", adverts)
    with capture_logs() as logs:
        assert await _fetch("https://www.ndtv.com/a", STORY_TITLE) == (STORY.strip(), "direct")
    [line] = [e for e in logs if e["event"] == "fulltext_fetch_quality"]
    assert (line["preferred"], line["would_win"]) == (False, "jsonld")


AAJTAK_URL = "https://www.aajtak.in/india/rajasthan/story/rajasthan-assembly-ucc-bill-passed"
AAJTAK_TITLE = "राजस्थान विधानसभा में UCC बिल पास, शादी से लेकर लिव-इन रिलेशनशिप और संपत्ति के बंटवारे तक होंगे नए प्रावधान"
AAJTAK_PAGE = (FIXTURES / "fetch_quality_aajtak.html").read_text()
AAJTAK_LAST = "इस तरह यह विधेयक व्यक्तिगत और पारिवारिक जीवन से जुड़े कई अहम पहलुओं को कवर करता है."


@pytest.mark.asyncio
async def test_aaj_taks_article_body_loses_its_end_marker_and_what_follows(serve):
    serve(AAJTAK_PAGE, "on", "")  # trafilatura found nothing: the JSON-LD is used
    text, tier = await _fetch(AAJTAK_URL, AAJTAK_TITLE)
    assert tier == "direct"
    assert text.endswith(AAJTAK_LAST)
    assert "समाप्त" not in text and "ये भी देखें" not in text


# ── review fixes ────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_an_unclosed_tag_run_in_an_article_body_is_read_in_linear_time(serve):
    """`<a <a <a …` with no `>`: the tag pattern scanned to the end from every `<`."""
    serve(_ld_page({"@type": "NewsArticle", "articleBody": "<a " * 20000}), "on", STORY)
    started = time.monotonic()
    assert await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")
    assert time.monotonic() - started < 2


@pytest.mark.asyncio
async def test_an_article_body_over_the_cap_is_ignored(serve):
    huge = STORY * (fulltext._LD_MAX_CHARS // len(STORY) + 1)
    serve(_ld_page({"@type": "NewsArticle", "articleBody": huge}), "on", STORY)
    assert await _fetch(LISTED, STORY_TITLE) == (STORY, "direct")


@pytest.mark.parametrize(("body", "want"), [
    ("Intro <b>bold</b> tail<br>more<br>", "Intro bold tail\nmore"),
    ("He said<br>hello<br>world", "He said\nhello\nworld"),
    ("<p>One <i>two</i></p>loose three<p>four</p><!-- a comment --><style>p { color: red }</style>",
     "One two\nloose three\nfour"),
])
def test_an_html_body_keeps_every_word_in_order(body, want):
    assert fulltext._ld_body(_ld_page({"@type": "NewsArticle", "articleBody": body}), "news.test") == want


def test_only_prajavani_drops_the_loose_text_between_its_paragraphs():
    page = _ld_page({"@type": "NewsArticle", "articleBody": "<p>One</p>.Related headline.<p>Two</p>"})
    assert fulltext._ld_body(page, "prajavani.net") == "One\nTwo"
    assert fulltext._ld_body(page, "news.test") == "One\n.Related headline.\nTwo"


@pytest.mark.asyncio
async def test_a_deeply_nested_block_does_not_hide_the_article_after_it(serve):
    page = ('<html><head><script type="application/ld+json">' + "[" * 100000 + "</script>"
            + _ld_page({"@type": "NewsArticle", "articleBody": STORY + "LD."})[12:])
    serve(page, "on", "")
    assert await _fetch(LISTED, STORY_TITLE) == ((STORY + "LD.").strip(), "direct")


@pytest.mark.asyncio
async def test_an_object_whose_cleaning_fails_is_skipped_for_the_next(serve, monkeypatch):
    clean = fulltext._ld_clean

    def flaky(value, site):
        if value == "BAD":
            raise lxml_error("broken fragment")
        return clean(value, site)

    from lxml.etree import ParserError as lxml_error
    monkeypatch.setattr(fulltext, "_ld_clean", flaky)
    objs = [{"@type": "NewsArticle", "articleBody": "BAD"}, {"@type": "NewsArticle", "articleBody": STORY + "LD."}]
    serve(_ld_page(objs), "on", "")
    with capture_logs() as logs:
        assert await _fetch(LISTED, STORY_TITLE) == ((STORY + "LD.").strip(), "direct")
    assert not [e for e in logs if e["event"] == "fulltext_fetch_quality_failed"]


@pytest.mark.asyncio
async def test_on_skips_the_json_ld_parse_where_todays_text_is_kept(serve, monkeypatch):
    def boom(*a, **kw):
        raise AssertionError("parsed JSON-LD it cannot use")

    monkeypatch.setattr(fulltext, "_ld_body", boom)
    serve(_ld_page({"@type": "NewsArticle", "articleBody": STORY * 2}), "on", STORY)
    with capture_logs() as logs:
        assert await _fetch("https://www.ndtv.com/a", STORY_TITLE) == (STORY, "direct")
    assert not [e for e in logs if e["event"] == "fulltext_fetch_quality_failed"]


@pytest.mark.parametrize("plain", ["a&notation", "?x=1&copy=2", "R&D", "AT&T &amp"])
def test_only_semicolon_terminated_entities_are_resolved(plain):
    assert fulltext._ld_clean(plain, "news.test") == plain


def test_a_body_escaped_four_times_comes_out_clean():
    body = "<p>One &amp; two</p><p>three</p>"
    for _ in range(4):
        body = body.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    assert fulltext._ld_clean(body, "news.test") == "One & two\nthree"


@pytest.mark.asyncio
@pytest.mark.parametrize("mode", ["on", "shadow"])
async def test_the_repair_tools_call_without_title_or_summary_works(serve, mode):
    """tools/repair.py calls retrieve_fulltext(url, None)."""
    serve(PRAJAVANI_PAGE, mode)
    text, tier, _, _ = await fulltext.retrieve_fulltext(PRAJAVANI_URL, None)
    assert tier == "direct" and PRAJAVANI_QUOTE in text.split("\n") and "&lt;" not in text


@pytest.mark.parametrize(("host", "site"), [
    ("m.amarujala.com", "amarujala.com"),
    ("kannada.prajavani.net", "prajavani.net"),
    ("hindi.aajtak.in", "aajtak.in"),
    ("notprajavani.net", "notprajavani.net"),
    ("amarujala.com.evil.test", "amarujala.com.evil.test"),
])
def test_a_rule_host_matches_itself_and_its_subdomains_only(host, site):
    assert fulltext._site(host) == site


def test_a_subdomain_gets_its_sites_furniture_rule_and_a_lookalike_does_not():
    text = "विज्ञापन\nThe article."
    assert fulltext._strip_furniture(text, fulltext._site("m.amarujala.com")) == "The article."
    assert fulltext._strip_furniture(text, fulltext._site("notamarujala.com")) == text


def test_another_hosts_text_opening_with_a_json_line_is_untouched():
    text = '{"_id":"x","slug":"y","title_hn":"T"}\nT\nThe article.'
    assert fulltext._strip_furniture(text, fulltext._site("news.test")) == text
    assert fulltext._strip_furniture(text, "amarujala.com") == "The article."


# ── Amar Ujala and Prajavani: trafilatura's text first ─────────────────────
# Their JSON-LD drops what trafilatura keeps (saved pages 04, 2026-12-14).

AMARUJALA_04_URL = "https://www.amarujala.com/india-news/suvendu-adhikari-swings-action-following-coal-mine-explosion-two-arrested-far-search-underway-for-five-others-2026-12-14"
AMARUJALA_04_TITLE = "पश्चिम बंगाल: कोयला खदान हादसे में अबतक दो गिरफ्तार, पांच की तलाश जारी, शुभेंदु अधिकारी ने क्या बताया?"
AMARUJALA_04_PAGE = (FIXTURES / "fetch_quality_amarujala_04.html").read_text()
AMARUJALA_04_TRAFILATURA = (FIXTURES / "fetch_quality_amarujala_04.txt").read_text()
PRAJAVANI_04_URL = "https://www.prajavani.net/news/world-news/nithya-raman-sworn-in-as-los-angeles-mayor-4461936"
PRAJAVANI_04_TITLE = "ಏಂಜಲೀಸ್ ಮೇಯರ್ ನಿತ್ಯಾ ರಾಮನ್ ಪ್ರಮಾಣವಚನ: ವೇದ ಮಂತ್ರ ಪಠಣ, ಗಣೇಶನ ಪ್ರಾರ್ಥನೆ"
PRAJAVANI_04_PAGE = (FIXTURES / "fetch_quality_prajavani_04.html").read_text()
PRAJAVANI_04_TRAFILATURA = (FIXTURES / "fetch_quality_prajavani_04.txt").read_text()


def _line_starting(text: str, start: str) -> str:
    return next(ln.strip() for ln in text.split("\n") if ln.strip().startswith(start))


@pytest.mark.asyncio
async def test_amarujalas_summary_survives_on_where_its_json_ld_drops_it(serve):
    summary = _line_starting(AMARUJALA_04_TRAFILATURA, "पश्चिम बंगाल के पश्चिम बर्धमान जिले की कोयला खदान में विस्फोट")
    assert "शुभेंदु अधिकारी" in summary and summary not in fulltext._ld_body(AMARUJALA_04_PAGE, "amarujala.com")
    serve(AMARUJALA_04_PAGE, "on", AMARUJALA_04_TRAFILATURA)
    text, tier = await _fetch(AMARUJALA_04_URL, AMARUJALA_04_TITLE)
    lines = {ln.strip() for ln in text.split("\n")}
    assert tier == "direct" and summary in lines
    assert '"_id"' not in text and not AMARUJALA_LABELS & lines


@pytest.mark.asyncio
async def test_prajavanis_embedded_tweet_survives_on_where_its_json_ld_drops_it(serve):
    tweet = _line_starting(PRAJAVANI_04_TRAFILATURA, "“My parents brought me to America from India when I was six.")
    assert tweet not in fulltext._ld_body(PRAJAVANI_04_PAGE, "prajavani.net")
    serve(PRAJAVANI_04_PAGE, "on", PRAJAVANI_04_TRAFILATURA)
    text, tier = await _fetch(PRAJAVANI_04_URL, PRAJAVANI_04_TITLE)
    assert tier == "direct" and tweet in text.split("\n")
    assert PRAJAVANI_APP not in text and PRAJAVANI_PROMO not in text


@pytest.mark.asyncio
async def test_amarujalas_json_ld_is_the_clean_fallback_where_trafilatura_fails(serve):
    serve(AMARUJALA_04_PAGE, "on", "")
    text, tier = await _fetch(AMARUJALA_04_URL, AMARUJALA_04_TITLE)
    assert tier == "direct" and text == fulltext._ld_body(AMARUJALA_04_PAGE, "amarujala.com")
    assert "<" not in text and "&" not in text and '"_id"' not in text


def test_prajavanis_loose_text_rule_skips_comments():
    page = _ld_page({"@type": "NewsArticle", "articleBody": "<p>One</p><!-- related: X --><p>Two</p>"})
    assert fulltext._ld_body(page, "prajavani.net") == "One\nTwo"
