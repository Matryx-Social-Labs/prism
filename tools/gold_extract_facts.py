"""Labels for the facts the extraction call keeps: is each one right? A blind sheet, then a score.

Reads a tools/bench_extract_facts run (its `on` arm's stored outputs); calls no model, spends
nothing, touches no database.

  uv run python -m tools.gold_extract_facts sheet                       # DIR/labels/sheet.csv + texts/, DIR/key.json
  uv run python -m tools.gold_extract_facts sheet --audit DIR/labels/sheet.csv [--per-kind 100]  # the founder's check
  uv run python -m tools.gold_extract_facts score DIR/labels/sheet.csv --audit DIR/labels/audit.csv \\
      --freeze tools/gold_extract_facts.jsonl

labels/ (sheet.csv and texts/) goes to the labeller; key.json, which says which items were kept, sits
in DIR and never goes with it.

The sheet holds every kept identifier, figure, place and date, plus up to 15 dropped ones per
(language, kind, reason), shuffled. It does not say which were kept. Read the article in
texts/<article_id>.txt (exactly what the model saw) and answer y / n / u (unsure); leave blank what
does not apply to the row's kind. A deciding `n` or `u` makes the row wrong; otherwise a blank
deciding cell leaves it unlabelled (left out, and counted).

The audit sheet holds every answered row with an `n` in any column (any stratum), plus, per kind, up
to --per-kind rows drawn at random from the `feeds` stratum's kept rows the labeller judged correct
with no `n` anywhere (the rows with an `n` are all audited already). It is blind and in the sheet's
order. A drawn row the founder leaves blank counts as not confirmed.

Precision is printed twice per kind and stratum: the labeller's answers alone, and with the audit's
answers over them. The audit re-judges every `n` but only a draw of the `y` rows, so the merged figure
rises more easily than it falls: the verdict (identifiers and figures, `feeds` stratum) is read on the
lower of the two.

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
import random
import sys
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path

from tools import bench_extract_facts as bench
from tools import bench_extract_facts_report as rep

LABELLED_KINDS = ("identifier", "figure", "place", "date")
KIND_FIELDS = {"identifier": ["value", "identifier_kind"], "figure": ["quantity", "unit", "counts", "bound", "span"],
               "place": ["name", "name_en", "level", "district", "state"], "date": ["occurred_at"]}
# Fixed before any label exists: an item is correct when every one of these deciding cells is y.
# A deciding `n` or `u` makes the row wrong; otherwise a blank deciding cell leaves it unlabelled (left out, and counted).
CORRECT_WHEN_ALL_Y = {"identifier": ("is_identifier",), "figure": ("quantity_ok", "unit_ok", "counts_ok"),
                      "place": ("is_where",), "date": ("date_ok",)}
SECONDARY = {"identifier": ("kind_ok",), "figure": ("bound_ok", "central"), "place": ("level_ok",)}
ITEM_FIELDS = [f for fields in KIND_FIELDS.values() for f in fields]
ANSWER_FIELDS = [c for kind in KIND_FIELDS for c in (*CORRECT_WHEN_ALL_Y[kind], *SECONDARY.get(kind, ()))]
COLUMNS = ["n", "article_id", "language", "url", "title", "kind", *ITEM_FIELDS, *ANSWER_FIELDS, "note"]
ANSWERS = {"y", "n", "u"}
DROPPED_PER_CELL = 15
AUDIT_PER_KIND = 100
NEVER_WRITTEN = "identifier_sensitive"
# The decision rule, fixed in the task file before any label exists. Place and date are reported, not gated.
GATED = ("identifier", "figure")
PASS_POINT, PASS_LOWER, PASS_ITEMS, PASS_ARTICLES = 0.95, 0.92, 200, 60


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
    return articles, [(articles[c["article"]], {**i, "stratum": c["stratum"]})
                      for c in calls for i in rep.items(c, articles[c["article"]])]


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


# A spreadsheet runs a cell opening with one of these; titles and spans are the publisher's. A quote in
# front makes it text; a cell already opening with quotes before one gets one more, so reading strips exactly one.
FORMULA_START = ("=", "+", "-", "@", "\t", "\r")


def _quoted(value: object) -> str:
    s = "" if value is None else str(value)
    return f"'{s}" if s.lstrip("'").startswith(FORMULA_START) else s


def _unquoted(s: str) -> str:
    return s[1:] if s.startswith("'") and s.lstrip("'").startswith(FORMULA_START) else s


def _write_csv(path: Path, rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows({k: _quoted(v) for k, v in r.items()} for r in rows)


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
                            "kind": i["kind"], "kept": i["kept"], "reason": i["reason"], "stratum": i["stratum"],
                            "item": {f: i.get(f) for f in KIND_FIELDS[i["kind"]]}}  # score reads these, never the sheet's
        (labels / "texts" / f"{a['id']}.txt").write_text(f"{a['title']}\n\n{a['text']}", encoding="utf-8")
    population = Counter(f"{a['language']}|{i['kind']}|{_status(i)}" for a, i in pairs)
    key = {"seed": bench.SEED, "created": datetime.now(UTC).isoformat(), "rows": key_rows,
           "population": dict(sorted(population.items()))}
    key_path = out_dir / "key.json"  # never in labels/, the folder the labeller gets
    key_path.write_text(json.dumps(key, indent=1, ensure_ascii=False), encoding="utf-8")  # first: no sheet without its key
    _write_csv(labels / "sheet.csv", rows)
    print(f"  {len(rows)} rows -> {labels / 'sheet.csv'}")
    print(f"  give the labeller {labels / 'sheet.csv'} and {labels / 'texts'}/ only; never {key_path} "
          "(it says which items were kept)")
    print(f"  by kind: {dict(Counter(r['kind'] for r in rows))}")
    return 0


# --- answers -------------------------------------------------------------------


def read_sheet(path: Path) -> list[dict]:
    """Rows with answers parsed to y / n / u / None; any other value raises, naming row and column."""
    with path.open(newline="", encoding="utf-8-sig") as f:
        rows = [{k: _unquoted(v) if isinstance(v, str) else v for k, v in r.items()} for r in csv.DictReader(f)]
    for row in rows:
        for col in ANSWER_FIELDS:
            v = (row.get(col) or "").strip().lower()
            if v and v not in ANSWERS:
                raise ValueError(f"{path.name} row n={row['n']}, column {col}: {row[col]!r} is not y, n or u")
            row[col] = v or None
    return rows


def _answered(row: dict) -> bool:
    return any(row[c] for c in ANSWER_FIELDS)


def _has_n(row: dict) -> bool:
    return "n" in (row[c] for c in ANSWER_FIELDS)


def read_key(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def key_of(rows: list[dict], key: dict, key_path: Path, sheet_name: str) -> dict[str, dict]:
    """The key's entry for every sheet row, answered or not; raises naming the row when the key does
    not describe it, and on a key from before the key held the items' own fields."""
    out = {}
    for r in rows:
        k = key["rows"].get(r["n"])
        if not k or (k["article_id"], k["kind"]) != (r["article_id"], r["kind"]):
            raise SystemExit(f"{sheet_name} row n={r['n']}: {key_path.name} does not describe this row "
                             "(a key from another run?)")
        if "item" not in k:
            raise SystemExit(f"{key_path} predates the items' own fields in the key: regenerate the sheet "
                             "(sheet --force) and label it again")
        out[r["n"]] = k
    return out


