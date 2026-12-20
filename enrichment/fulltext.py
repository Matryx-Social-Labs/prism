"""Full-text retrieval: a feed that carries the whole article is used as-is
(tier "body"); otherwise the page is fetched and cleaned with trafilatura (tier
"direct"), and the feed's summary is the fallback.
"""

import asyncio
import html
import json
import re
import statistics
from urllib.parse import urldefrag, urljoin, urlsplit

import httpx
import lxml.html
import trafilatura
from trafilatura.utils import sanitize

from common.config import get_settings
from common.imagehash import public_transport, refuse_non_public
from common.llm import pg_safe
from common.logging import get_logger
from common.text import title_share
from ingestion.rss import USER_AGENT

logger = get_logger(__name__)

MIN_USEFUL_CHARS = 400
# A feed body this long is the article; anything shorter is the feed's summary
# and the page is fetched. The old floor was MIN_USEFUL_CHARS, and a summary
# clears 400: measured 2026-09-29 over 8 days, ~1,250 articles were enriched
# from a 400-1,500-character summary without a fetch — Times of India's run
# 400-460 (66 words) while the worker fetches the same pages at 635-984 words.
# Feeds that do carry the text (Sambad, Dainik Bhaskar, ET, Entrackr, RBI)
# average 1,700-4,000.
FULL_BODY_CHARS = 1500

# A fetched page is the article only if it is about the article's headline.
# Measured on 24,287 direct-tier articles (production, 30 days to 2026-09-27):
# below 15% of the title's content words, 75 pages were refused and nearly all
# were the wrong text — IE author bios, an embedded tweet in place of a Kannada
# story, a paywall notice, an app-download footer, a sidebar. The handful of
# real stories caught fall back to the feed's own description, not to nothing.
MIN_TITLE_SHARE = 0.15
# A page whose opening repeats another URL's on the same site is boilerplate
# unless that opening is about this headline (enrichment/consumer.py). A lead
# restates its headline; a byline bio or a site's navigation does not. Measured
# on the same set: 43 of 46 repeated bios and navigation pages open at <= 0.25 of
# their title, while the same story re-filed under a second URL mostly opens at
# >= 0.3 — the 3 of ~25 re-files below it fall back to the feed body.
HEAD_CHARS = 500
MIN_HEAD_SHARE = 0.3


# A page of OTHER stories' headlines. Aaj Tak's short-video pages extract as the
# story's own headline followed by the next videos' — the off-title guard passes
# them, since the story's headline is in the list — and 26 of them embedded
# together into one record of unrelated stories (2026-09-28). The shape:
# many headline-length lines that almost never end a sentence. Lines under
# three words ("Advertisement", "Swipe", "Live") are filler and not counted, so
# the rule does not depend on them. Measured on 25,287 production pages (30
# days): it flags all 72 short-video pages and 10 others (live blogs, a trains
# list, appointment lists), none of them an ordinary story.
HEADLINE_LIST_MIN_LINES = 12
HEADLINE_LIST_MIN_LINE_WORDS = 3
HEADLINE_LIST_WORDS = (6, 16)  # median words per line
HEADLINE_LIST_MAX_ENDED = 0.1  # share of lines that end a sentence
_SENTENCE_END = re.compile(r"[.।॥:;\"”’)]\s*$")


def is_headline_list(text: str) -> bool:
    lines = [ln.strip() for ln in text.splitlines() if len(ln.split()) >= HEADLINE_LIST_MIN_LINE_WORDS]
    if len(lines) < HEADLINE_LIST_MIN_LINES:
        return False
    low, high = HEADLINE_LIST_WORDS
    ended = sum(bool(_SENTENCE_END.search(ln)) for ln in lines) / len(lines)
    return low <= statistics.median(len(ln.split()) for ln in lines) <= high and ended <= HEADLINE_LIST_MAX_ENDED


def off_title(title: str | None, text: str) -> float | None:
    """The title share when the text is too far off the headline to be its
    article, else None."""
    share = title_share(title or "", text)
    return share if share is not None and share < MIN_TITLE_SHARE else None


