"""What the fetched article page says about itself (articles.meta).

The page is untrusted: page_meta keeps only what it found, bounded, and a
failure in it must never cost the article its text.
"""

import json
from types import SimpleNamespace

import pytest

from enrichment import fulltext
from enrichment.fulltext import page_meta

URL = "https://www.news.test/story/1"
NO_DOC = SimpleNamespace(author=None, date=None)


def _page(head: str = "", body: str = "") -> str:
    return f"<html><head>{head}</head><body>{body}</body></html>"


def _ld(obj: str) -> str:
    return f'<script type="application/ld+json">{obj}</script>'


def _links(body: str) -> list[str]:
    return (page_meta(_page(body=body), URL, NO_DOC) or {}).get("links", [])


# ── canonical ──────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("head", "want"),
    [
        ('<link rel="canonical" href="/story/1-canon"><meta property="og:url" content="https://x.test/og">',
         "https://www.news.test/story/1-canon"),
        ('<meta property="og:url" content="https://news.test/og">', "https://news.test/og"),
        ('<link rel="Canonical" href="https://news.test/c">', "https://news.test/c"),
        ('<link rel="canonical alternate" href="https://news.test/c">', "https://news.test/c"),
        ('<link rel="canonical" href="https://u:p@news.test/c"><meta property="og:url" content="https://news.test/og">',
         "https://news.test/og"),
    ],
    ids=["link-rel", "og-fallback", "rel-case", "rel-tokens", "userinfo-refused"],
)
def test_the_canonical_url(head, want):
    assert page_meta(_page(head), URL, NO_DOC) == {"canonical_url": want}


def test_canonical_is_absent_when_the_page_declares_none_even_though_a_url_was_passed():
    meta = page_meta(_page(body="<p>hello</p>"), URL, SimpleNamespace(author=None, date=None, url=URL))

    assert meta is None


# ── dates ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("head", "doc_date", "want"),
    [
        ('<meta property="article:published_time" content="2026-12-01T10:00:00+05:30">'
         '<meta property="og:updated_time" content="2026-12-02T09:00:00+05:30">'
         + _ld('{"datePublished": "2026-11-30", "dateModified": "2026-11-31"}'),
         "2026-01-01", {"published": "2026-12-01T10:00:00+05:30", "modified": "2026-12-02T09:00:00+05:30"}),
        (_ld('{"datePublished": "2026-11-30"}'), "2026-01-01", {"published": "2026-11-30"}),
        ("", "2026-01-01", {"published": "2026-01-01"}),
        (_ld('{"@graph": [{"@type": "WebPage"}, {"datePublished": "G-PUB"}]}') + _ld('[{"dateModified": "L-MOD"}]'),
         None, {"published": "G-PUB", "modified": "L-MOD"}),
        (_ld('{"datePublished": "2026-11-30",,,') + _ld('{"datePublished": "VALID"}'), None, {"published": "VALID"}),
    ],
    ids=["meta-over-ld-over-doc", "ld-over-doc", "doc-last", "graph-and-list", "broken-block-skipped"],
)
def test_the_dates(head, doc_date, want):
    assert page_meta(_page(head), URL, SimpleNamespace(author=None, date=doc_date)) == want


# ── links ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("body", "want"),
    [
        ('<nav><a href="https://share.test/x">s</a></nav><article><a href="https://pib.test/r">P</a></article>',
         ["https://pib.test/r"]),
        ('<a href="https://nav.test/">nav</a><main><a href="https://pib.test/r">P</a></main>', ["https://pib.test/r"]),
        ('<div><a href="https://pib.test/r">PIB</a></div>', []),
        ('<article><a href="/other">rel</a><a href="https://news.test/a">bare</a>'
         '<a href="https://WWW.News.test/b">www</a><a href="https://news.test./d">dot</a>'
         '<a href="https://pib.test/r">PIB</a></article>', ["https://pib.test/r"]),
        ('<article><a href="//pib.test/r?id=9">r</a></article>', ["https://pib.test/r?id=9"]),
        ('<article><a href="mailto:a@b.test">m</a><a href="javascript:alert(1)">j</a><a href="tel:123">t</a></article>',
         []),
        ('<article><a href="https://pib.gov.in/Press.aspx?PRID=123#top">a</a><a href="https://b.test/">b</a>'
         '<a href="https://pib.gov.in/Press.aspx?PRID=123">again</a></article>',
         ["https://pib.gov.in/Press.aspx?PRID=123", "https://b.test/"]),
        (f'<article><a href="https://pib.test/{"x" * 600}">long</a><a href="https://pib.test/ok">ok</a></article>',
         ["https://pib.test/ok"]),
        ('<article><a href="https://user:pw@pib.test/r">u</a><a href="https://pib.test/ok">ok</a></article>',
         ["https://pib.test/ok"]),
        ('<article><article><a href="https://pib.test/r">r</a></article></article>'
         '<article><a href="https://second.test/">2</a></article>', ["https://pib.test/r"]),
    ],
    ids=["article-only", "main-fallback", "neither", "same-host-variants", "scheme-relative", "non-http",
         "fragment-and-dedupe", "over-long", "userinfo", "first-article-once"],
)
def test_the_article_links(body, want):
    assert _links(body) == want