def audit(sheet_path: Path, out_dir: Path, force: bool, per_kind: int = AUDIT_PER_KIND) -> int:
    path = out_dir / "labels" / "audit.csv"
    if path.exists() and not force:
        raise SystemExit(f"{path} exists (the audit's answers may be typed in it); --force to overwrite")
    every = read_sheet(sheet_path)
    key_path = out_dir / "key.json"
    key = key_of(every, read_key(key_path), key_path, sheet_path.name)
    rows = [r for r in every if _answered(r)]
    chosen = {r["n"] for r in rows if _has_n(r)}
    rng = random.Random(bench.SEED)
    for kind in LABELLED_KINDS:
        pool = [r["n"] for r in rows if r["kind"] == kind and key[r["n"]]["kept"] and key[r["n"]]["stratum"] == "feeds"
                and correct(r) and not _has_n(r)]
        chosen |= set(rng.sample(pool, min(per_kind, len(pool))))
    out = [{**r, **dict.fromkeys(ANSWER_FIELDS, ""), "note": ""} for r in rows if r["n"] in chosen]  # sheet order
    path.parent.mkdir(parents=True, exist_ok=True)
    _write_csv(path, out)
    print(f"  {len(out)} rows ({sum(map(_has_n, rows))} with an n, the rest drawn up to {per_kind} per kind from "
          f"`feeds` kept rows judged correct) of {len(rows)} answered -> {path}")
    return 0


