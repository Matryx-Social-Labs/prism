"""The served rule, once, on event_listing `l` (a leaf: imports nothing from api.queries)."""

import json

from common.outlets import RAW_RECORD_FEEDS

# Feeds that published raw database records rather than journalism (their
# collectors are gone; see common/outlets.RAW_RECORD_FEEDS). An event sourced
# WHOLLY from these is a record and is never served, to any lens; one that also
# carries a newsroom slug is real coverage. Declared once — the SQL and the JSON
# form have to agree, and when they drifted the window quotaed one set of rows
# while the filter dropped another.
CVE_ONLY_SOURCES = RAW_RECORD_FEEDS
CVE_ONLY_JSON = json.dumps(sorted(CVE_ONLY_SOURCES))

# A record merged away has no row in the listing.
# LISTED is from one outlet or more; SERVED is LISTED and not wholly a raw-record
# feed (needs :cve_only). Read from the listing, never events.projection: 228k
# records, projection 336 MB out of line, cold reads past the 30 s timeout (T-096-b).
LISTED = "COALESCE(jsonb_array_length(l.source_slugs), 0) > 0"
CVE_ONLY = "l.source_slugs <@ CAST(:cve_only AS jsonb)"
SERVED = f"{LISTED} AND NOT ({CVE_ONLY})"
