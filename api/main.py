"""Prism serving layer — /api/v1 REST + SSE (docs: api/README.md).

Shared by the Next.js web app now and the React Native app later.
Route handlers live in api/routes/*; this module only wires the app,
middleware, and routers. Response models live in api/schemas.py.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import errors
from api.cache_headers import ErrorInsideCors, NoIndex, PublicCacheHeaders
from api.deps import PREVIEW_ORIGIN, assert_admin_token_configured
from api.routes import (
    admin,
    admin_controls,
    admin_labellers,
    admin_marketing,
    admin_metrics,
    admin_stories,
    auth,
    beacon,
    billing,
    corrections,
    digest,
    entity,
    events,
    feed,
    grievances,
    hubs,
    label,
    labeller,
    meta,
    search,
    subject,
    trending,
    watchlist,
    weekly_digest,
)
from common.config import get_settings
from common.logging import setup_logging
from common.sentry import init as init_sentry

setup_logging()
init_sentry("api")

app = FastAPI(
    title="Prism API",
    version="0.1.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

settings = get_settings()
assert_admin_token_configured(settings)
errors.install(app)  # every error body: `detail` as before, plus the `error` envelope
# Added BEFORE CORS on purpose: each add_middleware wraps the ones added earlier, so this
# sits inside CORS and an unhandled error's 500 still carries the allow-origin header.
app.add_middleware(ErrorInsideCors)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # This project's Vercel previews only. `.*\.vercel\.app` matched every
    # tenant's deployment — vercel.app is a shared suffix anyone can publish under.
    allow_origin_regex=PREVIEW_ORIGIN,
    # The session is an HttpOnly cookie on .readprism.news (audit C5); a page on
    # www reads api with credentials, which needs the exact origin echoed back.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# One router per concern. Paths are absolute in each router, so the app's
# route set is identical to the pre-split single-file version.
# Browser cache headers on the public reads (api/cache_headers.py).
app.add_middleware(PublicCacheHeaders)
# Every response, errors included: the API host is never a page (api/cache_headers.py).
app.add_middleware(NoIndex)

app.include_router(meta.router)
app.include_router(auth.router)
app.include_router(billing.router)
app.include_router(feed.router)
app.include_router(search.router)
app.include_router(digest.router)
app.include_router(events.router)
app.include_router(corrections.router)
app.include_router(grievances.router)
app.include_router(entity.router)
app.include_router(hubs.router)
app.include_router(subject.router)
app.include_router(trending.router)
app.include_router(watchlist.router)
app.include_router(weekly_digest.router)
app.include_router(label.router)
app.include_router(labeller.router)
app.include_router(admin.router)
app.include_router(admin_labellers.router)
app.include_router(admin_controls.router)
app.include_router(admin_metrics.router)
app.include_router(admin_marketing.router)
app.include_router(admin_stories.router)
app.include_router(beacon.router)
