"""Brief groundedness eval — do the lens briefs invent facts?

Samples real briefs from the DB and judges each against the structured record
they were generated from (title, summary, impacts, lens fields). Perspectives
are not generated since T-004-b and are left out; a brief written before then
may have read them, so its score is a lower bound. A longer brief has more room to hallucinate, so this guards the
brief-depth work: it flags briefs whose claims aren't supported by the record.

Usage:  python evals/brief_groundedness.py [N]     (default N=20)
Reads DATABASE_URL from the environment (.env for local, or a prod URL).
Budget: one judge LLM call per sampled brief.

Regenerate (a prompt change measured before and after on the same records):
  python evals/brief_groundedness.py N --regenerate {analysis,lens} [--lens markets]
      [--as-of YYYY-MM-DD] [--ids-out ids.json | --ids-in ids.json] [--out scores.json]
Writes the Reader brief again in memory, `analysis` through the event-analysis
call (correlation/consumer._run_analysis), `lens` through the on-demand
lens-brief call (correlation/briefs.generate_briefs, for --lens), and judges it
against the record actually sent to the model. Writes nothing: the source is
PROD_RO_DATABASE_URL when set, else the settings URL, opened with
default_transaction_read_only=on; usage is tallied in memory, not the ledger.
Budget: two LLM calls per record (generator + judge).

Re-judge (the briefs and records of an earlier --out, judged again; no database,
no generation; an empty brief stays empty):
  python evals/brief_groundedness.py --rejudge IN.json --out OUT.json
Compare two --out files, paired by record id (no verdict, the figures only):
  python evals/brief_groundedness.py --compare A.json B.json
"""

import argparse
import asyncio
import datetime as dt
import json
import math
import os
import re
import statistics
import sys
from collections import Counter
from contextvars import ContextVar

from pydantic import AliasChoices, BaseModel, ConfigDict, Field
from sqlalchemy import make_url, text
from sqlalchemy.ext.asyncio import create_async_engine

import common.db as db
from common import spend
from common.config import get_settings
from common.db import session_scope
from common.llm import REASONING_OFF, structured_chat
from common.observability import fetch_prompt
from common.outlets import RAW_RECORD_FEEDS
from common.text import is_model_commentary
from correlation import briefs, consumer

FLAG_BELOW = 0.7
SAMPLE_DAYS = 7  # the window keeps the sample under the read-only role's 30 s statement limit
# A verdict is 20-140 output tokens; one call in three at reasoning minimal ran to 8,176 with no
# JSON (USD 0.075, T-004-b). Cut there it fails to parse and counts as judge_failed.
JUDGE_MAX_TOKENS = 800
_SENT: ContextVar[list] = ContextVar("_SENT")  # the messages each regeneration sent its model
_USAGE: dict[str, Counter] = {}  # stage -> calls/tokens/cost, in memory (never the Redis ledger)
_DSN = re.compile(r"://\S*?@[^\s/]*")  # a URL's user:password@host:port


class BriefGroundednessVerdict(BaseModel):
    # Ollama Cloud doesn't enforce json_schema field names, so the judge drifts
    # to score/grounded_score/groundedness_score — accept them all.
    model_config = ConfigDict(populate_by_name=True)
    grounded: float = Field(
        ge=0.0,
        le=1.0,
        validation_alias=AliasChoices("grounded", "grounded_score", "groundedness_score", "score"),
    )
    # Required: a bare {"score": 1} is not a verdict, and fails as a judge failure (T-004-b).
    unsupported_claims: list[str]
    reasoning: str = ""  # the judge omits it on 44 of 45 calls at reasoning minimal; nothing scores it


def _record(ev: dict, impacts: list) -> str:
    projection = ev["projection"] or {}
    lens_fields = {k: v for k, v in projection.items() if k in ("cyber", "finance") and v}
    imps = "\n".join(
        f"- {i['entity'] or 'unknown'}: {i['effect']} ({i['direction'] or '?'}, {i['horizon'] or '?'})"
        for i in impacts
    ) or "(none)"
    return (
        f"Title: {ev['title']}\n"
        f"Summary: {ev['summary'] or '(none)'}\n"
        f"Sector: {ev['sector'] or 'unspecified'} | Regions: {', '.join(ev['regions'] or []) or 'unspecified'}\n"
        f"Impacts:\n{imps}\n"
        f"Lens fields: {json.dumps(lens_fields, default=str)[:2500] or '(none)'}"
    )


