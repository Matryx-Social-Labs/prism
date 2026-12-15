"""T-019 phase 2: `label_answers` is what the read-only role may read of /label.

Work answers only, with the task's payload, an opaque labeller reference and the
model labeller marked, and nothing that says who a person is. Seeded and read
inside one transaction that is rolled back.
"""

import uuid

import pytest
from sqlalchemy import text

from common.db import get_engine
from tests.test_labeller import _db_reachable

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def _seed(conn, purpose: str, email: str, expected: str | None = None, revoked: bool = False) -> uuid.UUID:
    bid, tid, uid, inv = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    await conn.execute(text("INSERT INTO users (id, email, name) VALUES (:i, :e, 'A Person')"), {"i": uid, "e": email})
    await conn.execute(text("INSERT INTO label_batches (id, key, name, kind, purpose) "
                            "VALUES (:i, :k, 'b', 'attach_identity', :p)"),
                       {"i": bid, "k": f"k{bid.hex[:12]}", "p": purpose})
    await conn.execute(text("INSERT INTO label_tasks (id, batch_id, position, candidates, payload, expected) "
                            "VALUES (:i, :b, 0, '[]'::jsonb, '{\"_pair\": \"p1\"}'::jsonb, CAST(:x AS jsonb))"),
                       {"i": tid, "b": bid, "x": expected})
    await conn.execute(text("INSERT INTO label_invites (id, token, batch_id, name, user_id, revoked) "
                            "VALUES (:i, :t, :b, 'A Person', :u, :r)"),
                       {"i": inv, "t": f"t{inv.hex}", "b": bid, "u": uid, "r": revoked})
    await conn.execute(text("INSERT INTO label_responses (id, task_id, invite_id, labeller, selected, ms_spent) "
                            "VALUES (:i, :t, :inv, 'A Person', '[\"same\"]'::jsonb, 4000)"),
                       {"i": uuid.uuid4(), "t": tid, "inv": inv})
    return tid


async def test_work_answers_are_readable_without_who_gave_them():
    if not await _db_reachable():
        pytest.skip("no database")
    async with get_engine().connect() as conn:
        tx = await conn.begin()
        try:
            person = await _seed(conn, "work", f"p-{uuid.uuid4().hex[:8]}@example.test")
            model = await _seed(conn, "work", f"m-{uuid.uuid4().hex[:8]}@Labeller.invalid")
            check = await _seed(conn, "work", f"c-{uuid.uuid4().hex[:8]}@example.test", expected='["same"]')
            test = await _seed(conn, "qualify", f"t-{uuid.uuid4().hex[:8]}@example.test")
            revoked = await _seed(conn, "work", f"r-{uuid.uuid4().hex[:8]}@example.test", revoked=True)
            res = await conn.execute(text("SELECT * FROM label_answers WHERE task_id = ANY(:t)"),
                                     {"t": [person, model, test, check, revoked]})
            rows = {r["task_id"]: r for r in res.mappings()}
            cols = set(res.keys())
        finally:
            await tx.rollback()
    assert set(rows) == {person, model}, "a qualification test, a hidden check, a revoked labeller: never in the view"
    assert not cols & {"labeller", "email", "name", "ms_spent", "user_id", "invite_id", "expected", "batch_key", "key", "token"}
    assert rows[model]["machine"] and not rows[person]["machine"]
    assert rows[person]["payload"]["_pair"] == "p1" and rows[person]["selected"] == ["same"]
    assert rows[person]["labeller_ref"] != rows[model]["labeller_ref"]
