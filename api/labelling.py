"""The labelling rules both surfaces share: the language gate, who is a founder,
qualified or active, scoring an attempt, and the live checks. The labeller
workspace (api/routes/labeller.py) and the task protocol (api/routes/label.py)
both read them here, so neither route module imports the other (T-031)."""

from __future__ import annotations

import json
import uuid
from typing import Any

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import admin_emails
from common.label_scoring import CHECK_MIN, CHECK_WINDOW, LIVE_MIN, PASS_MARK, is_correct

# The language gate, the one copy (label.py's task routes read it too). A task
# is ELIGIBLE when every language it needs is one the labeller reads. NULL task
# `languages` is no gate — every task written before the gate existed — and a
# NULL `:langs` is an anonymous invite, a founder's link, served everything.
ELIGIBLE = ("(CAST(:langs AS text[]) IS NULL OR t.languages IS NULL "
            "OR t.languages <@ CAST(:langs AS text[]))")


async def is_founder(db: AsyncSession, user_id: uuid.UUID) -> bool:
    """An account on PRISM_ADMIN_EMAILS (the /admin allowlist). Founders label
    without an approval or a test (founder decision, 2026-09-30): they are who
    approves and who writes the tests, and a kind with no test yet — the
    attach check — would otherwise have nobody allowed to answer it."""
    email = (await db.execute(text("SELECT lower(email) FROM users WHERE id = :u"), {"u": str(user_id)})).scalar()
    return bool(email) and email in admin_emails()


async def labeller_row(db: AsyncSession, user_id: uuid.UUID) -> dict | None:
    row = (
        await db.execute(
            text("SELECT status, languages_read, note, created_at FROM labellers WHERE user_id = :u"),
            {"u": str(user_id)},
        )
    ).mappings().first()
    return dict(row) if row else None


async def languages_for_invite(db: AsyncSession, invite_user_id: uuid.UUID | None) -> list[str] | None:
    """The gate for one invite: None for an anonymous invite (a founder's link,
    no gate, exactly as before), the labeller's languages for an account's.

    Raises 403 when the account behind the invite is no longer an active
    labeller — pausing someone must stop their writes, not just hide the
    dashboard from them."""
    if invite_user_id is None:
        return None
    row = await labeller_row(db, invite_user_id)
    if row is None or row["status"] != "active":
        raise HTTPException(status_code=403, detail="this labeller is not active")
    return list(row["languages_read"])


async def is_qualified(db: AsyncSession, user_id: uuid.UUID, kind: str) -> bool:
    if await is_founder(db, user_id):
        return True
    return bool((
        await db.execute(
            text("SELECT 1 FROM labeller_qualifications WHERE user_id = :u AND kind = :k AND passed_at IS NOT NULL"),
            {"u": str(user_id), "k": kind},
        )
    ).first())


async def finish_attempt(db: AsyncSession, batch: dict, invite: dict) -> dict:
    """Score a practice or qualification attempt once every task in it is
    answered. Written ONCE (the UPDATE ... WHERE finished_at IS NULL is the
    guard): a refresh, a second tab or a retried request re-reads the result,
    it never records the attempt twice."""
    rows = (
        await db.execute(
            text("""
                SELECT t.position, t.expected, t.explanation, t.payload,
                       (SELECT e.title FROM events e WHERE e.id = t.seed_event_id) AS seed_title,
                       r.selected, r.unsure, r.skipped
                FROM label_tasks t
                JOIN label_responses r ON r.task_id = t.id AND r.invite_id = :i
                WHERE t.batch_id = :b
                  AND (CAST(:subset AS uuid[]) IS NULL OR t.id = ANY(CAST(:subset AS uuid[])))
                ORDER BY t.position
            """),
            {"i": invite["id"], "b": batch["id"], "subset": _ids(invite.get("task_ids"))},
        )
    ).mappings().all()
    rows = [{**r, "expected": _json(r["expected"]), "payload": _json(r["payload"]),
             "selected": _json(r["selected"]) or []} for r in rows]
    right = sum(is_correct(r, r["expected"]) for r in rows)
    # A test is scored over its DRAW: a drawn question with no answer is a
    # wrong one. Scoring over what was answered let an attempt that somehow
    # ended early pass on the few questions its labeller chose to answer.
    total = len(invite["task_ids"]) if invite.get("task_ids") else len(rows)
    score = right / total if total else 0.0
    passed = total > 0 and score >= PASS_MARK
    won = (
        await db.execute(
            text("UPDATE label_invites SET finished_at = now(), score = :s WHERE id = :i AND finished_at IS NULL "
                 "RETURNING id"),
            {"s": score, "i": invite["id"]},
        )
    ).first()
    if won and batch["purpose"] == "qualify" and invite.get("user_id"):
        await db.execute(
            text("""
                INSERT INTO labeller_qualifications (user_id, kind, passed_at, best_score, attempts, last_attempt_at)
                VALUES (:u, :k, CASE WHEN :p THEN now() END, :s, 1, now())
                ON CONFLICT (user_id, kind) DO UPDATE SET
                  attempts = labeller_qualifications.attempts + 1,
                  last_attempt_at = now(),
                  best_score = GREATEST(labeller_qualifications.best_score, EXCLUDED.best_score),
                  passed_at = coalesce(labeller_qualifications.passed_at, EXCLUDED.passed_at)
            """),
            {"u": str(invite["user_id"]), "k": batch["kind"], "p": passed, "s": score},
        )
    # The reasons for the ones missed — only now, when the attempt can no
    # longer be changed (plan phase 3).
    missed = [
        {"position": r["position"], "about": _about(r), "explanation": r["explanation"] or ""}
        for r in rows if not is_correct(r, r["expected"])
    ]
    return {"right": right, "total": total, "score": round(score, 4), "passed": passed,
            "pass_mark": PASS_MARK, "missed": missed, "purpose": batch["purpose"]}