async def _sample(n: int) -> list[dict]:
    async with session_scope() as s:
        events = (
            await s.execute(
                text(
                    """
                    SELECT id, title, summary, sector, regions, projection
                    FROM events
                    WHERE projection->'lens_briefs'->>'reader' IS NOT NULL
                      AND summary IS NOT NULL
                      AND length(projection->'lens_briefs'->>'reader') > 400
                    ORDER BY random() LIMIT :n
                    """
                ),
                {"n": n},
            )
        ).mappings().all()
        out = []
        for ev in events:
            impacts = (
                await s.execute(
                    text(
                        """
                        SELECT COALESCE(en.name, i.provenance ->> 'entity_name') AS entity,
                               i.effect, i.direction, i.horizon
                        FROM impacts i LEFT JOIN entities en ON en.id = i.entity_id
                        WHERE i.event_id = :e LIMIT 12
                        """
                    ),
                    {"e": str(ev["id"])},
                )
            ).mappings().all()
            out.append(
                {
                    "id": str(ev["id"]),
                    "title": ev["title"],
                    "brief": ev["projection"]["lens_briefs"]["reader"],
                    "record": _record(ev, impacts),
                }
            )
        return out


async def _judge(item: dict) -> BriefGroundednessVerdict:
    prompt = fetch_prompt("judge-brief-groundedness")
    messages = prompt.compile(record=item["record"], brief=item["brief"])
    return await structured_chat(
        model=get_settings().prism_model_judge,
        messages=messages,
        output_model=BriefGroundednessVerdict,
        trace_name="judge-brief-groundedness",
        # At the default effort the judge thought ~1,700 hidden tokens a call
        # (USD 0.015-0.019 a record, T-004-b). gemini refuses "off" and gets
        # {"effort": "minimal"} (common/llm.reasoning_payload).
        reasoning=REASONING_OFF,
        max_tokens=JUDGE_MAX_TOKENS,
    )


async def _sample_ids(n: int, lens: str | None, as_of: dt.date, days: int = SAMPLE_DAYS) -> list[str]:
    """N records, the same N for the same window: news of 2+ reports updated in
    [as_of - days, as_of), ordered by md5(id). `lens`: only records offering it."""
    offers = f"AND {briefs.OFFERS_SQL[lens]}" if lens else ""
    async with session_scope() as s:
        rows = await s.execute(
            text(
                f"""
                SELECT e.id FROM events e
                WHERE e.last_updated_at >= :since AND e.last_updated_at < :until
                  AND e.merged_into IS NULL AND e.summary IS NOT NULL {offers}
                  AND (SELECT count(*) FROM event_memberships em WHERE em.event_id = e.id) >= 2
                  AND EXISTS (
                      SELECT 1 FROM event_memberships em
                      JOIN articles a ON a.id = em.article_id
                      JOIN raw_items ri ON ri.id = a.raw_item_id
                      JOIN sources so ON so.id = ri.source_id
                      WHERE em.event_id = e.id AND so.slug <> ALL(:raw))
                ORDER BY md5(e.id::text) LIMIT :n
                """
            ),
            {"since": as_of - dt.timedelta(days=days), "until": as_of, "raw": sorted(RAW_RECORD_FEEDS), "n": n},
        )
        return [str(r[0]) for r in rows]


def _capturing(chat):
    async def chat_and_keep(**kw):
        _SENT.get().append(kw["messages"])
        return await chat(**kw)

    return chat_and_keep


async def _tally(stage, model, *, input_tokens=0, cached_tokens=0, output_tokens=0, cost=None, **_):
    _USAGE.setdefault(stage, Counter()).update(
        calls=1, input_tokens=input_tokens, cached_tokens=cached_tokens, output_tokens=output_tokens, cost=cost or 0.0
    )


def _read_only_source() -> str:
    """Points every session of this process at the source, read-only. Returns its name."""
    url = os.environ.get("PROD_RO_DATABASE_URL")
    name = "PROD_RO_DATABASE_URL" if url else "settings database_url"
    url = make_url(url or get_settings().database_url).set(drivername="postgresql+asyncpg")
    connect_args: dict = {"server_settings": {"default_transaction_read_only": "on"}}
    if "sslmode" in url.query:  # asyncpg takes no sslmode keyword; its `ssl` takes the same mode names
        connect_args["ssl"] = url.query["sslmode"]
        url = url.difference_update_query(["sslmode"])
    db._engine = create_async_engine(url, pool_pre_ping=True, connect_args=connect_args)
    db._session_factory = None
    return name


