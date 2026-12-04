"""What the fetched article page says about itself (articles.meta).

The page is untrusted: page_meta keeps only what it found, bounded, and a
failure in it must never cost the article its text.
"""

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


def test_canonical_comes_from_the_link_rel_canonical():
    html = _page('<link rel="canonical" href="/story/1-canon"><meta property="og:url" content="https://x.test/og">')

    meta = page_meta(html, URL, NO_DOC)

    assert meta == {"canonical_url": "https://www.news.test/story/1-canon"}


def test_canonical_falls_back_to_og_url():
    meta = page_meta(_page('<meta property="og:url" content="https://news.test/og">'), URL, NO_DOC)

    assert meta == {"canonical_url": "https://news.test/og"}


def test_canonical_is_absent_when_the_page_declares_none_even_though_a_url_was_passed():
    meta = page_meta(_page(body="<p>hello</p>"), URL, SimpleNamespace(author=None, date=None, url=URL))

    assert meta is None


# ── dates ──────────────────────────────────────────────────────────────────


def test_meta_tags_win_over_json_ld_and_json_ld_over_doc_date():
    head = (
        '<meta property="article:published_time" content="2026-12-01T10:00:00+05:30">'
        '<meta property="og:updated_time" content="2026-12-02T09:00:00+05:30">'
        + _ld('{"datePublished": "2026-11-30", "dateModified": "2026-11-31"}')
    )

    meta = page_meta(_page(head), URL, SimpleNamespace(author=None, date="2026-01-01"))

    assert meta == {"published": "2026-12-01T10:00:00+05:30", "modified": "2026-12-02T09:00:00+05:30"}


def test_json_ld_wins_over_doc_date():
    meta = page_meta(_page(_ld('{"datePublished": "2026-11-30"}')), URL, SimpleNamespace(author=None, date="2026-01-01"))

    assert meta == {"published": "2026-11-30"}


def test_doc_date_is_the_last_resort_for_published():
    meta = page_meta(_page(), URL, SimpleNamespace(author=None, date="2026-01-01"))

    assert meta == {"published": "2026-01-01"}


def test_json_ld_is_found_inside_graph_and_inside_a_top_level_list():
    head = _ld('{"@graph": [{"@type": "WebPage"}, {"datePublished": "G-PUB"}]}') + _ld('[{"dateModified": "L-MOD"}]')

    meta = page_meta(_page(head), URL, NO_DOC)

    assert meta == {"published": "G-PUB", "modified": "L-MOD"}


def test_a_broken_json_ld_block_is_skipped_and_a_later_valid_one_read():
    head = _ld('{"datePublished": "2026-11-30",,,') + _ld('{"datePublished": "VALID"}')

    assert page_meta(_page(head), URL, NO_DOC) == {"published": "VALID"}


# ── links ──────────────────────────────────────────────────────────────────


def test_links_come_only_from_inside_the_article():
    body = '<nav><a href="https://share.test/x">share</a></nav><article><a href="https://pib.test/r">PIB</a></article>'

    assert _links(body) == ["https://pib.test/r"]


def test_main_is_used_when_there_is_no_article():
    body = '<a href="https://nav.test/">nav</a><main><a href="https://pib.test/r">PIB</a></main>'

    assert _links(body) == ["https://pib.test/r"]


def test_no_links_when_the_page_has_neither_article_nor_main():
    assert _links('<div><a href="https://pib.test/r">PIB</a></div>') == []


def test_relative_and_same_host_and_www_variant_links_are_dropped():
    body = (
        '<article><a href="/other">rel</a><a href="https://news.test/a">bare</a>'
        '<a href="https://WWW.News.test/b">www</a><a href="https://pib.test/r">PIB</a></article>'
    )

    assert _links(body) == ["https://pib.test/r"]


def test_a_scheme_relative_href_is_resolved_against_the_page_url():
    assert _links('<article><a href="//pib.test/r?id=9">r</a></article>') == ["https://pib.test/r?id=9"]


def test_non_http_schemes_are_dropped():
    body = '<article><a href="mailto:a@b.test">m</a><a href="javascript:alert(1)">j</a><a href="tel:123">t</a></article>'

    assert _links(body) == []


def test_fragment_is_removed_and_query_kept_and_duplicates_collapse_in_order():
    body = (
        '<article><a href="https://pib.gov.in/Press.aspx?PRID=123#top">a</a>'
        '<a href="https://b.test/">b</a><a href="https://pib.gov.in/Press.aspx?PRID=123">again</a></article>'
    )

    assert _links(body) == ["https://pib.gov.in/Press.aspx?PRID=123", "https://b.test/"]


def test_an_over_long_link_is_dropped():
    body = f'<article><a href="https://pib.test/{"x" * 600}">long</a><a href="https://pib.test/ok">ok</a></article>'

    assert _links(body) == ["https://pib.test/ok"]


def test_links_are_capped_at_forty():
    body = "<article>" + "".join(f'<a href="https://o{i}.test/">{i}</a>' for i in range(60)) + "</article>"

    links = _links(body)

    assert len(links) == 40 and links[0] == "https://o0.test/"


# ── author and emptiness ───────────────────────────────────────────────────


def test_author_is_stripped_and_capped_at_200():
    meta = page_meta(_page(), URL, SimpleNamespace(author="  " + "A" * 300 + " ", date=None))

    assert meta == {"author": "A" * 200}


@pytest.mark.parametrize("html", ["", "   ", _page()])
def test_a_page_with_nothing_gives_none(html):
    assert page_meta(html, URL, NO_DOC) is None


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
