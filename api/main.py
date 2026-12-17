"""Prism serving layer — /api/v1 REST + SSE (docs: api/README.md).

Shared by the Next.js web app now and the React Native app later.
Route handlers live in api/routes/*; this module only wires the app,
middleware, and routers. Response models live in api/schemas.py.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.routing import APIRoute

from api import errors
from api.cache_headers import ErrorInsideCors, NoIndex, PublicCacheHeaders
from api.deps import (
    PREVIEW_ORIGIN,
    assert_admin_token_configured,
    assert_email_provider_configured,
    assert_schema_at_head,
    docs_urls,
)
from api.request_trace import RequestTrace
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
    edition,
    entity,
    events,
    feed,
    grievances,
    hubs,
    label,
    labeller,
    links,
    me,
    me_profile,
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


def unique_id(route: APIRoute) -> str:
    """Operation id `{router module}_{function}`: stable when a path moves; bare names collide (`verify`)."""
    return f"{route.endpoint.__module__.rsplit('.', 1)[-1]}_{route.endpoint.__name__}"


settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await assert_schema_at_head(settings)  # raising here fails uvicorn's start, so /healthz never passes
    yield


app = FastAPI(
    title="Prism API",
    lifespan=lifespan,
    version="0.1.0",
    openapi_url="/api/openapi.json",
    generate_unique_id_function=unique_id,
    **docs_urls(settings),  # closed outside local; the schema itself stays served
)
assert_admin_token_configured(settings)
assert_email_provider_configured(settings)
errors.install(app)  # every error body: `detail` as before, plus the `error` envelope
# Each add_middleware wraps the ones added earlier, so the first added sits innermost.
# Browser cache headers on the public reads (api/cache_headers.py). Innermost on purpose: it
# holds a read's start until the body is whole, so ErrorInsideCors must sit outside it and
# see only what was really sent, or a handler that raises after its start gets no JSON 500.
app.add_middleware(PublicCacheHeaders)
# Added BEFORE CORS on purpose: this sits inside CORS, so an unhandled error's 500 still
# carries the allow-origin header.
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

# Every response, errors included: the API host is never a page (api/cache_headers.py).
app.add_middleware(NoIndex)
# Outermost: one log line of where a search's time went, every middleware and the commit included (T-037-c).
app.add_middleware(RequestTrace)

# One router per concern, grouped by who may call it (docs/API-CONVENTIONS.md). Paths are
# absolute in each router; the route-surface test reads this mapping (tests/test_api_routes.py).
ROUTERS = {
    "public": [
        meta.router, feed.router, search.router, digest.router, events.router, corrections.router,
        grievances.router, entity.router, hubs.router, subject.router, trending.router, beacon.router,
        links.router, edition.router,
    ],
    "reader": [auth.router, billing.router, me.router, me_profile.router, watchlist.router, weekly_digest.router],
    "metered": [events.metered],
    "internal": [
        label.router, labeller.router, admin.router, admin_labellers.router, admin_controls.router,
        admin_metrics.router, admin_marketing.router, admin_stories.router, grievances.admin, edition.admin,
    ],
}
# Internal routes are served but left out of the schema; the rest document the error envelope
# (it replaces FastAPI's default 422 body).
for tag, routers in ROUTERS.items():
    for router in routers:
        app.include_router(
            router, tags=[tag], include_in_schema=tag != "internal", responses={"4XX": {"model": errors.ErrorResponse}}
        )
