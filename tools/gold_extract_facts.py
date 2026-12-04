"""Labels for the facts the extraction call keeps: is each one right? A blind sheet, then a score.

Reads a tools/bench_extract_facts run (its `on` arm's stored outputs); calls no model, spends
nothing, touches no database.

  uv run python -m tools.gold_extract_facts sheet                       # DIR/labels/sheet.csv, key.json, texts/
  uv run python -m tools.gold_extract_facts sheet --audit DIR/labels/sheet.csv   # the founder's check
  uv run python -m tools.gold_extract_facts score DIR/labels/sheet.csv --audit DIR/labels/audit.csv \\
      --freeze tools/gold_extract_facts.jsonl

The sheet holds every kept identifier, figure, place and date, plus up to 15 dropped ones per
(language, kind, reason), shuffled. It does not say which were kept. Read the article in
texts/<article_id>.txt (exactly what the model saw) and answer y / n / u (unsure); leave blank what
does not apply to the row's kind.

  identifier
    is_identifier  the article prints this exact code and it identifies a specific thing (a flight, train,
                   case, CVE, vehicle, order...), not a quantity, a year or a personal number
    kind_ok        the stated identifier_kind is right
  figure
    quantity_ok    the number, at its true magnitude, is what the span states (5 lakh -> 500000)
    unit_ok        the unit is right (blank unit = a count of things)
    counts_ok      `counts` says what the number counts in this article
    bound_ok       exact / at_least / at_most / about matches the wording (blank bound = stated plainly)
    central        the figure is about the happening the article reports, not background
  place
    is_where       this is where the happening took place (not the dateline, not a place merely mentioned)
    level_ok       the level is right
  date
    date_ok        this is the day the happening took place, per the article's words and its published date

The sensitive identifiers verify_facts refuses are written into none of sheet.csv, key.json,
audit.csv and the gold file; key.json's population only counts them. texts/ holds the article's own
words and the bench's calls.jsonl the model's raw output, either of which may carry one: both stay
outside the repository. Sheets are written and read as UTF-8 with a BOM, so a spreadsheet shows Indic
titles and its export reads back.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import random
import sys
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path

from tools import bench_extract_facts as bench
from tools import bench_extract_facts_report as rep
from tools.gold_attaches import kappa

LABELLED_KINDS = ("identifier", "figure", "place", "date")
ITEM_FIELDS = ["value", "identifier_kind", "quantity", "unit", "counts", "bound", "span", "name", "level",
               "district", "state", "occurred_at"]
KIND_FIELDS = {"identifier": ["value", "identifier_kind"], "figure": ["quantity", "unit", "counts", "bound", "span"],
               "place": ["name", "level", "district", "state"], "date": ["occurred_at"]}
ANSWER_FIELDS = ["is_identifier", "kind_ok", "quantity_ok", "unit_ok", "counts_ok", "bound_ok", "central",
                 "is_where", "level_ok", "date_ok"]
COLUMNS = ["n", "article_id", "language", "url", "title", "kind", *ITEM_FIELDS, *ANSWER_FIELDS, "note"]
ANSWERS = {"y", "n", "u"}
# Fixed before any label exists: an item is correct when every one of these is y. A row with any of
# them n is wrong (the rule needs all y); otherwise one u or blank leaves it out, counted as unsure.
CORRECT_WHEN_ALL_Y = {"identifier": ("is_identifier",), "figure": ("quantity_ok", "unit_ok", "counts_ok"),
                      "place": ("is_where",), "date": ("date_ok",)}
SECONDARY = {"identifier": ("kind_ok",), "figure": ("bound_ok", "central"), "place": ("level_ok",)}
DROPPED_PER_CELL = 15
AUDIT_SHARE, AUDIT_MIN = 0.10, 50
NEVER_WRITTEN = "identifier_sensitive"


def _status(item: dict) -> str:
    return "kept" if item["kept"] else item["reason"]


def _cell(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))  # 25000000000, never 2.5e+10: the labeller judges the magnitude
    return str(value)


def collect(out_dir: Path) -> tuple[dict[str, dict], list[tuple[dict, dict]]]:
    """Articles by id, and (article, item) for every item of the `on` arm's ok, non-warm-up calls."""
    articles = {r["id"]: r for r in bench._read(out_dir / "articles.jsonl")}
    on = [r for r in bench._read(out_dir / "calls.jsonl") if r["arm"] == "on" and r["ok"] and not r.get("warmup")]
    calls = [r for r in on if r["article"] in articles]
    if len(on) > len(calls):
        print(f"  {len(on) - len(calls)} `on` calls whose article is not in articles.jsonl are left out")
    return articles, [(articles[c["article"]], i) for c in calls for i in rep.items(c, articles[c["article"]])]