def feedback(task: dict, answer: dict) -> dict:
    """What a PRACTICE answer earns straight away: right or wrong, the expected
    answer, and why. Never called for a qualification attempt."""
    expected = _json(task.get("expected"))
    return {"correct": is_correct(answer, expected), "expected": expected.get("selected") or [],
            "explanation": task.get("explanation") or ""}


def _json(value: Any) -> Any:
    """JSONB as Python — the driver hands back text on some paths (label.py
    guards the same way), and a str here would silently mark everything wrong."""
    if isinstance(value, str):
        return json.loads(value)
    return value if value is not None else {}


def _ids(value: Any) -> list[str] | None:
    return [str(x) for x in value] if value is not None else None


def _about(row: Any) -> str:
    payload = row["payload"]
    if isinstance(payload, dict) and payload.get("quote_text"):
        return f"{payload.get('speaker', '')}: “{payload['quote_text'][:140]}”"
    return row["seed_title"] or ""


# ── Live checks in work batches (plan phase 5) ──────────────────────────────


async def live_accuracy(db: AsyncSession, user_id: Any, kind: str) -> tuple[int, int]:
    """(right, answered) over this account's last CHECK_WINDOW DEFINITE answers
    to hidden check items in work batches of this kind. Unsure and skip are
    neither right nor wrong here: a check measures the answers that become gold,
    and those are the definite ones."""
    rows = (
        await db.execute(
            text("""
                SELECT r.selected, t.expected FROM label_responses r
                JOIN label_invites i ON i.id = r.invite_id
                JOIN label_tasks t ON t.id = r.task_id
                JOIN label_batches b ON b.id = t.batch_id
                WHERE i.user_id = :u AND b.kind = :k AND b.purpose = 'work'
                  AND t.expected IS NOT NULL AND NOT r.unsure AND NOT r.skipped
                ORDER BY r.created_at DESC LIMIT :n
            """),
            {"u": str(user_id), "k": kind, "n": CHECK_WINDOW},
        )
    ).mappings().all()
    right = sum(is_correct({"selected": _json(r["selected"]) or []}, _json(r["expected"])) for r in rows)
    return right, len(rows)


async def recheck(db: AsyncSession, user_id: Any, kind: str) -> bool:
    """Withdraw a kind whose live accuracy fell below LIVE_MIN. Returns True when
    it did. The retake clock restarts, so the way back is the test, tomorrow.
    A founder's is never withdrawn: it was never a test's to give."""
    if await is_founder(db, user_id):
        return False
    # One recheck at a time per (account, kind): two check answers landing
    # together could each read a window missing the other and neither withdraw
    # (security review, 2026-09-23).
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:k, 0))"),
                     {"k": f"label-recheck:{user_id}:{kind}"})
    right, n = await live_accuracy(db, user_id, kind)
    if n < CHECK_MIN or right / n >= LIVE_MIN:
        return False
    withdrawn = (
        await db.execute(
            text("UPDATE labeller_qualifications SET passed_at = NULL, last_attempt_at = now() "
                 "WHERE user_id = :u AND kind = :k AND passed_at IS NOT NULL RETURNING kind"),
            {"u": str(user_id), "k": kind},
        )
    ).first()
    return withdrawn is not None
