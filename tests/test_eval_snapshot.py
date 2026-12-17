"""evals/snapshot: the guard on what it connects to, and the file it writes.

The DB test plants its rows in one transaction on the workspace's _test database,
reads them on that same connection, and rolls back, so nothing is left behind.
"""

import json
import re
import uuid
from urllib.parse import urlparse

import asyncpg
import pytest

from common.config import get_settings
from evals import snapshot
from tools import gold_bands, gold_clips, gold_labels, gold_pairs, gold_same_happening

TEXT_KEYS = {"title", "headline", "text", "show", "url", "summary", "note"}
PLANTED_TEXT = (
    "a headline",
    "body text",
    "a record title",
    "a show",
    "an episode",
    "words",
    "x.example",
)
DSN = "postgresql://postgres:hunter2@db.prod.invalid:5432/railway"


# ── pure rules ──────────────────────────────────────────────────────────────


def test_refusal_allows_only_prism_ro_or_a_test_database():
    assert snapshot._refusal("prism_ro", "railway") is None
    assert snapshot._refusal("postgres", "prism_san_francisco_test") is None
    assert "postgres" in snapshot._refusal("postgres", "railway")
    assert snapshot._refusal("prism_ro_admin", "railway_test_copy") is not None


def test_main_reads_only_prod_ro_url(monkeypatch):
    monkeypatch.delenv(snapshot.ENV, raising=False)
    monkeypatch.setenv("DATABASE_URL", "postgresql://admin:hunter2@elsewhere.invalid/railway")

    async def connect(*_, **__):
        raise AssertionError("connected without PROD_RO_DATABASE_URL")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    with pytest.raises(SystemExit, match=snapshot.ENV) as exc:
        snapshot.main()
    assert "prod-ro.env" in str(exc.value)
    assert "hunter2" not in str(exc.value)


class _Conn:
    """A connection that says it is the superuser on production's database."""

    def __init__(self) -> None:
        self.closed = False

    async def fetchrow(self, _sql: str):
        return ("postgres", "railway")

    async def close(self) -> None:
        self.closed = True


async def test_run_refuses_a_superuser_before_collecting_and_closes(monkeypatch):
    monkeypatch.setenv(snapshot.ENV, DSN)
    conn, seen = _Conn(), {}

    async def connect(*_, **kw):
        seen.update(kw)
        return conn

    async def collect(_conn):
        raise AssertionError("collected through a refused role")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    monkeypatch.setattr(snapshot, "collect", collect)
    with pytest.raises(SystemExit, match="refusing role 'postgres'") as exc:
        await snapshot._run()
    assert conn.closed
    assert "hunter2" not in str(exc.value) and "db.prod.invalid" not in str(exc.value)
    assert seen["server_settings"] == {"default_transaction_read_only": "on"}


async def test_a_connect_failure_never_prints_the_url(monkeypatch):
    monkeypatch.setenv(snapshot.ENV, DSN)

    async def connect(*_, **__):
        raise RuntimeError(f"could not reach {DSN}")

    monkeypatch.setattr(snapshot.asyncpg, "connect", connect)
    with pytest.raises(SystemExit) as exc:
        await snapshot._run()
    msg = str(exc.value)
    assert "RuntimeError" in msg
    assert "hunter2" not in msg and "db.prod.invalid" not in msg
    assert exc.value.__cause__ is None and exc.value.__suppress_context__


def test_a_merged_into_cycle_stops_at_the_hop_cap():
    root = snapshot._rooter({"a": "b", "b": "a"})
    with pytest.raises(SystemExit, match=f"within {snapshot.MAX_HOPS} hops"):
        root("a")
    assert snapshot._rooter({"a": "b", "b": None})("a") == "b"


def _meta(**alive) -> list[dict]:
    return [{"kind": "meta", "taken": "2026-12-14", "alive": alive}]


