"""tools/gold_extract_facts: the label sheet is blind and the score is honest. No model, no network."""

import codecs
import csv
import json

import pytest

from common.config import get_settings
from tools import bench_extract_facts as bench
from tools import gold_extract_facts as gx

SENSITIVE = "1234 5678 9012"
TITLE = "Flight FZ1073 diverted to Kochi"
TEXT = (f"Flight FZ1073 landed in Kochi after 174 passengers were held. Aadhaar {SENSITIVE} was leaked. "
        "Train 12951 was late.")


@pytest.fixture(autouse=True)
def facts_on(monkeypatch):
    monkeypatch.setenv("PRISM_EXTRACT_FACTS", "on")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _article(i: int, language: str = "en") -> dict:
    return {"id": f"a{i}", "url": f"https://x.test/{i}", "source": "thehindu", "language": language, "title": TITLE,
            "published_at": "2026-12-01", "tier": "body", "words": 20, "text": TEXT, "text_sha256": f"sha{i}",
            "stratum": "feeds", "group": None}


SHARED = {
    "headline_summary": "A flight was diverted.",
    "identifiers": [{"kind": "flight", "value": "FZ1073"}, {"value": SENSITIVE}, {"kind": "train", "value": "12951"},
                    {"value": "QQ9001"}, {"value": "QQ9002"}, {"value": "QQ9003"}],
    "figures": [{"quantity": 174, "counts": "passengers", "span": "174 passengers were held"},
                {"quantity": 9, "counts": "dead", "span": "nine people died"}],
    "place": {"name": "Kochi"}, "occurred_at": "2026-12-01", "form": "report",
}


def _call(article: str, arm: str = "on", *, ok: bool = True, warmup: bool = False) -> dict:
    return {"article": article, "language": "en", "stratum": "feeds", "arm": arm, "warmup": warmup, "ok": ok,
            "attempts": [], "output": {"shared": SHARED} if ok else None}


@pytest.fixture
def run_dir(tmp_path):
    bench._append(tmp_path / "articles.jsonl", [_article(0), _article(1)])
    bench._append(tmp_path / "calls.jsonl", [
        _call("a0"), _call("a0", "base"), _call("a1", warmup=True), _call("a1", ok=False),
    ])
    return tmp_path