# Named HTML tags only — NOT "anything in angle brackets". Articles legitimately
# contain the latter: a security piece describing `/proc/<pid>/root` is prose, and
# a looser pattern would quietly eat it. Every name below is a real HTML element,
# so a false positive needs an article that says "</div>" on purpose.
_HTML_TAG = re.compile(
    r"</?(?:p|div|span|a|em|strong|b|i|u|br|hr|ul|ol|li|h[1-6]|img|figure|figcaption"
    r"|blockquote|table|thead|tbody|tr|td|th|section|article|header|footer|nav|aside"
    r"|iframe|script|style|picture|source|video|audio|small|sup|sub|pre|code)"
    r"(?:\s[^>]*)?/?>",
    re.IGNORECASE,
)


def _markup_leaked(text: str) -> bool:
    """Two or more real HTML tags. One could be a stray literal; two is a document.

    Searched only up to the last ">", which no tag can end after: past it, the
    pattern scanned to the end of the text from every "<" ("<a <a <a …", 60,000
    characters, took 8 s).
    """
    return len(_HTML_TAG.findall(text, 0, text.rfind(">") + 1)) >= 2


def _demarkup(text: str, url: str | None) -> str:
    """Recover prose from an extraction that came back as markup.

    trafilatura is asked TWICE on purpose. Some sites carry the article body
    inside a JSON payload as an escaped HTML string, and the first pass returns
    that string as if it were text — tags, app-download footer and all. Feeding it
    back in treats it as the document it actually is, which drops the boilerplate
    a tag-strip would leave behind as bare anchor text.

    Falling back to stripping rather than to the original: if the second pass
    cannot parse the fragment, tags in the text are still worse than no tags. The
    text reaching here feeds the extractor's prompt, the embeddings, AND the
    verbatim quote gate, so markup is not cosmetic — a quote is checked for an
    exact match against this string.
    """
    try:
        again = trafilatura.extract(text, url=url, include_comments=False)
    except Exception:
        again = None
    if again and len(again) >= MIN_USEFUL_CHARS and not _markup_leaked(again):
        return again
    return html.unescape(_HTML_TAG.sub(" ", text)).strip()


# What the fetched page says about itself (articles.meta). The page is
# untrusted, so every value is bounded; nothing reads this yet and it is never
# served to readers.
MAX_META_HTML_CHARS = 5_000_000
MAX_CANONICAL_CHARS = 2000
MAX_DATE_CHARS = 64
MAX_AUTHOR_CHARS = 200
MAX_LINK_CHARS = 500
MAX_LINKS = 40
_UTF8_HTML = lxml.html.HTMLParser(encoding="utf-8")


def _host(u: str) -> str:
    return (urlsplit(u).hostname or "").lower().rstrip(".").removeprefix("www.")


def _http_url(href: str, base: str, limit: int) -> str | None:
    """`href` resolved against `base`, if it is http(s), carries no userinfo
    (user:pass@) and is at most `limit` chars."""
    try:
        resolved = urljoin(base, href.strip())
        parts = urlsplit(resolved)
    except ValueError:  # a malformed IPv6 host, say
        return None
    ok = parts.scheme in ("http", "https") and "@" not in parts.netloc and len(resolved) <= limit
    return resolved if ok else None


def _first_date(*candidates: object) -> str | None:
    """The first non-empty string, exactly as the page gave it."""
    return next((c for c in candidates if isinstance(c, str) and c.strip() and len(c) <= MAX_DATE_CHARS), None)


def _ld_objects(root) -> list[dict]:
    """Every JSON-LD object: top level, each list item, each @graph item."""
    objects = []
    for script in root.xpath('//script[contains(@type, "ld+json")]'):
        try:
            data = json.loads(script.text or "")
        except (ValueError, RecursionError):
            continue  # publishers ship broken JSON-LD; very deep nesting exhausts the parser
        items = [i for i in (data if isinstance(data, list) else [data]) if isinstance(i, dict)]
        objects += items + [g for i in items if isinstance(i.get("@graph"), list) for g in i["@graph"] if isinstance(g, dict)]
    return objects