def test_a_snapshot_that_found_under_half_a_set_writes_nothing(tmp_path):
    out = tmp_path / "prod_snapshot.jsonl"
    out.write_text("the checked-in file\n")
    rows = _meta(gold_pairs={"asked": 10, "found": 5}, silver={"asked": 10, "found": 4})
    with pytest.raises(SystemExit, match="silver 4 of 10") as exc:
        snapshot.write(rows, out)
    assert "gold_pairs" not in str(exc.value)  # exactly half is found enough
    assert out.read_text() == "the checked-in file\n"
    assert not list(tmp_path.glob("*.tmp"))
    snapshot.write(_meta(silver={"asked": 10, "found": 5}), out)
    assert json.loads(out.read_text())["alive"]["silver"]["found"] == 5


# ── band cells (T-019 phase 2c): made-up ids and counts ─────────────────────


def _ans(
    choice="same",
    *,
    machine=True,
    unsure=False,
    skipped=False,
    noul=0.86,
    band="0.85-0.90",
    band_n=10,
    set_="gist_floor",
    art="a1",
    ev="e1",
    story=None,
) -> dict:
    return {
        "set": set_,
        "band": band,
        "band_n": band_n,
        "noul": noul,
        "article_id": art,
        "event_id": ev,
        "story_id": story,
        "machine": machine,
        "choice": None if unsure or skipped else choice,
        "unsure": unsure,
        "skipped": skipped,
    }


def _one(answers, drawn=None) -> dict:
    (cell,) = snapshot.band_cells(answers, drawn or {})
    return {
        k: cell[k]
        for k in ("drawn", "same", "follow_up", "different", "unsure", "skipped", "audited")
    }


def _only(outcome: str, audited: int = 0) -> dict:
    counts = dict.fromkeys(("same", "follow_up", "different", "unsure", "skipped"), 0)
    return {"drawn": 1, **counts, outcome: 1, "audited": audited}


def test_a_person_replaces_the_model_and_two_who_differ_are_unsure():
    assert _one([_ans("same"), _ans("different", machine=False)]) == _only("different", 1)
    two = [_ans("same"), _ans("same", machine=False), _ans("different", machine=False)]
    assert _one(two) == _only("unsure", 1)
    assert _one([_ans("same"), _ans(machine=False, unsure=True)]) == _only("unsure", 1)


def test_a_persons_skip_replaces_nothing_and_only_skips_are_skipped():
    assert _one([_ans("same"), _ans(machine=False, skipped=True)]) == _only("same")
    assert _one([_ans(skipped=True)]) == _only("skipped")


def test_an_audit_answer_on_another_task_is_matched_on_the_item_keys():
    # The founder's answer may come through another task: the view's rows carry no task, only the item keys.
    assert _one([_ans("same"), _ans("follow_up", machine=False)]) == _only("follow_up", 1)


DRAWN = {"a1": "R1", "a2": "R2"}  # each article's membership record, as drawn


def _merge(choice, art, ev, noul, machine=True):
    return _ans(
        choice,
        machine=machine,
        set_="merge_band",
        art=art,
        ev=ev,
        noul=noul,
        band=f"{noul // 0.05 * 0.05:.2f}",
    )


def test_a_merge_pair_asked_both_ways_is_one_item_at_the_lower_score():
    # a1 founds R1, a2 founds R2: the two orders name the same two records.
    (cell,) = snapshot.band_cells(
        [_merge("same", "a1", "R2", 0.91), _merge("same", "a2", "R1", 0.86)], DRAWN
    )
    assert (cell["lo"], cell["drawn"], cell["same"]) == (0.85, 1, 1)
    assert _one(
        [_merge("same", "a1", "R2", 0.89), _merge("different", "a2", "R1", 0.86)], DRAWN
    ) == _only("unsure")
    # A person's answer in either order governs the pair.
    pair = [
        _merge("same", "a1", "R2", 0.89),
        _merge("different", "a1", "R2", 0.89, machine=False),
        _merge("same", "a2", "R1", 0.86),
    ]
    assert _one(pair, DRAWN) == _only("different", 1)
    # Outside merge_band the same keys are two items.
    two = [
        {**_merge("same", "a1", "R2", 0.86), "set": "attach_band"},
        {**_merge("same", "a2", "R1", 0.86), "set": "attach_band"},
    ]
    assert sum(c["drawn"] for c in snapshot.band_cells(two, DRAWN)) == 2