def _sheet_rows(path) -> list[dict]:
    with path.open(newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


# --- sheet ---------------------------------------------------------------------


def test_the_sheet_is_blind_and_holds_every_kept_item_and_capped_drops(run_dir):
    _, pairs = gx.collect(run_dir)

    gx.sheet(run_dir, per_cell=2, force=False)

    labels = run_dir / "labels"
    rows = _sheet_rows(labels / "sheet.csv")
    key = json.loads((run_dir / "key.json").read_text())
    header = (labels / "sheet.csv").read_text(encoding="utf-8-sig").splitlines()[0].split(",")
    assert (labels / "sheet.csv").read_bytes().startswith(codecs.BOM_UTF8), "so a spreadsheet shows Indic titles"
    assert header == gx.COLUMNS
    assert not {"kept", "reason", "arm"} & set(header)
    assert all(r[c] == "" for r in rows for c in gx.ANSWER_FIELDS)
    assert {r["article_id"] for r in rows} == {"a0"}, "base, warm-up and failed calls are not labelled"
    kept = [(i["kind"], i.get("value") or i.get("name") or i.get("span") or i.get("occurred_at"))
            for _, i in pairs if i["kept"] and i["kind"] != "form"]
    assert sorted(kept) == sorted((r["kind"], r["value"] or r["name"] or r["span"] or r["occurred_at"])
                                  for r in rows if key["rows"][r["n"]]["kept"])
    dropped = [v for v in key["rows"].values() if not v["kept"]]
    assert sorted(v["reason"] for v in dropped) == ["figure_not_verbatim", "identifier_not_verbatim",
                                                   "identifier_not_verbatim"], "3 not-verbatim codes capped at 2"
    assert "form" not in {r["kind"] for r in rows}
    assert {v["stratum"] for v in key["rows"].values()} == {"feeds"}
    assert next(r for r in rows if r["kind"] == "figure" and r["counts"] == "passengers")["quantity"] == "174"
    by_n = {r["n"]: r for r in rows}
    fig = next(v for n, v in key["rows"].items() if by_n[n]["counts"] == "passengers")
    assert fig["item"] == {"quantity": 174.0, "unit": None, "counts": "passengers", "bound": None,
                           "span": "174 passengers were held"}, "the item's own fields, as items() gave them"
    assert all(set(v["item"]) == set(gx.KIND_FIELDS[v["kind"]]) for v in key["rows"].values())


def test_the_columns_are_derived_in_the_sheets_order():
    assert gx.COLUMNS == [
        "n", "article_id", "language", "url", "title", "kind", "value", "identifier_kind", "quantity", "unit",
        "counts", "bound", "span", "name", "name_en", "level", "district", "state", "occurred_at", "is_identifier", "kind_ok",
        "quantity_ok", "unit_ok", "counts_ok", "bound_ok", "central", "is_where", "level_ok", "date_ok", "note"]


def test_a_sensitive_identifier_is_in_no_file_but_is_counted(run_dir):
    gx.sheet(run_dir, per_cell=15, force=False)

    labels = run_dir / "labels"
    for path in [labels / "sheet.csv", run_dir / "key.json"]:
        assert SENSITIVE not in path.read_text() and "[refused]" not in path.read_text()
    key = json.loads((run_dir / "key.json").read_text())
    assert "identifier_sensitive" not in {v["reason"] for v in key["rows"].values()}
    assert key["population"]["en|identifier|identifier_sensitive"] == 1
    assert key["population"]["en|identifier|identifier_not_verbatim"] == 3
    assert key["population"]["en|identifier|kept"] == 2
    assert key["seed"] == bench.SEED


def test_texts_hold_what_the_model_saw(run_dir):
    gx.sheet(run_dir, per_cell=15, force=False)

    assert (run_dir / "labels" / "texts" / "a0.txt").read_text() == f"{TITLE}\n\n{TEXT}"
    assert [p.name for p in (run_dir / "labels" / "texts").iterdir()] == ["a0.txt"]


def test_an_existing_sheet_is_kept_unless_forced(run_dir):
    gx.sheet(run_dir, per_cell=15, force=False)
    (run_dir / "labels" / "sheet.csv").write_text("typed answers")

    with pytest.raises(SystemExit, match="--force"):
        gx.sheet(run_dir, per_cell=15, force=False)
    assert (run_dir / "labels" / "sheet.csv").read_text() == "typed answers"

    gx.sheet(run_dir, per_cell=15, force=True)
    assert (run_dir / "labels" / "sheet.csv").read_text(encoding="utf-8-sig").startswith("n,article_id")


def test_the_key_is_written_before_the_sheet(run_dir, monkeypatch):
    def fail(path, rows):
        raise OSError("disk full")

    monkeypatch.setattr(gx, "_write_csv", fail)

    with pytest.raises(OSError):
        gx.sheet(run_dir, per_cell=15, force=False)
    assert (run_dir / "key.json").exists() and not (run_dir / "labels" / "sheet.csv").exists()


def test_the_key_sits_in_the_bench_folder_never_in_the_labellers_folder(run_dir, capsys, monkeypatch):
    # F5 (final review): labels/ is handed to the labeller; key.json says which items were kept.
    gx.sheet(run_dir, per_cell=15, force=False)

    assert (run_dir / "key.json").exists() and not (run_dir / "labels" / "key.json").exists()
    out = capsys.readouterr().out
    assert (f"give the labeller {run_dir / 'labels' / 'sheet.csv'} and {run_dir / 'labels' / 'texts'}/ only; "
            f"never {run_dir / 'key.json'}") in out
    monkeypatch.setattr("sys.argv", ["gx", "score", str(run_dir / "labels" / "sheet.csv")])
    assert gx.main() == 0, "score finds the key in the bench folder by default"


def test_the_sheet_counts_calls_whose_article_is_missing(run_dir, capsys):
    bench._append(run_dir / "calls.jsonl", [_call("a9")])

    gx.sheet(run_dir, per_cell=15, force=False)

    assert "1 `on` calls whose article is not in articles.jsonl are left out" in capsys.readouterr().out


# --- audit ---------------------------------------------------------------------


def _write(path, rows: list[dict]) -> None:
    """As a spreadsheet exports it: UTF-8 with a BOM."""
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=gx.COLUMNS, restval="")
        w.writeheader()
        w.writerows(rows)


