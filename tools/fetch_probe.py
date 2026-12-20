"""What a publisher answers when production fetches an article page (T-098).

A one-shot measurement, not a crawler: each URL is fetched once, exactly as
enrichment/fulltext.retrieve_fulltext fetches it (its fetch_client: the honest
Prism user agent, the public-address guard, its timeout and redirects; a fresh
client a page, no retry), and the text production would store from the answer
is counted with its extract_page. Polite: one request a page plus one
robots.txt a host, at most 2 requests a host a second, sequential. robots.txt
is recorded, not obeyed, because the question is what production meets.

  uv run python -m tools.fetch_probe urls.csv > probe.csv     # or `-` for stdin

Input CSV: source,url (required), stored_tier,stored_words (optional, passed
through). Output CSV on stdout, one row a URL. No database, no model, nothing
written to disk.
"""

import asyncio
import csv
import html
import re
import sys
import time
import urllib.robotparser
from datetime import UTC, datetime
from urllib.parse import urlsplit

from enrichment.fulltext import extract_page, fetch_client
from ingestion.rss import USER_AGENT

INPUT_COLUMNS = ("source", "url", "stored_tier", "stored_words")
PROBE_COLUMNS = (
    "host",
    "status",
    "final_host",
    "bytes",
    "words",
    "content_type",
    "page_title",
    "elapsed_s",
    "edge",
    "robots_allowed",
    "robots_status",
    "fetched_at",
    "error",
)
HOST_GAP_S = 0.5
TITLE_CHARS = 80
EDGE_HEADERS = ("server", "via", "x-cache", "cf-ray")
_TITLE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)


def _edge(headers) -> str:
    return "; ".join(
        f"{k}={v}" for k, v in headers.items() if k.lower() in EDGE_HEADERS or "akamai" in k.lower()
    )


def _title(page: str) -> str:
    match = _TITLE.search(page)
    return " ".join(html.unescape(match.group(1)).split())[:TITLE_CHARS] if match else ""


class _Throttle:
    def __init__(self, clock, sleep):
        self.clock, self.sleep, self.last = clock, sleep, {}

    async def wait(self, host: str) -> None:
        if host in self.last and (left := self.last[host] + HOST_GAP_S - self.clock()) > 0:
            await self.sleep(left)
        self.last[host] = self.clock()


async def _robots(
    url: str, throttle: _Throttle
) -> tuple[urllib.robotparser.RobotFileParser | None, object]:
    """The host's robots.txt read as RFC 9309 reads it (urllib.robotparser's
    rules), and its status; (None, "") when it could not be fetched."""
    parts = urlsplit(url)
    await throttle.wait(parts.hostname or "")
    try:
        async with fetch_client() as client:
            response = await client.get(f"{parts.scheme}://{parts.netloc}/robots.txt")
    except Exception:
        return None, ""
    parser = urllib.robotparser.RobotFileParser()
    if response.status_code in (401, 403) or response.status_code >= 500:
        parser.disallow_all = True
    elif response.status_code >= 400:
        parser.allow_all = True
    else:
        parser.parse(response.text.splitlines())
    return parser, response.status_code


async def _page(url: str, row: dict, clock) -> None:
    started = clock()
    try:
        async with fetch_client() as client:
            response = await client.get(url)
        row.update(
            status=response.status_code,
            final_host=response.url.host,
            bytes=len(response.content),
            content_type=response.headers.get("content-type", ""),
            page_title=_title(response.text),
            edge=_edge(response.headers),
        )
        # retrieve_fulltext stores nothing from an error answer (raise_for_status).
        if response.is_success:
            row["words"] = len((await extract_page(response.text, url)).split())
    except Exception as exc:
        row["error"] = type(exc).__name__
    row["elapsed_s"] = round(clock() - started, 3)


async def probe(rows: list[dict], *, clock=time.monotonic, sleep=asyncio.sleep) -> list[dict]:
    throttle, robots, out = _Throttle(clock, sleep), {}, []
    for given in rows:
        url = given["url"]
        host = urlsplit(url).hostname or ""
        if host not in robots:
            robots[host] = await _robots(url, throttle)
        parser, robots_status = robots[host]
        row = {
            **{k: given[k] for k in INPUT_COLUMNS if k in given},
            **dict.fromkeys(PROBE_COLUMNS, ""),
        }
        row.update(
            host=host,
            robots_status=robots_status,
            robots_allowed="unknown"
            if parser is None
            else ("yes" if parser.can_fetch(USER_AGENT, url) else "no"),
            fetched_at=datetime.now(UTC).isoformat(timespec="seconds"),
        )
        await throttle.wait(host)
        await _page(url, row, clock)
        out.append(row)
    return out


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        print("usage: python -m tools.fetch_probe <file.csv | ->", file=sys.stderr)
        return 2
    with sys.stdin if args[0] == "-" else open(args[0], newline="", encoding="utf-8") as src:
        reader = csv.DictReader(src)
        if not {"source", "url"} <= set(reader.fieldnames or ()):
            print("the CSV needs source and url columns", file=sys.stderr)
            return 2
        columns = [c for c in INPUT_COLUMNS if c in reader.fieldnames] + list(PROBE_COLUMNS)
        rows = [{k: r[k] for k in columns if k in r} for r in reader]
    writer = csv.DictWriter(sys.stdout, fieldnames=columns)
    writer.writeheader()
    writer.writerows(asyncio.run(probe(rows)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