def test_an_item_is_set_article_record_and_story():
    # story_band's draw keys a pair on record + story: two records against one story are two items.
    story = [_ans(set_="story_band", art="a1", ev=e, story="S1") for e in ("e1", "e2")]
    assert sum(c["drawn"] for c in snapshot.band_cells(story, {})) == 2
    records = [_ans(art="a1", ev=e) for e in ("e1", "e2")]
    assert sum(c["drawn"] for c in snapshot.band_cells(records, {})) == 2


def test_drawn_counts_items_not_answers():
    assert _one([_ans("same"), _ans("same")])["drawn"] == 1


@pytest.mark.parametrize(
    ("noul", "lo", "hi"),
    [
        (0.85, 0.85, 0.9),
        (0.7, 0.7, 0.75),
        (0.6, 0.6, 0.65),
        (0.849, 0.8, 0.85),
        (0.8999, 0.85, 0.9),
    ],
)
def test_a_cell_floor_has_no_float_drift(noul, lo, hi):
    (cell,) = snapshot.band_cells([_ans(noul=noul)], {})
    assert (cell["lo"], cell["hi"]) == (lo, hi)


def test_shares_are_written_to_three_places_and_no_population_is_written():
    cells = snapshot.band_cells(
        [
            _ans(noul=0.86, band="0.85-0.90", band_n=3001, art="a1"),
            _ans(noul=0.87, band="0.85-0.90", band_n=3001, art="a2"),
            _ans(noul=0.91, band="0.90-0.95", band_n=1003, art="a3"),
        ],
        {},
    )
    # 3001/4004 and 1003/4004: six places (0.7495, 0.2505) would give the populations back.
    assert [(c["band"], c["share"], c["drawn"]) for c in cells] == [
        ("0.85-0.90", 0.75, 2),
        ("0.90-0.95", 0.25, 1),
    ]
    assert not [k for c in cells for k in c if "band_n" in k]
    assert "3001" not in json.dumps(cells) and "1003" not in json.dumps(cells)


async def test_no_band_answer_is_said_loudly():
    class Empty:
        async def fetch(self, *_):
            return []

    with pytest.raises(SystemExit, match="label_answers"):
        await snapshot._band_cells(Empty())


class _Bands:
    """label_answers rows for BANDS_SQL, (article, record, match_type) rows for MEMBERS_SQL."""

    def __init__(self, answers: list[dict], members: list[tuple]):
        self.answers, self.members = answers, members

    async def fetch(self, sql, *_):
        return self.answers if sql == snapshot.BANDS_SQL else self.members


# One answer in every set but merge_band: the snapshot stops on a set with none.
OTHERS = [_ans(set_=s, art=f"x-{s}", story="S9") for s in gold_bands.SETS if s != "merge_band"]


async def _merge_items(answers, members) -> tuple[int, int]:
    cells, unresolved = await snapshot._band_cells(_Bands([*OTHERS, *answers], members))
    return sum(c["drawn"] for c in cells if c["set"] == "merge_band"), unresolved


async def test_two_pairs_folded_into_one_survivor_stay_two_items():
    # R1 and R3 were folded into S: merge.apply moved a1's and a3's founding rows onto S as 'merged'.
    # aS founds S and was asked about R1, the first pair's other order: that order is a third item.
    members = [("a1", "S", "merged"), ("a3", "S", "merged"), ("aS", "S", "new_event")]
    answers = [_merge("same", "a1", "S", 0.86), _merge("same", "a3", "S", 0.87), _merge("same", "aS", "R1", 0.88)]
    assert await _merge_items(answers, members) == (3, 0)
    # Unfolded, both orders of one pair still meet.
    members = [("a1", "R1", "new_event"), ("a2", "R2", "new_event")]
    assert await _merge_items([_merge("same", "a1", "R2", 0.91), _merge("same", "a2", "R1", 0.86)], members) == (1, 0)


