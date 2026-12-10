"""The actors' SQL and speaker matching shared by the entity page, the record page, the
stories and the state hubs. Moved out of api/routes/entity.py (T-031)."""

import re
from collections.abc import Sequence

from common.outlets import record_indexable_sql
from enrichment.claims import speaker_key

# Below this an entity page exists but asks not to be indexed: a stub would
# spend the crawl budget the records need. Measured on prod 2026-09-22: 55,214
# entities, 5,995 with >= 3. Raised 3 -> 4 on 2026-09-27: 29 of 100 indexable
# pages had under 150 words and 28 of them were three-record actors, the kind
# Google files as "crawled - currently not indexed"; at four, 1 of 71 was thin.
# Since 2026-11-02 the four are INDEXED records (two outlets or more): 11,120 of
# 27,824 indexable actors listed fewer than two of those, a page of one-outlet
# rewrites, and Search Console held 7,953 pages discovered but never crawled.
# Indexable actors 27,824 -> 9,200. The page still lists every served record.
INDEXABLE_MIN_RECORDS = 4


def speaker_fold(name: str) -> str:
    """speaker_key with the spaces taken out: "D.K. Shivakumar", "D K Shivakumar"
    and "DK Shivakumar" are one string."""
    return speaker_key(name).replace(" ", "")


def speaker_keys(name: str, aliases: Sequence[str] | None) -> set[str]:
    """The folded strings a speaker must equal IN FULL to be this entity: its name
    and its aliases. A one-word alias of a longer name is a surname or a first
    name ("Reddy", "Modi"), which names nobody in particular (two different
    Reddys: enrichment/claims.speaker_key), so it never counts."""
    one_word = len(speaker_key(name).split()) == 1
    keys = {speaker_fold(name)} | {
        speaker_fold(a) for a in aliases or []
        if isinstance(a, str) and (one_word or len(speaker_key(a).split()) > 1)
    }
    return keys - {""}


def indexable_sql(id_column: str) -> str:
    """SQL: does this entity's page ask to be indexed? The rule get_entity and the
    sitemap apply, for the chips that link to it: 85% of crawled entity pages were
    stubs (2026-09-27), found through links that could have said nofollow. Stops
    at the floor, so a national magnet costs three index probes, not a count.

    `id_column` is a column reference ("en.id"), pasted into the SQL — never a
    value, so anything but an identifier is refused."""
    if not re.fullmatch(r"[a-z_]+(\.[a-z_]+)?", id_column):
        raise ValueError(f"not a column reference: {id_column!r}")
    return f"""(SELECT count(*) FROM (
        SELECT 1 FROM event_entities ee_i JOIN events e_i ON e_i.id = ee_i.event_id
        WHERE ee_i.entity_id = {id_column} AND {record_indexable_sql("e_i")}
        LIMIT {INDEXABLE_MIN_RECORDS}) indexed) >= {INDEXABLE_MIN_RECORDS}"""