def pick(pairs: list[tuple[dict, dict]], per_cell: int, rng: random.Random) -> list[tuple[dict, dict]]:
    """Every kept item of a labelled kind, plus up to `per_cell` dropped per (language, kind, reason);
    never a sensitive one. Shuffled."""
    labelled = [(a, i) for a, i in pairs if i["kind"] in LABELLED_KINDS and i["reason"] != NEVER_WRITTEN]
    picked = [(a, i) for a, i in labelled if i["kept"]]
    cells: dict[tuple, list] = defaultdict(list)
    for a, i in labelled:
        if not i["kept"]:
            cells[(a["language"], i["kind"], i["reason"])].append((a, i))
    for cell in sorted(cells):
        picked += rng.sample(cells[cell], min(per_cell, len(cells[cell])))
    rng.shuffle(picked)
    return picked


def _write_csv(path: Path, rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)


def sheet(out_dir: Path, per_cell: int, force: bool) -> int:
    labels = out_dir / "labels"
    if (labels / "sheet.csv").exists() and not force:
        raise SystemExit(f"{labels / 'sheet.csv'} exists (answers may be typed in it); --force to overwrite")
    _, pairs = collect(out_dir)
    picked = pick(pairs, per_cell, random.Random(bench.SEED))
    (labels / "texts").mkdir(parents=True, exist_ok=True)
    rows, key_rows = [], {}
    for n, (a, i) in enumerate(picked, 1):
        rows.append({"n": n, "article_id": a["id"], "language": a["language"], "url": a["url"], "title": a["title"],
                     "kind": i["kind"], **{f: _cell(i.get(f)) for f in ITEM_FIELDS}})
        key_rows[str(n)] = {"article_id": a["id"], "text_sha256": a["text_sha256"], "language": a["language"],
                            "kind": i["kind"], "kept": i["kept"], "reason": i["reason"]}
        (labels / "texts" / f"{a['id']}.txt").write_text(f"{a['title']}\n\n{a['text']}")
    population = Counter(f"{a['language']}|{i['kind']}|{_status(i)}" for a, i in pairs)
    key = {"seed": bench.SEED, "created": datetime.now(UTC).isoformat(), "rows": key_rows,
           "population": dict(sorted(population.items()))}
    (labels / "key.json").write_text(json.dumps(key, indent=1, ensure_ascii=False))  # first: no sheet without its key
    _write_csv(labels / "sheet.csv", rows)
    print(f"  {len(rows)} rows -> {labels / 'sheet.csv'}; key.json is kept from the labeller")
    print(f"  by kind: {dict(Counter(r['kind'] for r in rows))}")
    return 0


# --- answers -------------------------------------------------------------------