@pytest.mark.parametrize("text", ["=HYPERLINK(\"https://evil.test\")", "+1", "-3.5 degrees", "@SUM(A1)", "\tx", "\rx",
                                  "'=already quoted", "'plain quote", "plain"])
def test_a_publisher_cell_that_a_spreadsheet_would_run_is_written_quoted_and_read_back_as_it_was(tmp_path, text):
    # Review (PR #309): titles and spans are the publisher's; a cell opening with = + - @ runs as a formula.
    path = tmp_path / "sheet.csv"
    row = {**dict.fromkeys(gx.COLUMNS, ""), "n": "1", "title": text, "span": text}

    gx._write_csv(path, [row])
    gx._write_csv(path, gx.read_sheet(path))  # the audit writes rows it read: never quoted twice

    cell = _sheet_rows(path)[0]["title"]
    assert cell == (f"'{text}" if text.lstrip("'")[:1] in ("=", "+", "-", "@", "\t", "\r") else text)
    back = gx.read_sheet(path)[0]
    assert (back["title"], back["span"]) == (text, text)


def test_the_audit_holds_every_n_and_a_random_draw_of_correct_kept_rows_per_kind(tmp_path):
    y3 = {"quantity_ok": "y", "unit_ok": "y", "counts_ok": "y"}
    specs = ([_ident("y", note="model says")] * 30 + [_ident("n")] * 3 + [_ident("u")]
             + [_ident("y", kept=False, reason="identifier_not_verbatim")] * 6
             + [_fig(**y3)] * 10 + [_fig(**y3, central="n")]  # an n outside the deciding columns: audited too
             + [_ident("")])  # unanswered: never audited
    sheet = _labelled(tmp_path, specs)

    gx.audit(sheet, tmp_path, force=False, per_kind=5)

    out = _sheet_rows(tmp_path / "labels" / "audit.csv")
    ns = [int(r["n"]) for r in out]
    assert ns == sorted(ns), "the sheet's order"
    assert {31, 32, 33, 51} <= set(ns)
    assert len([n for n in ns if n <= 30]) == 5 and len([n for n in ns if 41 <= n <= 50]) == 5
    assert len(ns) == 14, "never the labeller's u, a dropped row or an unanswered one"
    assert all(r[c] == "" for r in out for c in [*gx.ANSWER_FIELDS, "note"])
    gx.audit(sheet, tmp_path, force=True, per_kind=5)
    assert [int(r["n"]) for r in _sheet_rows(tmp_path / "labels" / "audit.csv")] == ns, "seeded"
    gx.audit(sheet, tmp_path, force=True, per_kind=100)
    assert {int(r["n"]) for r in _sheet_rows(tmp_path / "labels" / "audit.csv")} == {*range(1, 34), *range(41, 52)}


def test_the_audit_draws_from_the_feeds_stratum_and_keeps_every_n(tmp_path):
    # F8 (final review): the draw is per kind from `feeds`; a row with an n is audited from any stratum.
    sheet = _labelled(tmp_path, [_ident("y"), _ident("y", stratum="urls"), _ident("n", stratum="urls")])

    gx.audit(sheet, tmp_path, force=False, per_kind=100)

    assert [int(r["n"]) for r in _sheet_rows(tmp_path / "labels" / "audit.csv")] == [1, 3]