async def _regenerate(eid: str, mode: str, lens: str) -> dict:
    """One record's brief written again, in memory, with the record its model was sent."""
    sent: list = []
    _SENT.set(sent)
    async with session_scope() as s:
        ev = (
            await s.execute(
                text("SELECT title, summary, sector, regions, projection FROM events WHERE id = :e"), {"e": eid}
            )
        ).mappings().one()
        members = await consumer._analysis_members(s, eid) if mode == "analysis" else []
    if mode == "analysis":
        analysis, _ = await consumer._run_analysis(
            eid, members, ev["summary"], ev["sector"], list(ev["regions"] or []), dict(ev["projection"] or {})
        )
        read = analysis.briefs.model_dump().get("reader")
        brief, why = _reader_brief(read)
        kept = {"raw_brief": (read or {}).get("text"), "empty_reason": why}
    else:
        # shortcut: generate_briefs drops commentary and tone itself, so a lens run cannot say which.
        brief = ((await briefs.generate_briefs(eid, [lens])).get(lens) or {}).get("text") or ""
        kept = {"empty_reason": None if brief else "none_returned"}
    record = "\n\n".join(m["content"] for msgs in sent for m in msgs if m["role"] != "system")
    return {"id": eid, "title": ev["title"], "brief": brief or "", "record": record, **kept}


def _reader_brief(read: dict | None) -> tuple[str, str | None]:
    """The Reader brief as persist_briefs stores it (commentary dropped, tone
    ratings cut), and why it is empty when it is."""
    raw = (read or {}).get("text")
    if raw is None:
        return "", "model_returned_none"
    if not raw.strip():
        return "", "model_returned_empty"
    if is_model_commentary(raw):
        return "", "model_commentary"
    brief = briefs.without_tone(read)["text"]
    return brief, None if brief else "tone_cut"


def _error(exc: Exception) -> str:
    """What a failure stores in --out: its class and message, any DSN credentials and host scrubbed."""
    return f"{type(exc).__name__}: {_DSN.sub('://***', str(exc))}"[:300]


async def _judged(item: dict) -> dict:
    try:
        v = await _judge(item)
    except Exception as exc:  # noqa: BLE001 — a failed judge is counted, not fatal
        return {**item, "status": "judge_failed", "error": _error(exc)}
    return {**item, "status": "judged", "grounded": v.grounded,
            "unsupported_claims": v.unsupported_claims, "reasoning": v.reasoning}


async def regenerate(n: int, mode: str, lens: str, as_of: dt.date, ids_in: str | None, ids_out: str | None,
                     out: str | None) -> None:
    settings = get_settings()
    if settings.langfuse_enabled:
        sys.exit("regenerate measures the repo prompts (common/prompts/fallbacks): unset the Langfuse keys")
    source = _read_only_source()
    hooks = spend.record, consumer.structured_chat, briefs.structured_chat
    spend.record = _tally
    consumer.structured_chat = _capturing(consumer.structured_chat)
    briefs.structured_chat = _capturing(briefs.structured_chat)
    try:
        results = await _regenerate_all(n, mode, lens, as_of, ids_in, ids_out, source)
    finally:
        spend.record, consumer.structured_chat, briefs.structured_chat = hooks
        await db._engine.dispose()
    _write_and_report(results, mode, lens, settings.prism_model_correlate, out)