async def test_an_article_with_no_membership_is_its_own_item_and_counted():
    answers = [_merge("same", "a7", "R1", 0.86), _merge("same", "a8", "R1", 0.86)]
    assert await _merge_items(answers, []) == (2, 2)


async def test_an_article_with_two_unmerged_rows_is_unresolved_whatever_their_order():
    rows = [("a1", "R1", "new_event"), ("a1", "R3", "entity_overlap"), ("a2", "R2", "new_event")]
    answers = [_merge("same", "a1", "R2", 0.91), _merge("same", "a2", "R1", 0.86)]
    assert await _merge_items(answers, rows) == (2, 1)
    assert await _merge_items(answers, rows[::-1]) == (2, 1)


async def test_a_band_set_with_no_answer_stops_the_snapshot():
    with pytest.raises(SystemExit, match="merge_band"):
        await snapshot._band_cells(_Bands(OTHERS, []))


@pytest.mark.parametrize("key", ["noul", "band", "band_n", "article_id", "event_id", "machine"])
def test_an_answer_missing_a_key_stops_naming_the_set_only(key):
    with pytest.raises(SystemExit, match=f"gist_floor has no {key}") as e:
        snapshot.band_cells([{**_ans(art="a-secret"), key: None}], {})
    assert "a-secret" not in str(e.value)


def test_a_story_answer_without_its_story_stops():
    with pytest.raises(SystemExit, match="story_band has no story_id"):
        snapshot.band_cells([_ans(set_="story_band")], {})


def test_a_decided_answer_off_the_three_choices_stops():
    with pytest.raises(SystemExit, match="gist_floor chose none"):
        snapshot.band_cells([_ans("maybe")], {})
    assert snapshot.band_cells([_ans(unsure=True), _ans(skipped=True, art="a2")], {})  # no choice needed


def test_a_share_is_over_its_own_sets_population():
    # Two sets share the band label 0.85-0.90 with different populations: each set's own total.
    cells = snapshot.band_cells(
        [_ans(band_n=10), _ans(set_="attach_band", band_n=30), _ans(set_="attach_band", band="0.90-0.95", band_n=10, art="a2")],
        {},
    )
    assert {(c["set"], c["band"]): c["share"] for c in cells} == {
        ("gist_floor", "0.85-0.90"): 1.0,
        ("attach_band", "0.85-0.90"): 0.75,
        ("attach_band", "0.90-0.95"): 0.25,
    }


def test_a_band_with_two_populations_stops():
    with pytest.raises(SystemExit, match="gist_floor band 0.85-0.90 carries more than one _band_n"):
        snapshot.band_cells([_ans(band_n=10), _ans(band_n=11, art="a2")], {})


# ── against the test database ───────────────────────────────────────────────


def _dsn() -> str:
    return re.sub(r"^postgresql\+asyncpg://", "postgresql://", get_settings().database_url)


async def _connect():
    """The one way this test reaches a database: a _test one, or not at all."""
    assert urlparse(_dsn()).path.endswith("_test"), "refusing: not a _test database"
    try:
        c = await asyncpg.connect(_dsn(), timeout=10)
    except (OSError, asyncpg.PostgresError, ValueError):
        pytest.skip("no database")
    db = await c.fetchval("SELECT current_database()")
    if not db.endswith("_test"):
        await c.close()
        pytest.fail(f"refusing to run against {db!r}: not a _test database")
    return c