def merge(rows: list[dict], audit_rows: list[dict]) -> dict[str, dict]:
    """Audit answers override the sheet's in place; returns a copy of the labeller's row, as it was,
    for every row the audit answered. Raises naming the row when an audit row is not the sheet's."""
    by_n = {r["n"]: r for r in rows}
    before = {}
    for a in audit_rows:
        row = by_n.get(a["n"])
        if not row or (a["article_id"], a["kind"]) != (row["article_id"], row["kind"]):
            raise SystemExit(f"audit row n={a['n']}: its article_id and kind are not the sheet's row n={a['n']}")
        if not _answered(a):
            continue
        before[row["n"]] = dict(row)
        for col in ANSWER_FIELDS:
            if a[col] is not None:
                row[col] = a[col]
    return before


def _print_audit(rows: list[dict], before: dict[str, dict], audit_rows: list[dict]) -> None:
    """Both directions: how many random labeller-correct rows the founder confirmed (a drawn row he
    left blank counts in n, never as confirmed), and every flip."""
    print(f"\n  AUDIT: {len(before)} rows answered by the founder")
    by_n = {r["n"]: r for r in rows}
    for kind in LABELLED_KINDS:
        mine = [(b, by_n[n]) for n, b in before.items() if b["kind"] == kind]
        drawn = [a["n"] for a in audit_rows if a["kind"] == kind and (b := before.get(a["n"], by_n[a["n"]]))["kept"]
                 and correct(b) and not _has_n(b)]
        confirmed = sum(n in before and correct(by_n[n]) is True for n in drawn)
        print(f"  {kind:10} random audited correct rows: founder confirmed {confirmed} of {len(drawn)} "
              f"({sum(n not in before for n in drawn)} unanswered)")
        for col in CORRECT_WHEN_ALL_Y[kind]:
            flips = Counter(f"{b[col]}→{r[col]}" for b, r in mine if b[col] and r[col] and b[col] != r[col])
            print(f"  {kind:10} {col:13} flips {dict(sorted(flips.items()))}")


# --- score ---------------------------------------------------------------------


def correct(row: dict) -> bool | None:
    """True (every deciding answer y), False (any n or u), or None (unlabelled: a blank one, no n or u)."""
    answers = [row[c] for c in CORRECT_WHEN_ALL_Y[row["kind"]]]
    if "n" in answers or "u" in answers:
        return False
    return None if None in answers else True


def precision(rows: list[dict]) -> dict:
    """Correct over decided; a 95% interval from a bootstrap that resamples articles."""
    by_article: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for r in rows:
        if (c := correct(r)) is not None:
            by_article[r["article_id"]][0] += c
            by_article[r["article_id"]][1] += 1
    cells = list(by_article.values())
    k, n = sum(c[0] for c in cells), sum(c[1] for c in cells)
    _, lo, hi, _ = rep.ratio_ci([(c[0], c[1]) for c in cells]) if n >= bench.SMALL_N else (None, None, None, 0)
    return {"k": k, "n": n, "articles": len(cells), "unlabelled": len(rows) - n, "lo": lo, "hi": hi}


def _precision_text(p: dict, distinct: int | None = None) -> str:
    head = rep.share(p["k"], p["n"]) if p["lo"] is None else f"{p['k'] / p['n']:.3f} [{p['lo']:.3f}, {p['hi']:.3f}]"
    values = f", {distinct} distinct values" if distinct is not None else ""
    return f"{head} ({p['n']} items, {p['articles']} articles{values})  unlabelled: {p['unlabelled']}"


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
    key, rows = read_key(key_path), read_sheet(sheet_path)
    keys = key_of(rows, key, key_path, sheet_path.name)
    for r in rows:
        r.update(keys[r["n"]])
    blank = Counter(r["kind"] for r in rows if not _answered(r))
    print(f"  {len(rows)} sheet rows; blank rows (left out) by kind {dict(sorted(blank.items()))}")
    before: dict[str, dict] = {}
    if audit_path:
        audit_rows = read_sheet(audit_path)
        before = merge(rows, audit_rows)
        _print_audit(rows, before, audit_rows)
    rows = [r for r in rows if _answered(r)]
    print(f"  {len(rows)} labelled rows")
    _print_scores(rows, key["population"], {r["n"]: before.get(r["n"], r) for r in rows})
    if freeze:
        _freeze(rows, set(before), freeze)
    return 0