async def _regenerate_all(n: int, mode: str, lens: str, as_of: dt.date, ids_in: str | None, ids_out: str | None,
                          source: str) -> list[dict]:
    settings = get_settings()
    if ids_in:
        with open(ids_in) as f:
            ids = json.load(f)["ids"]
    else:
        ids = await _sample_ids(n, lens if mode == "lens" else None, as_of)
    if ids_out:
        with open(ids_out, "w") as f:
            json.dump({"as_of": as_of.isoformat(), "days": SAMPLE_DAYS, "mode": mode, "ids": ids}, f, indent=1)
    generator = settings.prism_model_correlate
    print(f"regenerate {mode}{f' ({lens})' if mode == 'lens' else ''}: n={len(ids)} from {source}, "
          f"prompts=repo fallbacks, generator={generator}, judge={settings.prism_model_judge}")
    sem = asyncio.Semaphore(4)

    async def one(eid: str) -> dict:
        async with sem:
            try:
                item = await _regenerate(eid, mode, lens)
            except Exception as exc:  # noqa: BLE001 — a failed generation is counted, not fatal
                return {"id": eid, "status": "generation_failed", "error": _error(exc)}
            if not item["brief"]:
                return {**item, "status": "empty_brief"}
            return await _judged(item)

    return list(await asyncio.gather(*(one(eid) for eid in ids)))


async def rejudge(src: str, out: str | None) -> None:
    """The briefs and records of an earlier --out judged again: no database, no generation."""
    with open(src) as f:
        old = json.load(f)
    print(f"rejudge {src}: n={len(old['results'])}, judge={get_settings().prism_model_judge}")
    hook = spend.record
    spend.record = _tally
    sem = asyncio.Semaphore(4)

    async def one(r: dict) -> dict:
        if r["status"] not in ("judged", "judge_failed"):
            return r  # nothing was generated, or the brief came out empty: kept as it was
        item = {k: v for k, v in r.items() if k not in ("grounded", "unsupported_claims", "reasoning", "error")}
        async with sem:
            return await _judged(item)

    try:
        results = list(await asyncio.gather(*(one(r) for r in old["results"])))
    finally:
        spend.record = hook
    _write_and_report(results, old["mode"], old["lens"], old.get("generator"), out)


def _write_and_report(results: list[dict], mode: str, lens: str, generator: str | None, out: str | None) -> None:
    status = Counter(r["status"] for r in results)
    scores = [r["grounded"] for r in results if r["status"] == "judged"]
    if out:
        with open(out, "w") as f:
            json.dump({"mode": mode, "lens": lens if mode == "lens" else "reader", "generator": generator,
                       "judge": get_settings().prism_model_judge, "usage": _USAGE, "results": results}, f, indent=1)
    k = len(scores)
    print(f"  judged           : {k} of {len(results)}")
    if k:
        print(f"  mean grounded    : {sum(scores) / k:.3f} (n={k})")
        print(f"  grounded (>={FLAG_BELOW}) : {sum(x >= FLAG_BELOW for x in scores)} of {k}")
        print(f"  min / max        : {min(scores):.2f} / {max(scores):.2f} (n={k})")
    for st in ("generation_failed", "empty_brief", "judge_failed"):
        print(f"  {st:<17}: {status[st]} of {len(results)}")
    for stage, u in sorted(_USAGE.items()):
        print(f"  {stage}: {u['calls']} calls, {u['input_tokens']} in ({u['cached_tokens']} cached), "
              f"{u['output_tokens']} out, ${u['cost']:.4f} (OpenRouter's own figure)")


# One-sided 95% t quantiles, df 1..30. Past 30 the df=30 value stands in: a
# touch wider than the true quantile (1.645 at infinity), so the bound errs low.
_T95 = (6.314, 2.920, 2.353, 2.132, 2.015, 1.943, 1.895, 1.860, 1.833, 1.812, 1.796, 1.782, 1.771, 1.761, 1.753,
        1.746, 1.740, 1.734, 1.729, 1.725, 1.721, 1.717, 1.714, 1.711, 1.708, 1.706, 1.703, 1.701, 1.699, 1.697)
_STANCE = re.compile(r" stance=\S+")


def compare(a: list[dict], b: list[dict]) -> dict:
    """Two --out result lists paired by record id: the figures, no verdict."""
    by_b = {r["id"]: r for r in b}
    both = [(r, by_b[r["id"]]) for r in a if r["id"] in by_b]
    d = [y["grounded"] - x["grounded"] for x, y in both if x["status"] == y["status"] == "judged"]
    n = len(d)
    mean = statistics.fmean(d) if n else None
    sd = statistics.stdev(d) if n > 1 else None
    with_records = [(x, y) for x, y in both if x.get("record") is not None and y.get("record") is not None]
    arm = {st: 0 for st in ("empty_brief", "generation_failed", "judge_failed")}
    return {
        "ids_in_both": len(both),
        "pairs": n,
        "mean_diff": mean,
        "sd": sd,
        "lower_95": mean - _T95[min(n - 1, 30) - 1] * sd / math.sqrt(n) if n > 1 else None,
        "lower": sum(x < 0 for x in d), "equal": sum(x == 0 for x in d), "higher": sum(x > 0 for x in d),
        "A": {**arm, **{st: sum(x["status"] == st for x, _ in both) for st in arm}},
        "B": {**arm, **{st: sum(y["status"] == st for _, y in both) for st in arm}},
        "with_records": len(with_records),
        "same_record": sum(_STANCE.sub("", x["record"]) == _STANCE.sub("", y["record"]) for x, y in with_records),
    }


