"""The notification policy (T-036): quiet hours, the daily cap, the digest and the edition's hour.

Pure functions on reader-local times; the database side is tests/test_notify_run.py.
"""

import datetime as dt
from zoneinfo import ZoneInfo

import pytest

from notify.policy import FOLLOW_CAP, digest_due, edition_due, follow_statuses, local_zone, quiet

IST = ZoneInfo("Asia/Kolkata")


def _at(hour: int, minute: int = 0, day: int = 14) -> dt.datetime:
    return dt.datetime(2026, 12, day, hour, minute, tzinfo=IST)


@pytest.mark.parametrize(("hour", "minute", "expected"), [
    (21, 59, False), (22, 0, True), (23, 30, True), (0, 0, True), (6, 59, True), (7, 0, False), (12, 0, False),
])
def test_quiet_hours_run_from_ten_at_night_to_seven_in_the_morning(hour, minute, expected):
    assert quiet(_at(hour, minute)) is expected


def test_the_first_three_alerts_of_a_day_go_and_the_rest_are_held():
    # Act
    statuses = follow_statuses(_at(12), sent_today=0, n=5)

    # Assert
    assert statuses == ["dry_run"] * FOLLOW_CAP + ["held"] * 2


def test_alerts_already_sent_today_count_toward_the_cap():
    assert follow_statuses(_at(12), sent_today=2, n=3) == ["dry_run", "held", "held"]
    assert follow_statuses(_at(12), sent_today=FOLLOW_CAP, n=1) == ["held"]


def test_every_alert_in_quiet_hours_is_held():
    assert follow_statuses(_at(23), sent_today=0, n=2) == ["held", "held"]
    assert follow_statuses(_at(6, 59), sent_today=0, n=1) == ["held"]


def test_nothing_held_means_no_digest():
    assert digest_due(_at(7, 5), None) is False


def test_an_overnight_hold_is_digested_at_the_first_tick_after_seven():
    # Arrange: held at 23:00 the night before
    held = _at(23, day=13)

    # Act / Assert
    assert digest_due(_at(6, 55), held) is False  # still quiet
    assert digest_due(_at(7, 0), held) is True


def test_a_hold_from_after_midnight_is_digested_the_same_morning():
    # The night is one night: 02:00 is held into the 07:00 digest, not the next day's
    assert digest_due(_at(7, 5), _at(2)) is True


def test_an_alert_held_by_the_cap_today_waits_for_tomorrows_digest():
    # Arrange: the cap held one at 15:00
    held = _at(15)

    # Act / Assert
    assert digest_due(_at(15, 5), held) is False
    assert digest_due(_at(21, 55), held) is False
    assert digest_due(_at(7, 0, day=15), held) is True


def test_the_digest_compares_instants_not_wall_clocks():
    # Arrange: held at 07:30 IST, which is 02:00 UTC, before 07:00 for a reader in London
    london = ZoneInfo("Europe/London")
    held = _at(7, 30)

    # Act / Assert: 08:00 London the same day is after the hold and after London's 07:00
    assert digest_due(dt.datetime(2026, 12, 14, 8, 0, tzinfo=london), held) is True


@pytest.mark.parametrize(("chosen", "now", "expected"), [
    (dt.time(7, 30), _at(7, 29), False),
    (dt.time(7, 30), _at(7, 30), True),
    (dt.time(7, 30), _at(13, 0), True),  # an edition written late is still announced that day
    (dt.time(7, 30), _at(22, 0), False),  # but not into the night
    (dt.time(6, 0), _at(6, 5), True),  # the reader chose a time inside quiet hours: theirs to choose
    (dt.time(6, 0), _at(23, 0), False),
    (dt.time(22, 30), _at(22, 45), True),
    (dt.time(22, 30), _at(22, 15), False),
])
def test_the_edition_is_announced_from_the_readers_chosen_time_until_the_night(chosen, now, expected):
    assert edition_due(now, chosen) is expected


def test_an_unknown_time_zone_is_read_as_india():
    assert local_zone("Not/AZone") == IST
    assert local_zone(None) == IST
    assert local_zone("Europe/London") == ZoneInfo("Europe/London")