def test_links_are_capped_at_forty():
    body = "<article>" + "".join(f'<a href="https://o{i}.test/">{i}</a>' for i in range(60)) + "</article>"

    links = _links(body)

    assert len(links) == 40 and links[0] == "https://o0.test/"


def test_fifty_thousand_distinct_links_return_the_first_forty():
    body = "<article>" + "".join(f'<a href="https://o{i}.test/">{i}</a>' for i in range(50_000)) + "</article>"

    links = _links(body)

    assert links == [f"https://o{i}.test/" for i in range(40)]


# ── author, emptiness, unstorable characters ──────────────────────────────


def test_author_is_stripped_and_capped_at_200():
    meta = page_meta(_page(), URL, SimpleNamespace(author="  " + "A" * 300 + " ", date=None))

    assert meta == {"author": "A" * 200}


def test_a_page_with_nothing_gives_none():
    assert page_meta(_page(), URL, NO_DOC) is None


@pytest.mark.asyncio
@pytest.mark.parametrize("page", ["", "   "])
async def test_an_empty_page_gives_none_through_the_wrapper(page):
    assert await fulltext._page_meta_or_none(page, URL, NO_DOC) is None


@pytest.mark.asyncio
@pytest.mark.parametrize("published", [r"2026\u0000x", r"2026\ud800x"], ids=["nul", "lone-surrogate"])
async def test_unstorable_characters_never_reach_the_meta(published):
    page = _page(_ld(f'{{"datePublished": "{published}"}}'))

    meta = await fulltext._page_meta_or_none(page, URL, NO_DOC)

    assert meta == {"published": "2026x"}
    assert b"\\u0000" not in json.dumps(meta, ensure_ascii=False).encode("utf-8")  # raises on a lone surrogate


def test_hostile_markup_does_not_raise():
    html = "<html><article><div><p><a href='https://o.test/'" + " x" * 500_000 + "><b><i><article><<<>>>"

    assert page_meta(html, URL, NO_DOC) in (None, {"links": ["https://o.test/"]})


# ── wiring: page_meta never costs the article its text ─────────────────────

STORY = "The minister said the state would double its outlay on rural roads this year. " * 8


class _Resp:
    text = _page('<link rel="canonical" href="https://news.test/c">', f"<article><p>{STORY}</p></article>")
    url = URL

    def raise_for_status(self) -> None:
        return None


class _Client:
    def __init__(self, *a, **kw) -> None:
        pass

    async def __aenter__(self) -> "_Client":
        return self

    async def __aexit__(self, *a) -> bool:
        return False

    async def get(self, url: str) -> _Resp:
        return _Resp()


def _doc(*a, **kw) -> SimpleNamespace:
    return SimpleNamespace(text=STORY, image=None, author=None, date=None)


@pytest.mark.asyncio
async def test_a_direct_fetch_returns_the_page_meta(monkeypatch):
    monkeypatch.setattr(fulltext.httpx, "AsyncClient", _Client)
    monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", _doc)

    text, tier, _image, meta = await fulltext.retrieve_fulltext(URL, None)

    assert (text, tier, meta) == (STORY, "direct", {"canonical_url": "https://news.test/c"})


@pytest.mark.asyncio
async def test_page_meta_raising_keeps_the_article_text(monkeypatch):
    def _boom(*a, **kw):
        raise ValueError("hostile page")

    monkeypatch.setattr(fulltext.httpx, "AsyncClient", _Client)
    monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", _doc)
    monkeypatch.setattr(fulltext, "page_meta", _boom)

    text, tier, _image, meta = await fulltext.retrieve_fulltext(URL, None)

    assert (text, tier, meta) == (STORY, "direct", None)


@pytest.mark.asyncio
async def test_the_body_tier_carries_no_meta():
    _text, tier, _image, meta = await fulltext.retrieve_fulltext(URL, "x" * 2000)

    assert (tier, meta) == ("body", None)


@pytest.mark.asyncio
async def test_a_page_over_the_meta_cap_keeps_its_text_without_meta(monkeypatch):
    monkeypatch.setattr(fulltext.httpx, "AsyncClient", _Client)
    monkeypatch.setattr(fulltext.trafilatura, "bare_extraction", _doc)
    monkeypatch.setattr(fulltext, "MAX_META_HTML_CHARS", len(_Resp.text) - 1)

    text, tier, _image, meta = await fulltext.retrieve_fulltext(URL, None)

    assert (text, tier, meta) == (STORY, "direct", None)


class _FailingClient(_Client):
    async def get(self, url: str) -> _Resp:
        raise OSError("connection refused")


@pytest.mark.asyncio
@pytest.mark.parametrize(("body", "want"), [("A short summary.", ("A short summary.", "body")), (None, ("", "none"))],
                         ids=["body-after-failed-fetch", "none"])
async def test_the_fallback_tiers_carry_no_meta(monkeypatch, body, want):
    monkeypatch.setattr(fulltext.httpx, "AsyncClient", _FailingClient)

    text, tier, _image, meta = await fulltext.retrieve_fulltext(URL, body)

    assert ((text, tier), meta) == (want, None)