def _article_links(root, url: str) -> list[str]:
    """Outbound links inside the article (the first <article>, else the first
    <main>; never page-wide). Linear and stops at MAX_LINKS: nested <article>
    elements would otherwise re-yield every link."""
    scope = root.xpath("(//article)[1]") or root.xpath("(//main)[1]")
    page_host, links = _host(url), {}
    for anchor in scope[0].iter("a") if scope else ():
        link = _http_url(anchor.get("href") or "", url, MAX_LINK_CHARS)
        link = urldefrag(link).url if link else None
        if link and _host(link) != page_host:
            links[link] = None
            if len(links) == MAX_LINKS:
                break
    return list(links)


_CANONICAL = "//link[contains(concat(' ', translate(normalize-space(@rel), 'CANONICAL', 'canonical'), ' '), ' canonical ')]/@href"


def page_meta(page: str, url: str, doc) -> dict | None:
    """The page's canonical URL, dates, author and outbound article links —
    only the keys found, or None. Pure; the caller runs it off the event loop
    and turns a parse failure (an empty page, say) into None.

    The canonical is read from the HTML, not `doc.url`: trafilatura falls back
    to the URL it was given, which would record our request as the page's claim.
    """
    root = lxml.html.fromstring(page.encode("utf-8", "replace"), parser=_UTF8_HTML)

    def tag(attr: str) -> list[str]:
        return root.xpath("//meta[@property=$p or @name=$p]/@content", p=attr)

    canonical = next(
        filter(None, (_http_url(h, url, MAX_CANONICAL_CHARS) for h in root.xpath(_CANONICAL) + tag("og:url"))),
        None,
    )
    ld = _ld_objects(root)
    author = getattr(doc, "author", None)
    meta = {
        "canonical_url": canonical,
        "published": _first_date(*tag("article:published_time"), *(o.get("datePublished") for o in ld),
                                 getattr(doc, "date", None)),
        "modified": _first_date(*tag("article:modified_time"), *tag("og:updated_time"),
                                *(o.get("dateModified") for o in ld)),
        "author": author.strip()[:MAX_AUTHOR_CHARS] if isinstance(author, str) else None,
        "links": _article_links(root, url),
    }
    return {k: v for k, v in meta.items() if v} or None


async def _page_meta_or_none(page: str, url: str, doc) -> dict | None:
    """The article matters more than its metadata: any failure is meta None.
    What Postgres cannot store (NUL, lone surrogates) is removed."""
    if len(page) > MAX_META_HTML_CHARS:
        return None
    try:
        return pg_safe(await asyncio.to_thread(page_meta, page, url, doc))
    except Exception as exc:
        logger.warning("page_meta_failed", url=url, error=repr(exc)[:200])
        return None


