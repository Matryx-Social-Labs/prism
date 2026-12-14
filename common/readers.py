"""How long reader state is kept (T-035).

Reading history is personal data: it is kept only with the account's consent
(users.reads_consented_at) and only this long. These constants are the single place
the periods are stated; the API and the worker's daily purge import them.
"""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

READS_RETENTION_DAYS = 180  # a read mark is kept this long after the reader last opened the story
IDLE_DEVICE_READER_DAYS = 400  # a signed-out reader (and its follows) nobody wrote to for this long; the cookie's own max age


async def purge(session: AsyncSession) -> tuple[int, int]:
    """Deletes expired read marks and idle signed-out readers (their follows cascade).
    An account's reader row is never purged. Returns (read marks, device readers) removed."""
    reads = await session.execute(
        text("DELETE FROM reads WHERE last_seen_at < now() - make_interval(days => :d)"),
        {"d": READS_RETENTION_DAYS},
    )
    devices = await session.execute(
        text("DELETE FROM readers WHERE user_id IS NULL AND last_seen_at < now() - make_interval(days => :d)"),
        {"d": IDLE_DEVICE_READER_DAYS},
    )
    return reads.rowcount, devices.rowcount