def test_an_existing_audit_is_kept_unless_forced(tmp_path):
    sheet = _labelled(tmp_path, [_ident("y")])
    gx.audit(sheet, tmp_path, force=False)
    (tmp_path / "labels" / "audit.csv").write_text("the founder's answers")

    with pytest.raises(SystemExit, match="--force"):
        gx.audit(sheet, tmp_path, force=False)
    assert (tmp_path / "labels" / "audit.csv").read_text() == "the founder's answers"

    gx.audit(sheet, tmp_path, force=True)
    assert len(_sheet_rows(tmp_path / "labels" / "audit.csv")) == 1


# --- score ---------------------------------------------------------------------


def _labelled(tmp_path, specs: list[dict], population: dict | None = None, name: str = "sheet.csv"):
    """specs: article_id, language, kind, kept, reason, plus any sheet column; `item` overrides the
    key's item fields (default: the sheet's, quantity as a number)."""
    rows, key = [], {}
    for n, s in enumerate(specs, 1):
        rows.append({"n": n, "url": f"https://x.test/{s['article_id']}", **{k: v for k, v in s.items()
                                                                            if k in gx.COLUMNS}})
        item = {f: float(s[f]) if f == "quantity" and s.get(f) else s.get(f) for f in gx.KIND_FIELDS[s["kind"]]}
        key[str(n)] = {"article_id": s["article_id"], "text_sha256": "sha", "language": s["language"],
                       "kind": s["kind"], "kept": s["kept"], "reason": s["reason"], "stratum": s.get("stratum", "feeds"),
                       "item": {**item, **s.get("item", {})}}
    _write(tmp_path / name, rows)
    (tmp_path / "key.json").write_text(json.dumps({"seed": 7, "rows": key, "population": population or {}}))
    return tmp_path / name


def _ident(answer: str, article: str = "a0", language: str = "en", **kw) -> dict:
    return {"article_id": article, "language": language, "kind": "identifier", "kept": True, "reason": None,
            "value": "FZ1073", "is_identifier": answer, **kw}


def _fig(language: str = "en", kept: bool = True, reason: str | None = None, article: str = "a0",
         **answers) -> dict:
    return {"article_id": article, "language": language, "kind": "figure", "kept": kept, "reason": reason,
            "quantity": "174", "span": "174 passengers", **answers}


def test_correctness_rules():
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": "y"}) is True
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "n", "counts_ok": "y"}) is False
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": "u"}) is False
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": None}) is None
    # Y1 (round 3): a u beside a blank deciding cell was unlabelled; any n or u now makes the row wrong.
    assert gx.correct({"kind": "figure", "quantity_ok": "u", "unit_ok": "y", "counts_ok": None}) is False
    assert gx.correct({"kind": "figure", "quantity_ok": "n", "unit_ok": "y", "counts_ok": None}) is False
    assert gx.correct({"kind": "identifier", "is_identifier": "y"}) is True
    assert gx.correct({"kind": "place", "is_where": "n"}) is False
    assert gx.correct({"kind": "date", "date_ok": "u"}) is False


def test_score_counts_u_as_wrong_and_a_blank_as_unlabelled(tmp_path, capsys):
    specs = [_ident("y")] * 7 + [_ident("y", value="fz1073", article="a1"), _ident("n", value="QQ1")] + [
        _ident("n")] * 2 + [_ident("u"), _ident("", kind_ok="y")] + [
        _fig(quantity_ok="y", unit_ok="n", counts_ok="y"), _fig(quantity_ok=" Y ", unit_ok="y", counts_ok="y"),
        _fig(quantity_ok="y", unit_ok="y", counts_ok="u", bound_ok="y", central="n"),
        _fig(quantity_ok="y", unit_ok="y", note="counts left blank")]
    sheet = _labelled(tmp_path, specs)

    assert gx.score(sheet, None, tmp_path / "key.json", None) == 0

    out = capsys.readouterr().out
    assert "identifier all  8 of 12 (12 items, 2 articles, 2 distinct values)  unlabelled: 1" in out
    assert "figure     all  1 of 3 (3 items, 1 articles)  unlabelled: 1" in out
    assert "figure     bound_ok   1 of 1" in out and "figure     central    0 of 1" in out