# ── PRISM_FETCH_QUALITY (T-029) ─────────────────────────────────────────────
# Measured 2026-12-14 on 12 fetched pages an outlet: Inc42's JSON-LD articleBody
# carries the article (457 words) where trafilatura reads its course adverts
# (140); Prajavani's is HTML-escaped markup with related-story headlines as bare
# text between the paragraphs; NDTV's is escaped twice over.
_LD_ARTICLE = {"NewsArticle", "Article", "ReportageNewsArticle"}
_LD_LIVE = "LiveBlogPosting"
# An article is a few thousand characters; a body this long is not one, and
# parsing it is all cost.
_LD_MAX_CHARS = 200_000
# Entities are resolved only when written in full (&name; &#123; &#x1F;):
# html.unescape alone also reads "a&notation" as "a¬ation". Repeated, up to a
# few times, for a CMS that escaped the body more than once.
_ENTITY = re.compile(r"&(?:[A-Za-z][A-Za-z0-9]*|#[0-9]+|#[xX][0-9A-Fa-f]+);")
_UNESCAPE_PASSES = 5
_BLOCK_TAGS = frozenset({
    "p", "div", "br", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "table", "tr",
    "section", "article", "header", "footer", "figure", "figcaption", "pre",
})
# Hosts whose JSON-LD was measured fuller than trafilatura's text and loses
# nothing it keeps (.context/t029/offline.md, 12 pages each): it is tried first.
# Everywhere else trafilatura's text (without the site's furniture) comes first,
# and the JSON-LD is used only where that text fails the guards (the article
# would otherwise be the feed's snippet): 50 of 59 outlets are unmeasured, and
# NDTV's carries inline "ALSO READ | …" headlines that cannot be cut out safely,
# so it gets no rule and only that place. Not preferred, though cleaner:
# amarujala.com, whose JSON-LD drops the summary paragraph and key points (page
# 04 loses the line citing Shubhendu Adhikari), and prajavani.net, whose
# JSON-LD drops embedded tweets (page 04 loses a Nithya Raman quote).
_LD_PREFERRED = frozenset({
    "inc42.com",  # JSON-LD 12 of 12, median 2,966 chars; trafilatura reads course adverts (886)
})
# Where an articleBody ends: Aaj Tak's "---- End ----" then "ये भी देखें" (see also),
# on 8 of its 9 bodies. The marker and everything after it are cut.
_LD_TAIL = {"aajtak.in": "---- समाप्त ----"}
# Prajavani's articleBody writes related-story headlines as bare text between
# its top-level paragraphs (12 of 12 pages); there, and only there, it is dropped.
_LD_LOOSE_TEXT_DROPPED = frozenset({"prajavani.net"})

# Whole lines that are a site's furniture, never its reporting, counted on 200
# stored direct-tier texts an outlet (2026-12-14): Prajavani's promo 83 and app
# line 75; Amar Ujala's label lines 36-179, its app and news-index tails 10-20.
# Aaj Tak has none. A line is removed only when it is exactly one of these.
_FURNITURE_LINES = {
    "prajavani.net": frozenset({
        "ಅದೇ ವಿಶ್ವಾಸ, ಮತ್ತಷ್ಟು ವಿಶೇಷ",
        "ಪ್ರಜಾವಾಣಿ ಆ್ಯಪ್ ಇಲ್ಲಿದೆ: ಆಂಡ್ರಾಯ್ಡ್ | ಐಒಎಸ್ | ವಾಟ್ಸ್ಆ್ಯಪ್, ಎಕ್ಸ್, ಫೇಸ್ಬುಕ್ ಮತ್ತು ಇನ್ಸ್ಟಾಗ್ರಾಂನಲ್ಲಿ ಪ್ರಜಾವಾಣಿ ಫಾಲೋ ಮಾಡಿ.",
        ".ಪ್ರಜಾವಾಣಿ ಆ್ಯಪ್ ಇಲ್ಲಿದೆ: ಆಂಡ್ರಾಯ್ಡ್ | ಐಒಎಸ್ | ವಾಟ್ಸ್ಆ್ಯಪ್, ಎಕ್ಸ್, ಫೇಸ್ಬುಕ್ ಮತ್ತು ಇನ್ಸ್ಟಾಗ್ರಾಂನಲ್ಲಿ ಪ್ರಜಾವಾಣಿ ಫಾಲೋ ಮಾಡಿ.",
    }),
    "amarujala.com": frozenset({
        "विस्तार", "सार", "विज्ञापन", "Trending Videos", "वॉट्सऐप चैनल फॉलो करें",
        "रहें हर खबर से अपडेट, डाउनलोड करें Android Hindi News App, iOS Hindi News App और Amarujala Hindi News APP अपने मोबाइल पे|",
        "रहें हर खबर से अपडेट, डाउनलोड करें Android Hindi News apps, iOS Hindi News apps और Amarujala Hindi News apps अपने मोबाइल पे|",
        "Get all India News in Hindi related to live update of politics, sports, entertainment, technology and "
        "education etc. Stay updated with us for all breaking news from India News and more news in Hindi.",
    }),
}
# Amar Ujala's page metadata as trafilatura can return it, at the head of 108 of
# 200 texts: {"_id":…,"slug":…,"title_hn":…}, then the headline and its time.
_BLOB_STAMP = re.compile(r"[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2} \d{4} \d{1,2}:\d{2} [AP]M IST")
_BLOB_SITES = frozenset({"amarujala.com"})
_RULE_SITES = _LD_PREFERRED | _LD_TAIL.keys() | _LD_LOOSE_TEXT_DROPPED | _FURNITURE_LINES.keys() | _BLOB_SITES


