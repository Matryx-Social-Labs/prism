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
    key = json.loads((labels / "key.json").read_text())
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
    assert next(r for r in rows if r["kind"] == "figure" and r["counts"] == "passengers")["quantity"] == "174"


def test_a_sensitive_identifier_is_in_no_file_but_is_counted(run_dir):
    gx.sheet(run_dir, per_cell=15, force=False)

    labels = run_dir / "labels"
    for path in [labels / "sheet.csv", labels / "key.json"]:
        assert SENSITIVE not in path.read_text() and "[refused]" not in path.read_text()
    key = json.loads((labels / "key.json").read_text())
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
    assert (run_dir / "labels" / "key.json").exists() and not (run_dir / "labels" / "sheet.csv").exists()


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


@pytest.mark.parametrize(("answered", "expected"), [(100, 50), (800, 3 + 80), (20, 20)])
def test_the_audit_has_every_n_at_least_the_minimum_and_no_answers(tmp_path, answered, expected):
    rows = [{"n": i, "kind": "identifier", "is_identifier": "n" if i in (5, 6, 7) else "y", "note": "model says"}
            for i in range(1, answered + 1)]
    rows += [{"n": answered + 1, "kind": "identifier"}]  # unanswered: never audited
    _write(tmp_path / "sheet.csv", rows)

    gx.audit(tmp_path / "sheet.csv", tmp_path, force=False)

    out = _sheet_rows(tmp_path / "labels" / "audit.csv")
    assert len(out) == expected
    assert {"5", "6", "7"} <= {r["n"] for r in out}
    assert str(answered + 1) not in {r["n"] for r in out}
    assert all(r[c] == "" for r in out for c in [*gx.ANSWER_FIELDS, "note"])


def test_an_existing_audit_is_kept_unless_forced(tmp_path):
    _write(tmp_path / "sheet.csv", [{"n": 1, "kind": "identifier", "is_identifier": "y"}])
    gx.audit(tmp_path / "sheet.csv", tmp_path, force=False)
    (tmp_path / "labels" / "audit.csv").write_text("the founder's answers")

    with pytest.raises(SystemExit, match="--force"):
        gx.audit(tmp_path / "sheet.csv", tmp_path, force=False)
    assert (tmp_path / "labels" / "audit.csv").read_text() == "the founder's answers"

    gx.audit(tmp_path / "sheet.csv", tmp_path, force=True)
    assert len(_sheet_rows(tmp_path / "labels" / "audit.csv")) == 1


# --- score ---------------------------------------------------------------------


def _labelled(tmp_path, specs: list[dict], population: dict | None = None, name: str = "sheet.csv"):
    """specs: article_id, language, kind, kept, reason, plus any sheet column."""
    rows, key = [], {}
    for n, s in enumerate(specs, 1):
        rows.append({"n": n, "url": f"https://x.test/{s['article_id']}", **{k: v for k, v in s.items()
                                                                            if k in gx.COLUMNS}})
        key[str(n)] = {"article_id": s["article_id"], "text_sha256": "sha", "language": s["language"],
                       "kind": s["kind"], "kept": s["kept"], "reason": s["reason"]}
    _write(tmp_path / name, rows)
    (tmp_path / "key.json").write_text(json.dumps({"seed": 7, "rows": key, "population": population or {}}))
    return tmp_path / name


def _ident(answer: str, article: str = "a0", language: str = "en", **kw) -> dict:
    return {"article_id": article, "language": language, "kind": "identifier", "kept": True, "reason": None,
            "value": "FZ1073", "is_identifier": answer, **kw}


def _fig(language: str = "en", kept: bool = True, reason: str | None = None, **answers) -> dict:
    return {"article_id": "a0", "language": language, "kind": "figure", "kept": kept, "reason": reason,
            "quantity": "174", "span": "174 passengers", **answers}


def test_correctness_rules():
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": "y"}) is True
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "n", "counts_ok": "y"}) is False
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": "u"}) is None
    assert gx.correct({"kind": "figure", "quantity_ok": "y", "unit_ok": "y", "counts_ok": None}) is None
    assert gx.correct({"kind": "identifier", "is_identifier": "y"}) is True
    assert gx.correct({"kind": "place", "is_where": "n"}) is False
    assert gx.correct({"kind": "date", "date_ok": "u"}) is None


def test_score_prints_k_of_n_and_counts_the_unsure(tmp_path, capsys):
    specs = [_ident("y")] * 7 + [_ident("n")] * 3 + [_ident("u")] + [
        _fig(quantity_ok="y", unit_ok="n", counts_ok="y"), _fig(quantity_ok=" Y ", unit_ok="y", counts_ok="y"),
        _fig(quantity_ok="y", unit_ok="y", counts_ok="u", bound_ok="y", central="n")]
    sheet = _labelled(tmp_path, specs)

    assert gx.score(sheet, None, tmp_path / "key.json", None) == 0

    out = capsys.readouterr().out
    assert "identifier all  7 of 10  unsure: 1" in out
    assert "figure     all  1 of 2  unsure: 1" in out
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


@pytest.mark.parametrize("field", ["article_id", "kind"])
def test_a_key_that_does_not_describe_the_row_is_refused(tmp_path, field):
    sheet = _labelled(tmp_path, [_ident("y"), _ident("y", article="a1")])
    key = json.loads((tmp_path / "key.json").read_text())
    key["rows"]["2"][field] = "zz"
    (tmp_path / "key.json").write_text(json.dumps(key))

    with pytest.raises(SystemExit, match="sheet.csv row n=2: key.json does not describe this row"):
        gx.score(sheet, None, tmp_path / "key.json", None)


def test_a_failing_freeze_leaves_the_old_gold_file_whole(tmp_path):
    sheet = _labelled(tmp_path, [_ident("y"), _fig(quantity_ok="y", unit_ok="y", counts_ok="y", quantity="lots")])
    frozen = tmp_path / "gold.jsonl"
    frozen.write_text("old\n")

    with pytest.raises(ValueError):
        gx.score(sheet, None, tmp_path / "key.json", frozen)

    assert frozen.read_text() == "old\n"
    assert not (tmp_path / "gold.jsonl.tmp").exists()


def test_the_audit_overrides_and_freeze_round_trips_without_text(tmp_path, capsys):
    specs = [_ident("y"), _ident("y", note="looks right"), _fig(quantity_ok="y", unit_ok="y", counts_ok="y")]
    sheet = _labelled(tmp_path, specs)
    _write(tmp_path / "audit.csv", [{"n": 1, "kind": "identifier", "is_identifier": "n"},
                                    {"n": 2, "kind": "identifier", "is_identifier": "y"}])
    frozen = tmp_path / "gold.jsonl"

    gx.score(sheet, tmp_path / "audit.csv", tmp_path / "key.json", frozen)

    out = capsys.readouterr().out
    assert "agreement on 2 cells both answered: 1 of 2" in out
    assert "identifier all  1 of 2" in out, "the audit's n overrides the model's y"
    lines = [json.loads(x) for x in frozen.read_text().splitlines()]
    assert [(x["n"], x["answers"]["is_identifier"], x["source"]) for x in lines[:2]] == [(1, "n", "audit"),
                                                                                       (2, "y", "audit")]
    assert lines[1]["note"] == "looks right" and lines[1]["value"] == "FZ1073" and lines[1]["kept"] is True
    assert lines[2]["source"] == "model" and lines[2]["quantity"] == 174.0 and lines[2]["text_sha256"] == "sha"
    assert TEXT not in frozen.read_text() and "text" not in lines[0]