def _print_compare(path_a: str, path_b: str) -> None:
    with open(path_a) as fa, open(path_b) as fb:
        c = compare(json.load(fa)["results"], json.load(fb)["results"])
    n, m = c["pairs"], c["ids_in_both"]
    print(f"compare A={path_a} B={path_b}: {m} ids in both")
    print(f"  pairs judged in both : n={n}")
    if n > 1:
        print(f"  mean(B-A)            : {c['mean_diff']:+.3f} (n={n}), sd {c['sd']:.3f}")
        print(f"  one-sided 95% lower  : {c['lower_95']:+.3f} (t, df={n - 1}, n={n})")
    print(f"  lower/equal/higher   : {c['lower']}/{c['equal']}/{c['higher']} of {n}")
    for side in ("A", "B"):
        print(f"  {side}: " + ", ".join(f"{st} {k} of {m}" for st, k in c[side].items()))
    print(f"  same record once stance= is stripped: {c['same_record']} of {c['with_records']}")


async def main(n: int) -> None:
    items = await _sample(n)
    if not items:
        print("no briefs to judge (none over 400 chars) — nothing to eval")
        return
    # Small concurrency to keep it quick without hammering the LLM.
    sem = asyncio.Semaphore(4)

    async def run(it):
        async with sem:
            try:
                return it, await _judge(it)
            except Exception as exc:  # noqa: BLE001 — one bad judge shouldn't kill the run
                print(f"  judge failed for {it['id'][:8]}: {exc}")
                return it, None

    results = [r for r in await asyncio.gather(*(run(it) for it in items)) if r[1] is not None]
    if not results:
        print("all judge calls failed")
        return

    scores = [v.grounded for _, v in results]
    mean = sum(scores) / len(scores)
    flagged = sorted((r for r in results if r[1].grounded < FLAG_BELOW), key=lambda r: r[1].grounded)
    print(f"\nbrief groundedness — n={len(results)}")
    print(f"  mean grounded : {mean:.3f}")
    print(f"  min / max     : {min(scores):.2f} / {max(scores):.2f}")
    print(f"  flagged (<{FLAG_BELOW}): {len(flagged)}")
    for it, v in flagged:
        print(f"\n  ⚠ {v.grounded:.2f}  {it['title'][:70]}")
        for c in v.unsupported_claims[:4]:
            print(f"      – {c}")
        if v.reasoning:
            print(f"      ({v.reasoning})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("n", nargs="?", type=int, default=20)
    ap.add_argument("--regenerate", choices=("analysis", "lens"))
    ap.add_argument("--lens", default="markets", choices=sorted(briefs.OFFERS_SQL))
    ap.add_argument("--as-of", type=dt.date.fromisoformat, default=dt.datetime.now(dt.UTC).date(),
                    help="the sample window ends here (UTC date, exclusive)")
    ap.add_argument("--ids-in", help="JSON from --ids-out: judge exactly these records")
    ap.add_argument("--ids-out", help="write the sampled record ids here")
    ap.add_argument("--out", help="per-record scores (JSON)")
    ap.add_argument("--rejudge", metavar="IN", help="judge the briefs of an earlier --out again (needs --out)")
    ap.add_argument("--compare", nargs=2, metavar=("A", "B"), help="two --out files, paired by record id")
    args = ap.parse_args()
    if args.compare:
        _print_compare(*args.compare)
    elif args.rejudge:
        asyncio.run(rejudge(args.rejudge, args.out))
    elif args.regenerate:
        asyncio.run(regenerate(args.n, args.regenerate, args.lens, args.as_of, args.ids_in, args.ids_out, args.out))
    else:
        asyncio.run(main(args.n))