def test_the_interval_resamples_articles_and_is_seeded():
    rows = ([{"article_id": "a", "kind": "identifier", "is_identifier": "y"}] * 15
            + [{"article_id": "b", "kind": "identifier", "is_identifier": "n"}] * 15)

    p = gx.precision(rows)

    assert (p["k"], p["n"], p["articles"]) == (15, 30, 2)
    assert (p["lo"], p["hi"]) == (0.0, 1.0), "by item it would be about [0.33, 0.67]"
    assert gx.precision(rows) == p
    assert gx.precision(rows[:29])["lo"] is None, "below 30, no interval"


def test_dropped_items_are_reweighted_by_each_languages_population(tmp_path, capsys):
    drop = {"kept": False, "reason": "figure_not_verbatim"}
    y = {"quantity_ok": "y", "unit_ok": "y", "counts_ok": "y"}
    n = {"quantity_ok": "n", "unit_ok": "y", "counts_ok": "y"}
    specs = [_fig("en", **drop, **y)] * 2 + [_fig("en", **drop, **n)] * 2 + [_fig("hi", **drop, **y)]
    population = {"en|figure|figure_not_verbatim": 100, "hi|figure|figure_not_verbatim": 10, "en|figure|kept": 50,
                  "ta|figure|figure_not_verbatim": 40}  # no decided label in ta: estimated nothing, shown apart
    sheet = _labelled(tmp_path, specs, population)

    gx.score(sheet, None, tmp_path / "key.json", None)

    out = capsys.readouterr().out
    assert "figure     figure_not_verbatim        3 of 5  est. 60 of 110  unlabelled population: 40\n" in out


def test_a_bad_answer_raises_naming_row_and_column(tmp_path):
    sheet = _labelled(tmp_path, [_fig(quantity_ok="y", unit_ok="y", counts_ok="y"),
                                 _fig(quantity_ok="y", unit_ok="yes", counts_ok="y")])

    with pytest.raises(ValueError, match="row n=2, column unit_ok: 'yes'"):
        gx.score(sheet, None, tmp_path / "key.json", None)


def test_precision_is_printed_per_stratum(tmp_path, capsys):
    sheet = _labelled(tmp_path, [_ident("y", stratum="urls"), _ident("n", stratum="urls"), _ident("y"),
                                 _ident("y", stratum="feeds")])

    gx.score(sheet, None, tmp_path / "key.json", None)

    out = capsys.readouterr().out
    feeds, urls = out.index("===== stratum: feeds ====="), out.index("===== stratum: urls =====")
    assert "identifier all  2 of 2" in out[feeds:urls] and "identifier all  1 of 2" in out[urls:]


@pytest.mark.parametrize("field", ["article_id", "kind"])
@pytest.mark.parametrize("second", ["y", ""])
def test_a_key_that_does_not_describe_the_row_is_refused(tmp_path, field, second):
    sheet = _labelled(tmp_path, [_ident("y"), _ident(second, article="a1")])
    key = json.loads((tmp_path / "key.json").read_text())
    key["rows"]["2"][field] = "zz"
    (tmp_path / "key.json").write_text(json.dumps(key))

    with pytest.raises(SystemExit, match="sheet.csv row n=2: key.json does not describe this row"):
        gx.score(sheet, None, tmp_path / "key.json", None)