def _site(host: str) -> str:
    """The rule site `host` is, or is a subdomain of (m.amarujala.com is
    amarujala.com, notprajavani.net is not prajavani.net); else the host."""
    return next((s for s in _RULE_SITES if host == s or host.endswith("." + s)), host)


def _ld_types(obj: dict) -> set[str]:
    kind = obj.get("@type")
    return {k for k in (kind if isinstance(kind, list) else [kind]) if isinstance(k, str)}


def _element_text(el) -> str:
    """All the text in `el`, in order, a line break around each block element
    and <br>; comments, scripts and styles add nothing."""
    parts = [el.text or ""] if el.tag not in ("script", "style") else []
    for child in el:
        if isinstance(child.tag, str):
            brk = "\n" if child.tag in _BLOCK_TAGS else ""
            parts += [brk, _element_text(child), brk]
        parts.append(child.tail or "")
    return "".join(parts)


def _ld_clean(value: object, site: str) -> str:
    """Prose from one JSON-LD text value, "" for anything else.

    Entities are resolved as many times as the CMS escaped them. An HTML body
    keeps all its text (Prajavani's loose text between paragraphs excepted).
    trafilatura's own line clean-up then shapes it like the text it returns (no
    zero-width marks, one space), since the quote check matches the model's
    copy against it exactly.
    """
    if not isinstance(value, str) or len(value) > _LD_MAX_CHARS:
        return ""
    text = value
    for _ in range(_UNESCAPE_PASSES):
        if (unescaped := _ENTITY.sub(lambda m: html.unescape(m.group()), text)) == text:
            break
        text = unescaped
    if _markup_leaked(text):
        fragment = lxml.html.fragment_fromstring(text, create_parent="div")
        loose_dropped = site in _LD_LOOSE_TEXT_DROPPED
        if loose_dropped:  # the top-level elements' text only, never a comment's
            text = "\n".join(_element_text(el) for el in fragment if isinstance(el.tag, str))
        else:
            text = _element_text(fragment)
    text = sanitize(text) or ""
    return "" if _markup_leaked(text) else text


def _ld_body(page: str, site: str) -> str:
    """The article's text from the page's schema.org JSON-LD, or "": an
    article's articleBody, or a live blog's body then each update's headline and
    body in order. The first object that yields text wins; one that fails to
    clean is skipped."""
    try:
        root = lxml.html.fromstring(page.encode("utf-8", "replace"), parser=_UTF8_HTML)
    except lxml.etree.ParserError:  # an empty page
        return ""
    for obj in _ld_objects(root):
        kinds = _ld_types(obj)
        if _LD_LIVE in kinds:
            updates = obj.get("liveBlogUpdate")
            updates = updates if isinstance(updates, list) else [updates]
            parts = [obj.get("articleBody")] + [
                u.get(key) for u in updates if isinstance(u, dict) for key in ("headline", "articleBody")]
        elif kinds & _LD_ARTICLE:
            parts = [obj.get("articleBody")]
        else:
            continue
        try:
            text = "\n".join(filter(None, (_ld_clean(part, site) for part in parts)))
        except (ValueError, RecursionError, lxml.etree.LxmlError):
            continue
        if text:
            return text
    return ""