async def _article(c, event: uuid.UUID | None, match: str = "entity_overlap") -> str:
    src, raw, art = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await c.execute(
        "INSERT INTO sources (id, slug, name, source_type) VALUES ($1, $2, $2, 'rss')",
        src,
        f"snap-{src.hex[:10]}",
    )
    await c.execute(
        "INSERT INTO raw_items (id, source_id, external_id, title, raw, relevance) "
        "VALUES ($1, $2, $3, 'a headline', '{}'::jsonb, 'relevant')",
        raw,
        src,
        raw.hex,
    )
    await c.execute(
        "INSERT INTO articles (id, raw_item_id, clean_text, retrieval_tier, word_count) "
        "VALUES ($1, $2, 'body text', 'rss', 2)",
        art,
        raw,
    )
    if event:
        await c.execute(
            "INSERT INTO event_memberships (id, event_id, article_id, match_type, is_survivor) "
            "VALUES ($1, $2, $3, $4, false)",
            uuid.uuid4(),
            event,
            art,
            match,
        )
    return str(art)


async def _window(c) -> str:
    ep, win, slug = uuid.uuid4(), uuid.uuid4(), f"snap-{uuid.uuid4().hex[:10]}"
    await c.execute(
        "INSERT INTO podcast_shows (slug, name, publisher, feed_url) VALUES ($1, 'a show', 'p', 'https://x.example')",
        slug,
    )
    await c.execute(
        "INSERT INTO podcast_episodes (id, show_slug, guid, title, audio_url, published_at) "
        "VALUES ($1, $2, $3, 'an episode', 'https://x.example/a', now())",
        ep,
        slug,
        ep.hex,
    )
    await c.execute(
        "INSERT INTO podcast_windows (id, episode_id, seq, start_s, end_s, text) "
        "VALUES ($1, $2, 0, 0, 30, 'spoken words')",
        win,
        ep,
    )
    return str(win)


async def _plant(c, tmp_path, monkeypatch) -> dict:
    """root R absorbs M (M's member still points at M); X is apart; a4 holds no membership.
    a3 founds X and a5 founds R; a1 founded a record since folded into R (apply() left its
    membership on R, 'merged'); a2 is a plain member of M, so its verdicts are no record's."""
    r, m, x = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    for e in (r, m, x):
        await c.execute("INSERT INTO events (id, title) VALUES ($1, 'a record title')", e)
    await c.execute("UPDATE events SET merged_into = $1 WHERE id = $2", r, m)
    a1, a2, a3, a4 = (
        await _article(c, r, "merged"),
        await _article(c, m),
        await _article(c, x, "new_event"),
        await _article(c, None),
    )
    a5 = await _article(c, r, "new_event")
    # X's founder judged M (now R) 0.7 and R 0.99; a1 judged X 0.6 and R 0.9 (the answer that
    # folded its record into R); a2 founds nothing; R's founder a5 judged X 0.95.
    await c.execute(
        "INSERT INTO event_match_verdicts (article_id, event_id, noul, model, mode) VALUES "
        "($1, $2, 0.7, 'jev', 'pair'), ($1, $3, 0.99, 'jev', 'attach'), "
        "($4, $5, 0.6, 'jev', 'pair'), ($6, $5, 0.1, 'jev', 'attach'), ($4, $3, 0.9, 'jev', 'pair'), "
        "($7, $5, 0.95, 'jev', 'pair')",
        uuid.UUID(a3),
        m,
        r,
        uuid.UUID(a1),
        x,
        uuid.UUID(a2),
        uuid.UUID(a5),
    )
    win = await _window(c)
    await c.execute(
        "INSERT INTO clip_verdicts (event_id, window_id, verdict, model) VALUES ($1, $2, 'event', 'jev')",
        r,
        uuid.UUID(win),
    )
    clips = tmp_path / "gold_clips.jsonl"
    clips.write_text(
        json.dumps(
            {
                "event_id": str(m),
                "window_id": win,
                "score": 0.9,
                "label": "y",
                "title": "an episode",
                "show": "a show",
                "note": "words",
            }
        )
        + "\n"
    )
    monkeypatch.setattr(
        gold_pairs, "GOLD_PAIRS", {(a1, a2): True, (a1, a3): False, (a1, a4): True, (a5, a3): True}
    )
    monkeypatch.setattr(gold_same_happening, "BATCH_3_CROSSLINGUAL", {(a2, a3): True})
    monkeypatch.setattr(gold_same_happening, "SILVER_SAME_LANGUAGE", {(a3, a2): False})
    monkeypatch.setattr(gold_labels, "GOLD", {a1: "g1", a2: "g1", a3: "g2", a4: "g2"})
    monkeypatch.setattr(gold_clips, "GOLD", clips)
    band = f"snap_{uuid.uuid4().hex[:8]}"
    await _answer(
        c,
        *await _task(
            c,
            {
                "_set": band,
                "_band": "0.85-0.90",
                "_band_n": 7,
                "_noul": 0.86,
                "_article_id": a1,
                "_event_id": str(r),
                "article": {"title": "a headline"},
            },
        ),
        "m@labeller.invalid",
        "same",
    )
    # merge_band as drawn: a1's row was moved onto R by a fold ('merged'), so a1 on X is its own
    # item; a3 (founds X) on R and a5 (founds R) on X are one pair's two orders.
    for art, ev in ((a1, x), (a3, r), (a5, x)):
        await _band_answer(c, "merge_band", art, str(ev))
    await _the_four_sets(c)
    return {
        "r": str(r),
        "m": str(m),
        "x": str(x),
        "a": (a1, a2, a3, a4, a5),
        "win": win,
        "band": band,
    }


