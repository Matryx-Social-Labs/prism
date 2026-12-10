"""Every tool runs as ``python -m tools.X``, so this runs before any engine is built:
a non-local DATABASE_URL gains ``ssl=require`` for the tools on the app's own
engine (common/db.py). Local and private URLs are left untouched (T-026-b)."""

from tools._tls import app_url_requires_tls

app_url_requires_tls()