def _strip_head_blob(text: str) -> str:
    """The text without a leading {"_id":…,"slug":…} object, and without the
    headline (exactly its title_hn) and timestamp lines right under it."""
    head = text.lstrip()
    if not head.startswith("{"):
        return text
    try:
        blob, end = json.JSONDecoder().raw_decode(head)
    except ValueError:
        return text
    if not (isinstance(blob, dict) and "_id" in blob and "slug" in blob):
        return text
    lines = head[end:].split("\n")
    first, second = ([i for i, ln in enumerate(lines) if ln.strip()] + [None, None])[:2]
    title = blob.get("title_hn")
    drop = set()
    if first is not None and isinstance(title, str) and lines[first].strip() == title.strip():
        drop.add(first)
        if second is not None and _BLOB_STAMP.fullmatch(lines[second].strip()):
            drop.add(second)
    return "\n".join(ln for i, ln in enumerate(lines) if i not in drop).lstrip()


def _strip_furniture(text: str, site: str) -> str:
    text = _strip_head_blob(text) if site in _BLOB_SITES else text
    furniture = _FURNITURE_LINES.get(site, frozenset())
    return "\n".join(ln for ln in text.split("\n") if ln.strip() not in furniture)


def _fits(text: str, title: str | None, body: str | None) -> bool:
    """Keep in step with the guards in retrieve_fulltext, which log each refusal.

    The guards trafilatura's text passes in retrieve_fulltext, without their
    log lines, and the 400-character floor even with no feed summary: a short
    articleBody is a teaser, and today's text is still there to fall back to."""
    return (len(text) >= max(MIN_USEFUL_CHARS, len(body or "")) and off_title(title, text) is None
            and not (body and is_headline_list(text)))


def _fetch_quality(
    mode: str, page: str, url: str, title: str | None, body: str | None, extracted: str | None, today: str | None,
) -> tuple[str | None, dict]:
    """The text PRISM_FETCH_QUALITY stores, and what the log line reports.

    On a preferred host: the JSON-LD body, else trafilatura's text, else today's
    text. Elsewhere: trafilatura's text, else today's text, else the JSON-LD
    body. Each without its site's furniture and only if it passes the guards;
    today's text is next whenever the stripped one fails, so removing furniture
    never costs an article the text it has today. on does not parse a JSON-LD it
    cannot use (ld_chars 0), shadow does, for the log. Pure, CPU: the caller
    runs it in a thread.
    """
    site = _site(_host(url))
    preferred = site in _LD_PREFERRED
    keep_today = bool(today) and not preferred
    parse = len(page) <= MAX_META_HTML_CHARS and not (keep_today and mode == "on")
    ld = _ld_body(page, site) if parse else ""
    seen = {"preferred": preferred, "ld_chars": len(ld), "trafilatura_chars": len(extracted or "")}
    tail = _LD_TAIL.get(site)
    jsonld = ("jsonld", ld, ld.partition(tail)[0].rstrip() if tail else ld)
    trafilatura_text = ("trafilatura", extracted or "", extracted or "")
    # None stands for today's text, as it is.
    for step in [jsonld, trafilatura_text, None] if preferred else [trafilatura_text, None, jsonld]:
        if step is None:
            if today:
                return today, {**seen, "would_win": "trafilatura", "stripped_chars": 0}
            continue
        name, text, cut = step
        kept = _strip_furniture(cut, site) if cut else ""
        if _fits(kept, title, body):
            return kept, {**seen, "would_win": name, "stripped_chars": len(text) - len(kept)}
    return None, {**seen, "would_win": "none", "stripped_chars": 0}


async def _with_fetch_quality(
    mode: str, page: str, url: str, title: str | None, body: str | None, extracted: str | None, today: str | None,
) -> str | None:
    """shadow: today's text and one info line an article; on: the new text, the
    line at debug. Any failure here is today's text, never a lost article."""
    try:
        text, seen = await asyncio.to_thread(_fetch_quality, mode, page, url, title, body, extracted, today)
    except Exception as exc:
        logger.warning("fulltext_fetch_quality_failed", url=url, error=repr(exc)[:200])
        return today
    log = logger.info if mode == "shadow" else logger.debug
    log("fulltext_fetch_quality", url=url, host=_host(url), mode=mode, **seen)
    return text if mode == "on" else today