async def test_snapshot_follows_merged_into_and_writes_no_text(tmp_path, monkeypatch):
    c = await _connect()
    tr = c.transaction()
    await tr.start()
    try:
        p = await _plant(c, tmp_path, monkeypatch)
        out = tmp_path / "prod_snapshot.jsonl"
        snapshot.write(await snapshot.collect(c), out)
    finally:
        await tr.rollback()
        await c.close()

    rows = [json.loads(line) for line in out.read_text().splitlines()]
    a1, a2, a3, a4, a5 = p["a"]
    pairs = {
        (r["set"], r["a"], r["b"]): (r["label"], r["together"], r["merge_noul"])
        for r in rows
        if r["kind"] == "pair"
    }
    # merge._known: a 'new_event' founder's answer about the other's CURRENT record, never
    # one about a record since folded (a3's 0.7 on M); a1's 0.6 on X was about its old record.
    assert pairs == {
        ("gold_pairs", a1, a2): (True, True, 0.9),  # together: a1's answer that folded it into R
        ("gold_pairs", a1, a3): (False, False, 0.99),  # a3 on R only
        ("gold_pairs", a1, a4): (True, None, None),  # a4 is lost, not apart
        ("gold_pairs", a5, a3): (True, False, 0.95),  # both orders (0.95, 0.99): the lower
        # a2 founds no record, so its 0.1 is not a pair answer
        ("batch3", a2, a3): (True, False, 0.99),
        ("silver", a3, a2): (False, False, 0.99),  # the same answer joined a->b
    }
    assert {r["article"]: r["event"] for r in rows if r["kind"] == "cluster"} == {
        a1: p["r"],
        a2: p["r"],
        a3: p["x"],
        a4: None,
    }
    assert [
        (r["event"], r["window"], r["label"], r["verdict"]) for r in rows if r["kind"] == "clip"
    ] == [(p["m"], p["win"], "y", "event")]
    meta = rows[0]
    assert meta["kind"] == "meta"
    assert meta["alive"]["gold_pairs"] == {"asked": 5, "found": 4}
    assert meta["alive"]["gold_clips"] == {"asked": 1, "found": 1}
    assert meta["bands"][p["band"]] == 1
    # a1's own, the a3/a5 pair, and _the_four_sets' merge answer, whose article holds no membership
    assert (meta["bands"]["merge_band"], meta["bands_unresolved"]) == (3, 1)
    assert [
        (r["lo"], r["drawn"], r["same"])
        for r in rows
        if r["kind"] == "band_cell" and r["set"] == p["band"]
    ] == [(0.85, 1, 1)]
    assert not [k for r in rows for k in r if k in TEXT_KEYS]
    written = out.read_text()
    assert not [t for t in PLANTED_TEXT if t in written]
    assert not list(tmp_path.glob("*.tmp"))  # written beside the target, then renamed over it