def read_sheet(path: Path) -> list[dict]:
    """Rows with answers parsed to y / n / u / None; any other value raises, naming row and column."""
    with path.open(newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    for row in rows:
        for col in ANSWER_FIELDS:
            v = (row.get(col) or "").strip().lower()
            if v and v not in ANSWERS:
                raise ValueError(f"{path.name} row n={row['n']}, column {col}: {row[col]!r} is not y, n or u")
            row[col] = v or None
    return rows


def _answered(row: dict) -> bool:
    return any(row[c] for c in ANSWER_FIELDS)


def audit(sheet_path: Path, out_dir: Path, force: bool) -> int:
    path = out_dir / "labels" / "audit.csv"
    if path.exists() and not force:
        raise SystemExit(f"{path} exists (the audit's answers may be typed in it); --force to overwrite")
    rows = [r for r in read_sheet(sheet_path) if _answered(r)]
    flagged = [r for r in rows if "n" in (r[c] for c in ANSWER_FIELDS)]
    rest = [r for r in rows if r not in flagged]  # ponytail: O(n²), fine at a few thousand rows
    extra = min(len(rest), max(math.ceil(AUDIT_SHARE * len(rows)), AUDIT_MIN - len(flagged)))
    chosen = {r["n"] for r in flagged + random.Random(bench.SEED).sample(rest, extra)}
    out = [{**r, **dict.fromkeys(ANSWER_FIELDS, ""), "note": ""} for r in rows if r["n"] in chosen]  # sheet order
    path.parent.mkdir(parents=True, exist_ok=True)
    _write_csv(path, out)
    print(f"  {len(out)} rows ({len(flagged)} with an n) of {len(rows)} answered -> {path}")
    return 0


def merge(rows: list[dict], audit_rows: list[dict]) -> tuple[list[str], list[str], set[str]]:
    """Audit answers override the sheet's in place; returns both sides of every cell both answered
    and the rows the audit answered."""
    by_n = {r["n"]: r for r in audit_rows}
    mine, theirs, audited = [], [], set()
    for row in rows:
        a = by_n.get(row["n"])
        for col in ANSWER_FIELDS if a else ():
            if a[col] is None:
                continue
            if row[col] is not None:
                mine.append(row[col])
                theirs.append(a[col])
            row[col] = a[col]
            audited.add(row["n"])
    return mine, theirs, audited


# --- score ---------------------------------------------------------------------


def correct(row: dict) -> bool | None:
    """True, False, or None (unsure: a deciding answer is u or blank, and none is n)."""
    answers = [row[c] for c in CORRECT_WHEN_ALL_Y[row["kind"]]]
    if "n" in answers:
        return False
    return True if all(a == "y" for a in answers) else None


def precision(rows: list[dict]) -> dict:
    """Correct over decided; a 95% interval from a bootstrap that resamples articles."""
    by_article: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for r in rows:
        if (c := correct(r)) is not None:
            by_article[r["article_id"]][0] += c
            by_article[r["article_id"]][1] += 1
    cells = list(by_article.values())
    k, n = sum(c[0] for c in cells), sum(c[1] for c in cells)
    out = {"k": k, "n": n, "articles": len(cells), "unsure": len(rows) - n, "lo": None, "hi": None}
    if n >= bench.SMALL_N:
        rng = random.Random(bench.SEED)
        boots = []
        for _ in range(bench.RESAMPLES):
            draw = [rng.choice(cells) for _ in cells]
            boots.append(sum(c[0] for c in draw) / sum(c[1] for c in draw))
        boots.sort()
        out["lo"], out["hi"] = boots[int(0.025 * bench.RESAMPLES)], boots[int(0.975 * bench.RESAMPLES) - 1]
    return out


def _precision_text(p: dict) -> str:
    if p["lo"] is None:
        return f"{rep.share(p['k'], p['n'])}  unsure: {p['unsure']}"
    return (f"{p['k'] / p['n']:.3f} [{p['lo']:.3f}, {p['hi']:.3f}] (n={p['n']}, {p['articles']} articles)  "
            f"unsure: {p['unsure']}")


def dropped_estimate(rows: list[dict], population: dict[str, int], kind: str,
                     reason: str) -> tuple[int, int, float, int, int]:
    """(k correct, n decided, estimated correct in the labelled population, labelled population,
    unlabelled population) for one kind and reason, each language's share reweighted by its own
    population (drops are capped per language). A language with no decided label is estimated
    nothing: its population is returned apart, never added to the denominator."""
    k = n = unlabelled = total = 0
    estimate = 0.0
    for lang in sorted({key.split("|")[0] for key in population}):
        pop = population.get(f"{lang}|{kind}|{reason}", 0)
        decided = [c for r in rows if r["language"] == lang and (c := correct(r)) is not None]
        k, n = k + sum(decided), n + len(decided)
        if decided:
            estimate += sum(decided) / len(decided) * pop
            total += pop
        else:
            unlabelled += pop
    return k, n, estimate, total, unlabelled


def score(sheet_path: Path, audit_path: Path | None, key_path: Path, freeze: Path | None) -> int:
    key = json.loads(key_path.read_text())
    rows = read_sheet(sheet_path)
    audited: set[str] = set()
    if audit_path:
        mine, theirs, audited = merge(rows, read_sheet(audit_path))
        agree = sum(x == y for x, y in zip(mine, theirs, strict=True))
        print(f"  audit: {len(audited)} rows; agreement on {len(mine)} cells both answered: {agree} of {len(mine)}, "
              f"kappa {kappa(mine, theirs)}")
    rows = [r for r in rows if _answered(r)]
    for r in rows:
        k = key["rows"].get(r["n"])
        if not k or (k["article_id"], k["kind"]) != (r["article_id"], r["kind"]):
            raise SystemExit(f"{sheet_path.name} row n={r['n']}: {key_path.name} does not describe this row "
                             "(a key from another run?)")
        r.update(k)
    print(f"  {len(rows)} labelled rows")
    _print_scores(rows, key["population"])
    if freeze:
        _freeze(rows, audited, freeze)
    return 0


def _print_scores(rows: list[dict], population: dict[str, int]) -> None:
    print("\n  PRECISION of kept items (correct: " + "; ".join(
        f"{k} = {' and '.join(v)} all y" for k, v in CORRECT_WHEN_ALL_Y.items()) + ")")
    kept = [r for r in rows if r["kept"]]
    for kind in LABELLED_KINDS:
        mine = [r for r in kept if r["kind"] == kind]
        for scope in ["all", *sorted({r["language"] for r in mine})]:
            p = precision([r for r in mine if scope in ("all", r["language"])])
            print(f"  {kind:10} {scope:4} {_precision_text(p)}")
    print("\n  DROPPED items in fact correct (k of n labelled; estimated in the population)")
    for kind, reason in sorted({(r["kind"], r["reason"]) for r in rows if not r["kept"]}):
        k, n, est, pop, unlabelled = dropped_estimate(
            [r for r in rows if r["kind"] == kind and r["reason"] == reason], population, kind, reason)
        rest = f"  unlabelled population: {unlabelled}" if unlabelled else ""
        print(f"  {kind:10} {reason:26} {rep.share(k, n)}  est. {est:.0f} of {pop}{rest}")
    print("\n  SECONDARY aspects of kept items (y of y+n)")
    for kind, cols in SECONDARY.items():
        for col in cols:
            got = [r[col] for r in kept if r["kind"] == kind and r[col] in ("y", "n")]
            print(f"  {kind:10} {col:10} {rep.share(got.count('y'), len(got))}")


def _gold_line(r: dict, audited: set[str]) -> str:
    fields = {c: r[c] or None for c in KIND_FIELDS[r["kind"]]}
    if fields.get("quantity") is not None:
        fields["quantity"] = float(fields["quantity"])
    line = {"n": int(r["n"]), "article_id": r["article_id"], "url": r["url"], "language": r["language"],
            "text_sha256": r["text_sha256"], "kind": r["kind"], **fields, "kept": r["kept"],
            "reason": r["reason"], "answers": {c: r[c] for c in ANSWER_FIELDS}, "note": r["note"],
            "source": "audit" if r["n"] in audited else "model"}
    return json.dumps(line, ensure_ascii=False) + "\n"


def _freeze(rows: list[dict], audited: set[str], path: Path) -> None:
    """Every line is built before anything is written, and the file is replaced whole: a row that
    fails leaves the old gold file as it was."""
    text = "".join(_gold_line(r, audited) for r in rows)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text)
    tmp.replace(path)
    print(f"\n  froze {len(rows)} rows -> {path}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sheet")
    s.add_argument("--dir", type=Path, default=bench.DEFAULT_DIR)
    s.add_argument("--dropped-per-cell", type=int, default=DROPPED_PER_CELL)
    s.add_argument("--force", action="store_true", help="overwrite an existing sheet.csv (or, with --audit, audit.csv)")
    s.add_argument("--audit", type=Path, metavar="SHEET.csv", help="write labels/audit.csv from a labelled sheet")
    sc = sub.add_parser("score")
    sc.add_argument("sheet", type=Path)
    sc.add_argument("--audit", type=Path)
    sc.add_argument("--key", type=Path, help="default: key.json beside the sheet")
    sc.add_argument("--freeze", type=Path)
    a = ap.parse_args()
    if a.cmd == "sheet":
        return audit(a.audit, a.dir, a.force) if a.audit else sheet(a.dir, a.dropped_per_cell, a.force)
    return score(a.sheet, a.audit, a.key or a.sheet.parent / "key.json", a.freeze)


if __name__ == "__main__":
    sys.exit(main())