def verdict(p: dict) -> str:
    """PASS at point >= 0.95 and lower bound >= 0.92 with >= 200 items in >= 60 articles; FAIL at upper
    bound < 0.95; anything else (no interval included) undecided."""
    if p["lo"] is None:
        return "undecided"
    if (p["k"] / p["n"] >= PASS_POINT and p["lo"] >= PASS_LOWER and p["n"] >= PASS_ITEMS
            and p["articles"] >= PASS_ARTICLES):
        return "PASS"
    return "FAIL" if p["hi"] < PASS_POINT else "undecided"


def _print_scores(rows: list[dict], population: dict[str, int], labeller: dict[str, dict]) -> None:
    """`labeller`: each row as the labeller answered it, before the audit's answers."""
    print("\n  PRECISION of kept items (correct: " + "; ".join(
        f"{k} = {' and '.join(v)} all y" for k, v in CORRECT_WHEN_ALL_Y.items()) + ")")
    kept = [r for r in rows if r["kept"]]
    for stratum in sorted({r["stratum"] for r in kept}):
        print(f"  ===== stratum: {stratum} =====")
        for kind in LABELLED_KINDS:
            mine = [r for r in kept if r["kind"] == kind and r["stratum"] == stratum]
            for scope in ["all", *sorted({r["language"] for r in mine})]:
                these = [r for r in mine if scope in ("all", r["language"])]
                distinct = (len({r["item"]["value"].casefold() for r in these if correct(r) is not None})
                            if kind == "identifier" else None)
                print(f"  {kind:10} {scope:4} {_precision_text(precision(these), distinct)}")
            merged, alone = precision(mine), precision([labeller[r["n"]] for r in mine])
            print(f"  {kind:10} labeller only {_precision_text(alone)}")
            if stratum == "feeds" and kind in GATED:
                which, p = min((("merged", merged), ("labeller only", alone)),
                               key=lambda x: x[1]["k"] / x[1]["n"] if x[1]["n"] else 0)
                print(f"  {kind:10} VERDICT {verdict(p)} on the {which} (the lower of merged and labeller only)")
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
    line = {"n": int(r["n"]), "article_id": r["article_id"], "url": r["url"], "language": r["language"],
            "text_sha256": r["text_sha256"], "kind": r["kind"], **r["item"], "kept": r["kept"],
            "reason": r["reason"], "answers": {c: r[c] for c in ANSWER_FIELDS}, "note": r["note"],
            "source": "audit" if r["n"] in audited else "model"}
    return json.dumps(line, ensure_ascii=False) + "\n"


def _freeze(rows: list[dict], audited: set[str], path: Path) -> None:
    """Every line is built before anything is written, and the file is replaced whole: a row that
    fails leaves the old gold file as it was."""
    text = "".join(_gold_line(r, audited) for r in rows)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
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
    s.add_argument("--per-kind", type=int, default=AUDIT_PER_KIND,
                   help="with --audit: random kept rows the labeller judged correct, per kind")
    sc = sub.add_parser("score")
    sc.add_argument("sheet", type=Path)
    sc.add_argument("--audit", type=Path)
    sc.add_argument("--key", type=Path, help="default: key.json in the bench folder (the sheet's folder's parent)")
    sc.add_argument("--freeze", type=Path)
    a = ap.parse_args()
    if a.cmd == "sheet":
        return audit(a.audit, a.dir, a.force, a.per_kind) if a.audit else sheet(a.dir, a.dropped_per_cell, a.force)
    return score(a.sheet, a.audit, a.key or a.sheet.parent.parent / "key.json", a.freeze)


if __name__ == "__main__":
    sys.exit(main())