async def _task(c, payload: dict) -> tuple[uuid.UUID, uuid.UUID]:
    bid, tid = uuid.uuid4(), uuid.uuid4()
    await c.execute(
        "INSERT INTO label_batches (id, key, name, kind, purpose) VALUES ($1, $2, 'b', 'attach_identity', 'work')",
        bid,
        f"k{bid.hex[:12]}",
    )
    await c.execute(
        "INSERT INTO label_tasks (id, batch_id, position, candidates, payload) VALUES ($1, $2, 0, '[]'::jsonb, $3::jsonb)",
        tid,
        bid,
        json.dumps(payload),
    )
    return bid, tid


async def _answer(
    c, bid: uuid.UUID, tid: uuid.UUID, email: str | None, choice: str | None, unsure=False, skipped=False
) -> None:
    """email None: an invite with no user (an anonymous auditor)."""
    uid, inv = (uuid.uuid4() if email else None), uuid.uuid4()
    if email:
        await c.execute("INSERT INTO users (id, email, name) VALUES ($1, $2, 'A Person')", uid, email)
    await c.execute(
        "INSERT INTO label_invites (id, token, batch_id, name, user_id) VALUES ($1, $2, $3, 'A Person', $4)",
        inv,
        f"t{inv.hex}",
        bid,
        uid,
    )
    await c.execute(
        "INSERT INTO label_responses (id, task_id, invite_id, labeller, selected, ms_spent, unsure, skipped) "
        "VALUES ($1, $2, $3, 'A Person', $4::jsonb, 4000, $5, $6)",
        uuid.uuid4(),
        tid,
        inv,
        json.dumps([choice] if choice else []),
        unsure,
        skipped,
    )


async def _band_answer(c, set_: str, art: str, ev: str, **extra) -> None:
    hidden = {"_set": set_, "_band": "0.85-0.90", "_band_n": 7, "_noul": 0.86, "_article_id": art, "_event_id": ev}
    email = f"m-{uuid.uuid4().hex[:8]}@labeller.invalid"
    await _answer(c, *await _task(c, {**hidden, **extra}), email, "same")


async def _the_four_sets(c) -> None:
    """One model answer in each band set: the snapshot stops on a set with none."""
    for name in gold_bands.SETS:
        await _band_answer(c, name, str(uuid.uuid4()), str(uuid.uuid4()), _story_id=str(uuid.uuid4()))


async def test_an_invite_with_no_user_is_a_person_whose_answer_replaces_the_models():
    c = await _connect()
    tr = c.transaction()
    await tr.start()
    set_ = f"snap_{uuid.uuid4().hex[:8]}"
    hidden = {"_set": set_, "_band": "0.85-0.90", "_band_n": 7, "_noul": 0.86,
              "_article_id": str(uuid.uuid4()), "_event_id": str(uuid.uuid4())}
    try:
        await _the_four_sets(c)
        bid, tid = await _task(c, hidden)
        await _answer(c, bid, tid, f"m-{uuid.uuid4().hex[:8]}@labeller.invalid", "same")
        await _answer(c, bid, tid, None, "different")
        cells, _ = await snapshot._band_cells(c)
    finally:
        await tr.rollback()
        await c.close()
    assert [(x["drawn"], x["same"], x["different"], x["audited"]) for x in cells if x["set"] == set_] == [
        (1, 0, 1, 1)
    ]