def test_a_failing_freeze_leaves_the_old_gold_file_whole(tmp_path, monkeypatch):
    # Y3 (round 3): the gold line no longer parses the sheet's quantity, so the failure is injected.
    sheet = _labelled(tmp_path, [_ident("y"), _fig(quantity_ok="y", unit_ok="y", counts_ok="y")])
    frozen = tmp_path / "gold.jsonl"
    frozen.write_text("old\n")
    real = gx._gold_line

    def fail_second(r, audited):
        if r["n"] == "2":
            raise ValueError("row 2")
        return real(r, audited)

    monkeypatch.setattr(gx, "_gold_line", fail_second)

    with pytest.raises(ValueError):
        gx.score(sheet, None, tmp_path / "key.json", frozen)

    assert frozen.read_text() == "old\n"
    assert not (tmp_path / "gold.jsonl.tmp").exists()


def test_the_audit_reads_both_directions_and_freeze_round_trips_without_text(tmp_path, capsys):
    y3 = {"quantity_ok": "y", "unit_ok": "y", "counts_ok": "y"}
    specs = [_ident("y"), _ident("y", note="looks right"), _ident("y"), _ident("y"), _ident("n"), _fig(**y3),
             _ident("y", kept=False, reason="identifier_not_verbatim")]
    sheet = _labelled(tmp_path, specs)
    _write(tmp_path / "audit.csv", [{"n": 1, "article_id": "a0", "kind": "identifier", "is_identifier": "n"},
                                    {"n": 2, "article_id": "a0", "kind": "identifier", "is_identifier": "y"},
                                    {"n": 3, "article_id": "a0", "kind": "identifier", "is_identifier": "u"},
                                    {"n": 4, "article_id": "a0", "kind": "identifier"},  # left blank
                                    {"n": 5, "article_id": "a0", "kind": "identifier", "is_identifier": "y"},
                                    {"n": 6, "article_id": "a0", "kind": "figure", "counts_ok": "n"},
                                    {"n": 7, "article_id": "a0", "kind": "identifier", "is_identifier": "n"}])
    frozen = tmp_path / "gold.jsonl"

    gx.score(sheet, tmp_path / "audit.csv", tmp_path / "key.json", frozen)

    out = capsys.readouterr().out
    assert "AUDIT: 6 rows answered by the founder" in out and "kappa" not in out
    assert "identifier random audited correct rows: founder confirmed 1 of 4 (1 unanswered)" in out, \
        "a dropped row is not drawn; a blank one is drawn and not confirmed"
    assert "identifier is_identifier flips {'n→y': 1, 'y→n': 2, 'y→u': 1}" in out
    assert "figure     random audited correct rows: founder confirmed 0 of 1 (0 unanswered)" in out
    assert "figure     counts_ok     flips {'y→n': 1}" in out and "figure     unit_ok       flips {}" in out
    assert "identifier all  3 of 5" in out, "the audit's answers override the labeller's, both ways"
    lines = [json.loads(x) for x in frozen.read_text().splitlines()]
    assert [(x["n"], x["answers"]["is_identifier"], x["source"]) for x in lines[:5]] == [
        (1, "n", "audit"), (2, "y", "audit"), (3, "u", "audit"), (4, "y", "model"), (5, "y", "audit")]
    assert lines[1]["note"] == "looks right" and lines[1]["value"] == "FZ1073" and lines[1]["kept"] is True
    assert lines[5]["source"] == "audit" and lines[5]["quantity"] == 174.0 and lines[5]["text_sha256"] == "sha"
    assert TEXT not in frozen.read_text() and "text" not in lines[0]


def test_freeze_and_the_distinct_count_read_the_items_from_the_key_never_the_sheet(tmp_path, capsys):
    specs = [_ident("y", value="2026-04-01", item={"value": "0042AB"}),  # a spreadsheet turned the code into a date
             _ident("y", value="42AB", item={"value": "0042ab"}),  # and dropped a leading zero
             _fig(quantity_ok="y", unit_ok="y", counts_ok="y", quantity="1.74E+02", item={"quantity": 174.0})]
    sheet = _labelled(tmp_path, specs)
    frozen = tmp_path / "gold.jsonl"

    gx.score(sheet, None, tmp_path / "key.json", frozen)

    assert "identifier all  2 of 2 (2 items, 1 articles, 1 distinct values)" in capsys.readouterr().out
    lines = [json.loads(x) for x in frozen.read_text().splitlines()]
    assert [x.get("value") or x.get("quantity") for x in lines] == ["0042AB", "0042ab", 174.0]


