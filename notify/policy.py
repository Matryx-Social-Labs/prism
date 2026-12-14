"""When a reader may be told something (T-036). Pure: every time here is reader-local and aware.

Notification fatigue is the commonest reason people switch alerts off, so the policy is in code
from the first send: quiet hours, at most FOLLOW_CAP follow alerts a local day, and what is held
(by the cap or the night) is told once, as a digest, the next morning. A day's ceiling is
FOLLOW_CAP follow alerts + 1 digest + 1 edition trigger.
"""

import datetime as dt
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

IST = ZoneInfo("Asia/Kolkata")
QUIET_START = dt.time(22, 0)
QUIET_END = dt.time(7, 0)
FOLLOW_CAP = 3  # follow alerts a reader a local day
DEFAULT_EDITION_TIME = dt.time(7, 30)


def local_zone(name: str | None) -> ZoneInfo:
    """The reader's zone; none, or one Python does not know, is India's."""
    try:
        return ZoneInfo(name) if name else IST
    except (ZoneInfoNotFoundError, ValueError):
        return IST


def quiet(local: dt.datetime) -> bool:
    t = local.time()
    return t >= QUIET_START or t < QUIET_END


def follow_statuses(local: dt.datetime, sent_today: int, n: int) -> list[str]:
    """What becomes of `n` new follow alerts, in order, given how many went out this local day."""
    if quiet(local):
        return ["held"] * n
    go = min(max(FOLLOW_CAP - sent_today, 0), n)
    return ["dry_run"] * go + ["held"] * (n - go)


def digest_due(local: dt.datetime, earliest_held: dt.datetime | None) -> bool:
    """One digest of everything held since the last one, at the first tick outside quiet hours
    once a hold predates this morning's QUIET_END: the night's holds go at 07:00, and what the
    cap held during the day waits for the next morning."""
    if earliest_held is None or quiet(local):
        return False
    morning = local.replace(hour=QUIET_END.hour, minute=QUIET_END.minute, second=0, microsecond=0)
    return earliest_held < morning


def edition_due(local: dt.datetime, chosen: dt.time) -> bool:
    """From the reader's chosen time until quiet hours begin (a 06:00 reader is not told at 23:00).
    A time chosen inside quiet hours is the reader's to choose: 06:00 is honoured from 06:00, and
    22:30 from 22:30 until midnight."""
    t = local.time()
    if t < chosen:
        return False
    return t < QUIET_START or chosen >= QUIET_START