async def test_unsure_and_skipped_through_the_view_land_in_their_counts():
    c = await _connect()
    tr = c.transaction()
    await tr.start()
    set_ = f"snap_{uuid.uuid4().hex[:8]}"
    try:
        await _the_four_sets(c)
        for unsure, skipped in ((True, False), (False, True)):
            hidden = {"_set": set_, "_band": "0.85-0.90", "_band_n": 7, "_noul": 0.86,
                      "_article_id": str(uuid.uuid4()), "_event_id": str(uuid.uuid4())}
            email = f"m-{uuid.uuid4().hex[:8]}@labeller.invalid"
            await _answer(c, *await _task(c, hidden), email, None, unsure=unsure, skipped=skipped)
        cells, _ = await snapshot._band_cells(c)
    finally:
        await tr.rollback()
        await c.close()
    assert [(x["drawn"], x["same"], x["unsure"], x["skipped"]) for x in cells if x["set"] == set_] == [(2, 0, 1, 1)]


async def test_band_cells_from_label_answers_carry_no_id_or_text_and_tell_the_model_from_a_person():
    c = await _connect()
    tr = c.transaction()
    await tr.start()
    set_, art, ev = f"snap_{uuid.uuid4().hex[:8]}", str(uuid.uuid4()), str(uuid.uuid4())
    hidden = {
        "_set": set_,
        "_band": "0.85-0.90",
        "_band_n": 7,
        "_noul": 0.86,
        "_article_id": art,
        "_event_id": ev,
    }
    shown = {"record": {"headline": "a record title"}, "article": {"title": "a headline"}}
    try:
        await _the_four_sets(c)
        bid, tid = await _task(c, {**shown, **hidden})
        await _answer(c, bid, tid, f"m-{uuid.uuid4().hex[:8]}@Labeller.invalid", "same")
        await _answer(c, bid, tid, f"p-{uuid.uuid4().hex[:8]}@example.test", "different")
        lone = await _task(c, {**shown, **hidden, "_article_id": str(uuid.uuid4())})
        await _answer(c, *lone, f"m-{uuid.uuid4().hex[:8]}@labeller.invalid", "same")
        # A second band of 13: each share is under 1 (0.35, 0.65), and neither population is written.
        other = {**hidden, "_band": "0.90-0.95", "_band_n": 13, "_noul": 0.91, "_article_id": str(uuid.uuid4())}
        await _answer(c, *await _task(c, {**shown, **other}), f"m-{uuid.uuid4().hex[:8]}@labeller.invalid", "same")
        unset = {k: v for k, v in hidden.items() if k != "_set"}
        await _answer(
            c,
            *await _task(c, {**shown, **unset}),
            f"q-{uuid.uuid4().hex[:8]}@labeller.invalid",
            "same",
        )
        cells = [x for x in (await snapshot._band_cells(c))[0] if x["set"] == set_]
    finally:
        await tr.rollback()
        await c.close()
    # The person's "different" replaced the model's "same"; the lone task stays the model's; the
    # task with no _set is no set's.
    assert [(x["drawn"], x["same"], x["different"], x["audited"]) for x in cells] == [(2, 1, 1, 1), (1, 1, 0, 0)]
    assert [x["share"] for x in cells] == [0.35, 0.65]
    written = json.dumps(cells).replace(set_, "")
    assert art not in written and ev not in written
    assert not [n for n in ("7", "13", "20") if n in written]
    assert not [t for t in PLANTED_TEXT if t in written]


async def test_the_connection_the_tool_opens_refuses_a_write(monkeypatch):
    await (await _connect()).close()  # a _test database, or skip
    monkeypatch.setenv(snapshot.ENV, _dsn())
    conn = await snapshot._open()
    tr = conn.transaction()
    await tr.start()
    try:
        with pytest.raises(asyncpg.ReadOnlySQLTransactionError):
            await conn.execute("INSERT INTO events (id, title) VALUES ($1, 'x')", uuid.uuid4())
    finally:
        await tr.rollback()
        await conn.close()