def fetch_client() -> httpx.AsyncClient:
    """The client an article page is fetched with (retrieve_fulltext, tools/fetch_probe).

    The URL is the feed's. A compromised feed must not be able to make the
    worker fetch an internal address; the hook checks the first request and
    every redirect hop (common/imagehash.py)."""
    return httpx.AsyncClient(
        timeout=30,
        follow_redirects=True,
        headers={"User-Agent": USER_AGENT},
        event_hooks={"request": [refuse_non_public]}, transport=public_transport(),
    )


async def _extract(page: str, url: str) -> tuple[object | None, str | None]:
    """trafilatura's document for the page and its text, markup repaired."""
    doc = await asyncio.to_thread(
        trafilatura.bare_extraction,
        page,
        url=url,
        include_comments=False,
        with_metadata=True,
    )
    extracted = getattr(doc, "text", None) if doc else None
    if extracted and _markup_leaked(extracted):
        # 854 of prajavani's 880 direct-tier articles arrived like this,
        # while thehindu's 853 on the same path were clean — so this is a
        # per-site extraction failure, not a general one, and it is worth
        # repairing rather than accepting.
        logger.info("fulltext_markup_leaked", url=url, chars=len(extracted))
        extracted = _demarkup(extracted, url)
    return doc, extracted


async def extract_page(page: str, url: str) -> str:
    """The text retrieve_fulltext stores from this page for an article whose
    feed gave no title and no summary: with neither, its guards pass any
    extraction, so only the page and PRISM_FETCH_QUALITY decide (the JSON-LD
    path included). Keep in step with retrieve_fulltext."""
    _, extracted = await _extract(page, url)
    mode = get_settings().prism_fetch_quality
    if mode != "off":
        extracted = await _with_fetch_quality(mode, page, url, None, None, extracted, extracted)
    return extracted or ""


async def retrieve_fulltext(
    url: str | None, body: str | None, title: str | None = None
) -> tuple[str, str, str | None, dict | None]:
    """Return (clean_text, retrieval_tier, og_image, meta). Prefers a complete body.

    og_image and meta come for free from the page we already fetch — never a
    separate request — so both are None on every tier but "direct". A page
    off its `title` is refused for the feed body: the wrong text is worse than
    a short one, because it is what the extractor summarises and what the
    matcher embeds.
    """
    if body and len(body) >= FULL_BODY_CHARS:
        return body, "body", None, None

    if url:
        try:
            async with fetch_client() as client:
                response = await client.get(url)
                response.raise_for_status()
            doc, extracted = await _extract(response.text, url)
            image = getattr(doc, "image", None) if doc else None
            candidate = extracted
            share = off_title(title, extracted) if extracted else None
            if share is not None:
                logger.info("fulltext_rejected", reason="off_title", url=url, title_share=round(share, 2))
                extracted = None
            if extracted and body and is_headline_list(extracted):
                # Only with a summary to fall back to: a real list article
                # (appointments, an award list) with no summary is still more
                # than nothing.
                logger.info("fulltext_rejected", reason="headline_list", url=url)
                extracted = None
            # A page shorter than the feed's own summary is a teaser or a failed
            # extraction, not the article.
            long_enough = extracted and (not body or len(extracted) >= max(MIN_USEFUL_CHARS, len(body)))
            extracted = extracted if long_enough else None
            mode = get_settings().prism_fetch_quality
            if mode != "off":
                extracted = await _with_fetch_quality(mode, response.text, url, title, body, candidate, extracted)
            if extracted:
                # The redirect's end, not the feed's URL: links and a relative
                # canonical belong to the page that was actually served.
                page_url = str(getattr(response, "url", None) or url)
                return extracted, "direct", image, await _page_meta_or_none(response.text, page_url, doc)
        except httpx.HTTPStatusError as exc:
            # The publisher's answer, not our fault: one line, no traceback.
            logger.warning("fulltext_fetch_failed", url=url, status=exc.response.status_code,
                           host=exc.request.url.host)
        except Exception:
            logger.warning("fulltext_fetch_failed", url=url, exc_info=True)

    if body:
        return body, "body", None, None
    return "", "none", None, None