def test_a_key_without_the_items_fields_says_to_regenerate_the_sheet(tmp_path):
    sheet = _labelled(tmp_path, [_ident("y")])
    key = json.loads((tmp_path / "key.json").read_text())
    del key["rows"]["1"]["item"]
    (tmp_path / "key.json").write_text(json.dumps(key))

    with pytest.raises(SystemExit, match="regenerate the sheet"):
        gx.score(sheet, None, tmp_path / "key.json", None)


def test_score_counts_the_sheets_rows_and_the_blank_ones_per_kind(tmp_path, capsys):
    sheet = _labelled(tmp_path, [_ident("y"), _ident(""), _fig(), _fig(), _fig(quantity_ok="y")])

    gx.score(sheet, None, tmp_path / "key.json", None)

    out = capsys.readouterr().out
    assert "5 sheet rows; blank rows (left out) by kind {'figure': 2, 'identifier': 1}" in out
    assert "2 labelled rows" in out


@pytest.mark.parametrize("field", ["article_id", "kind"])
def test_an_audit_row_that_is_not_the_sheets_row_is_refused(tmp_path, field):
    sheet = _labelled(tmp_path, [_ident("y"), _ident("y")])
    row = {"n": 2, "article_id": "a0", "kind": "identifier", "is_identifier": "n", field: "zz"}
    _write(tmp_path / "audit.csv", [row])

    with pytest.raises(SystemExit, match="audit row n=2: its article_id and kind are not the sheet's row n=2"):
        gx.score(sheet, tmp_path / "audit.csv", tmp_path / "key.json", None)


def test_the_verdict_is_decided_on_the_lower_of_the_labellers_and_the_merged_precision(tmp_path, capsys):
    # F1 (final review): the audit re-judges every n but only a draw of the y rows, so merged precision rises
    # more easily than it falls; the gate reads the lower of the two.
    specs = [_ident("n" if i % 4 == 0 else "y", article=f"a{i // 3}") for i in range(240)]  # 80 articles
    sheet = _labelled(tmp_path, specs)
    _write(tmp_path / "audit.csv", [{"n": n, "article_id": s["article_id"], "kind": "identifier", "is_identifier": "y"}
                                    for n, s in enumerate(specs, 1) if s["is_identifier"] == "n"])

    gx.score(sheet, tmp_path / "audit.csv", tmp_path / "key.json", None)

    out = capsys.readouterr().out
    assert "identifier all  1.000 [1.000, 1.000] (240 items, 80 articles" in out
    assert "identifier labeller only 0.750 [" in out
    assert "identifier VERDICT FAIL on the labeller only (the lower of merged and labeller only)" in out
    assert "figure     VERDICT undecided" in out and "place      VERDICT" not in out


def test_the_verdict_rule():
    def p(k, n, articles, lo, hi):
        return {"k": k, "n": n, "articles": articles, "lo": lo, "hi": hi}

    assert gx.verdict(p(196, 200, 60, 0.92, 0.99)) == "PASS"
    assert gx.verdict(p(196, 200, 59, 0.92, 0.99)) == "undecided", "too few articles"
    assert gx.verdict(p(190, 199, 60, 0.92, 0.99)) == "undecided", "too few items"
    assert gx.verdict(p(196, 200, 60, 0.91, 0.99)) == "undecided"
    assert gx.verdict(p(180, 200, 60, 0.85, 0.949)) == "FAIL"
    assert gx.verdict(p(5, 10, 5, None, None)) == "undecided", "no interval"
