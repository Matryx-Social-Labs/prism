"""Route-surface guard: the app must expose exactly these endpoints.

Locks the router split (api/routes/*) against accidental drift — a moved or
dropped route fails here instead of in production. Update EXPECTED deliberately
when adding endpoints (auth/billing/watchlist land here in later freemium PRs).

The surface is read from the routers the app includes (api/main.ROUTERS), not
from `app.openapi()`: internal routes are served but left out of the schema, and
FastAPI 0.139's `app.routes` no longer lists single routes.
"""

from annotated_types import Ge, Le
from fastapi.testclient import TestClient

from api.deps import docs_urls, is_local
from api.main import ROUTERS, app, unique_id
from api.routes import meta
from api.routes.weekly_digest import HTML_ERROR
from common.config import get_settings

EXPECTED = {
    ("GET", "/healthz"),
    ("GET", "/api/v1/lenses"),
    ("GET", "/api/v1/config"),
    ("GET", "/api/v1/taxonomy"),
    ("GET", "/api/v1/sitemap/records"),
    ("GET", "/api/v1/sitemap/records/months"),
    ("GET", "/api/v1/sitemap/stories"),
    ("GET", "/api/v1/sitemap/news"),
    ("GET", "/api/v1/sitemap/atom"),
    ("GET", "/api/v1/sitemap/entities"),
    ("GET", "/api/v1/entity/{slug}"),
    ("GET", "/api/v1/edition/{date}"),
    ("GET", "/api/v1/subjects"),
    ("GET", "/api/v1/subject/{path}"),
    ("GET", "/api/v1/regions"),
    # State hubs and the day archive (marketing audit 02, P1-1 / P1-2).
    ("GET", "/api/v1/regions/hubs"),
    ("GET", "/api/v1/regions/{code}"),
    ("GET", "/api/v1/archive"),
    ("GET", "/api/v1/archive/{day}"),
    ("POST", "/api/v1/csp-report"),
    ("GET", "/api/v1/sources"),
    ("GET", "/api/v1/corrections"),
    # The IT Rules grievance mechanism (api/routes/grievances.py).
    ("POST", "/api/v1/grievances"),
    ("GET", "/api/v1/grievances/report"),
    ("GET", "/api/v1/admin/grievances"),
    ("PATCH", "/api/v1/admin/grievances/{ref}"),
    # The week's record by email (api/routes/weekly_digest.py): the toggle and the one-click way out.
    ("GET", "/api/v1/me/digest"),
    ("PUT", "/api/v1/me/digest"),
    ("GET", "/api/v1/digest/unsubscribe"),
    ("POST", "/api/v1/digest/unsubscribe"),
    # The daily email's consent (T-036-b): the toggle and its own one-click way out.
    ("PUT", "/api/v1/me/daily-email"),
    ("GET", "/api/v1/daily-email/unsubscribe"),
    ("POST", "/api/v1/daily-email/unsubscribe"),
    ("GET", "/api/v1/events/{event_id}/versions"),
    ("GET", "/api/v1/professions"),
    ("GET", "/api/v1/languages"),
    ("POST", "/api/v1/auth/request"),
    ("POST", "/api/v1/auth/cookie"),
    ("POST", "/api/v1/auth/verify"),
    ("POST", "/api/v1/auth/verify-code"),
    ("POST", "/api/v1/auth/google"),
    ("POST", "/api/v1/auth/apple"),
    ("GET", "/api/v1/billing/plans"),
    ("POST", "/api/v1/billing/razorpay/webhook"),
    ("POST", "/api/v1/email/resend/webhook"),
    ("POST", "/api/v1/billing/checkout"),
    ("POST", "/api/v1/billing/verify"),
    ("POST", "/api/v1/billing/cancel"),
    ("POST", "/api/v1/billing/pause"),
    ("POST", "/api/v1/billing/resume"),
    ("POST", "/api/v1/billing/refund"),
    ("GET", "/api/v1/billing/history"),
    ("GET", "/api/v1/billing/me"),
    ("POST", "/api/v1/auth/profile"),
    ("GET", "/api/v1/auth/me"),
    ("DELETE", "/api/v1/auth/session"),
    # The reader's signed-in devices and browsers: list, revoke one, revoke the rest (T-034).
    ("GET", "/api/v1/me/sessions"),
    ("DELETE", "/api/v1/me/sessions/{session_id}"),
    ("DELETE", "/api/v1/me/sessions"),
    ("GET", "/api/v1/feed"),
    ("GET", "/api/v1/search"),
    ("POST", "/api/v1/check"),
    ("GET", "/api/v1/digest/markets"),
    ("GET", "/api/v1/trending"),
    ("GET", "/api/v1/trending/{slug}"),
    # One page of a story's developments, without its header (the story page's "Older").
    ("GET", "/api/v1/trending/{slug}/developments"),
    ("GET", "/api/v1/events/{event_id}"),
    ("GET", "/api/v1/events/{event_id}/brief"),
    ("GET", "/api/v1/events/{event_id}/questions"),
    ("POST", "/api/v1/events/{event_id}/ask"),
    ("GET", "/api/v1/me/follows"),
    ("POST", "/api/v1/me/follows"),
    ("DELETE", "/api/v1/me/follows"),
    ("POST", "/api/v1/me/follows/merge"),
    ("POST", "/api/v1/me/devices"),
    ("DELETE", "/api/v1/me/devices"),
    ("GET", "/api/v1/me/profile"),
    ("PUT", "/api/v1/me/profile"),
    ("GET", "/api/v1/me/reads"),
    ("POST", "/api/v1/me/reads"),
    ("GET", "/api/v1/me/entitlements"),
    ("GET", "/api/v1/watchlist"),
    ("POST", "/api/v1/watchlist"),
    ("DELETE", "/api/v1/watchlist"),
    ("GET", "/api/v1/watchlist/events"),
    ("POST", "/api/v1/admin/pipeline/run"),
    ("GET", "/api/v1/admin/status"),
    # The /admin dashboard, guarded by a founder account (api/deps.require_admin_user).
    ("GET", "/api/v1/admin/me"),
    ("GET", "/api/v1/admin/audit"),
    # Running the labeller workspace from /admin (api/routes/admin_labellers.py).
    ("GET", "/api/v1/admin/labellers"),
    ("POST", "/api/v1/admin/labellers/status"),
    ("POST", "/api/v1/admin/labellers/add"),
    ("POST", "/api/v1/admin/labellers/qualify"),
    ("GET", "/api/v1/admin/batches"),
    ("POST", "/api/v1/admin/batches/{key}/listed"),
    ("POST", "/api/v1/admin/batches/{key}/open"),
    ("POST", "/api/v1/admin/batches/{key}/languages"),
    ("GET", "/api/v1/admin/batches/{key}/items"),
    ("PUT", "/api/v1/admin/batches/{key}/explanations"),
    # The product's numbers for founders and investors (api/routes/admin_metrics.py).
    ("GET", "/api/v1/admin/metrics"),
    ("GET", "/api/v1/admin/metrics/weekly.csv"),
    ("GET", "/api/v1/admin/notifications"),
    ("GET", "/api/v1/admin/coverage"),
    ("GET", "/api/v1/admin/spend"),
    ("GET", "/api/v1/admin/pipeline"),
    ("GET", "/api/v1/admin/quality"),
    # People, read-only switches, and the collection trigger (api/routes/admin_controls.py).
    ("GET", "/api/v1/admin/people"),
    ("GET", "/api/v1/admin/flags"),
    ("POST", "/api/v1/admin/pipeline/trigger"),
    ("GET", "/api/v1/admin/sources"),
    ("POST", "/api/v1/admin/sources"),
    ("POST", "/api/v1/admin/sources/{slug}/enabled"),
    # Cookieless usage counts from the web (api/routes/beacon.py).
    ("POST", "/api/v1/beacon"),
    # Labelling — how the gold set grows without a checkout (api/routes/label.py).
    ("POST", "/api/v1/label/{key}/join"),
    ("GET", "/api/v1/label/{key}"),
    ("GET", "/api/v1/label/{key}/next"),
    ("POST", "/api/v1/label/{key}/answer"),
    ("GET", "/api/v1/label/{key}/export"),
    # The labeller workspace in front of it: apply, approval, your batches (api/routes/labeller.py).
    ("GET", "/api/v1/labeller/me"),
    ("POST", "/api/v1/labeller/apply"),
    ("GET", "/api/v1/labeller/batches"),
    ("POST", "/api/v1/labeller/batches/{key}/start"),
    # Practice and the qualification test for a task kind (phase 3).
    ("POST", "/api/v1/labeller/practice/{kind}/start"),
    ("POST", "/api/v1/labeller/qualify/{kind}/start"),
    # Guides, served only to applicants and to a batch's own invites (plan: guides behind sign-in).
    ("GET", "/api/v1/labeller/guides/{kind}"),
    ("GET", "/api/v1/label/{key}/guide"),
    # Founder share links (/admin/marketing) and the short address's lookup.
    ("GET", "/api/v1/admin/links"),
    ("POST", "/api/v1/admin/links"),
    ("PATCH", "/api/v1/admin/links/{code}"),
    ("GET", "/api/v1/admin/stories"),
    ("POST", "/api/v1/admin/stories/{slug}/pin"),
    ("DELETE", "/api/v1/admin/stories/{slug}/pin"),
    ("GET", "/api/v1/admin/edition/{date}"),
    ("PUT", "/api/v1/admin/edition/{date}/overrides/{event_id}"),
    ("DELETE", "/api/v1/admin/edition/{date}/overrides/{event_id}"),
    ("GET", "/api/v1/links/{code}"),
}


def _routes(tags=ROUTERS, in_schema_only: bool = False) -> set[tuple[str, str]]:
    return {
        (method, route.path_format)
        for tag in tags
        for router in ROUTERS[tag]
        for route in router.routes
        for method in route.methods
        if route.include_in_schema or not in_schema_only
    }


def test_route_surface_matches_expected():
    served = _routes()
    assert served == EXPECTED, {"missing": EXPECTED - served, "extra": served - EXPECTED}


def test_the_app_serves_only_the_routers_in_ROUTERS_and_its_docs():
    # A router included, or a route added, on `app` outside ROUTERS would escape the surface test above.
    included = [r.original_router for r in app.routes if hasattr(r, "original_router")]
    loose = {r.path for r in app.routes if not hasattr(r, "original_router")}
    assert sorted(map(id, included)) == sorted(id(router) for routers in ROUTERS.values() for router in routers)
    docs = {app.openapi_url, app.docs_url, app.redoc_url, app.docs_url and app.swagger_ui_oauth2_redirect_url}
    assert loose == docs - {None}


def test_healthz_exposes_a_bounded_freshness_window(monkeypatch):
    # The probe is hidden from the schema (api/contract.py HIDDEN), so read its declared query parameter.
    route = next(r for r in meta.router.routes if r.path == "/healthz")
    window = next(p for p in route.dependant.query_params if p.name == "freshness_window_hours")

    assert window.field_info.annotation is int
    assert window.field_info.default == 24
    assert window.field_info.metadata == [Ge(1), Le(168)]
    assert window.field_info.description == "Recent observation window used for stage-latency telemetry."
    # And the bounds hold on the wire: one hour below and one above are refused before any query.
    monkeypatch.setitem(app.dependency_overrides, meta._db_or_none, lambda: None)
    with TestClient(app) as c:
        assert [c.get(f"/healthz?freshness_window_hours={h}").status_code for h in (0, 169)] == [422, 422]


PUBLISHED_TAGS = {"public", "reader", "metered"}


def _operations() -> list[tuple[str, str, dict]]:
    return [(m.upper(), path, op) for path, ops in app.openapi()["paths"].items() for m, op in ops.items()]


def test_the_schema_publishes_every_route_but_the_internal_ones():
    published = {(m, path) for m, path, _ in _operations()}
    assert published == _routes(PUBLISHED_TAGS, in_schema_only=True)
    assert not published & _routes(["internal"])
    # Admin routes sit on internal routers (grievances.admin for the grievance queue).
    assert not {(m, path) for m, path in published if "/admin/" in path}


def test_every_published_operation_has_exactly_one_public_tag():
    wrong = {(m, path): op.get("tags") for m, path, op in _operations() if len(op.get("tags", [])) != 1}
    wrong |= {(m, path): op["tags"] for m, path, op in _operations() if op.get("tags", [None])[0] not in PUBLISHED_TAGS}
    assert not wrong
    assert {op["tags"][0] for _, _, op in _operations()} == PUBLISHED_TAGS


def test_the_metered_reads_are_tagged_metered():
    tags = {(m, path): op["tags"] for m, path, op in _operations()}
    assert tags[("GET", "/api/v1/events/{event_id}")] == ["public"]
    assert tags[("GET", "/api/v1/events/{event_id}/brief")] == ["metered"]
    assert tags[("GET", "/api/v1/events/{event_id}/questions")] == ["metered"]
    assert tags[("POST", "/api/v1/events/{event_id}/ask")] == ["metered"]


def test_an_error_reply_is_documented_as_the_envelope_not_fastapis_422():
    # The emailed unsubscribe link answers a bad token with a page (api/routes/weekly_digest.py).
    html_pages = {(m, f"/api/v1/{kind}/unsubscribe") for m in ("GET", "POST") for kind in ("digest", "daily-email")}
    for m, path, op in _operations():
        responses = op["responses"]
        assert "422" not in responses, (m, path)
        content = responses["4XX"]["content"]
        if (m, path) in html_pages:
            assert content == HTML_ERROR["4XX"]["content"], (m, path)
            continue
        assert content == {"application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}}, (m, path)


def test_operation_ids_are_module_and_function_and_unique():
    ids = [op["operationId"] for _, _, op in _operations()]
    assert len(ids) == len(set(ids))
    by_route = {(m, path): op["operationId"] for m, path, op in _operations()}
    # Stable: named by code, not by path, so a moved path keeps its id.
    assert by_route[("GET", "/api/v1/events/{event_id}")] == "events_get_event"
    assert by_route[("GET", "/api/v1/events/{event_id}/brief")] == "events_get_brief"
    assert by_route[("GET", "/api/v1/feed")] == "feed_get_feed"
    assert by_route[("POST", "/api/v1/auth/verify")] == "auth_verify"
    assert by_route[("POST", "/api/v1/billing/verify")] == "billing_verify"
    # Unique over the internal routes too, which a later tag change could publish.
    every = [unique_id(route) for tag in ROUTERS for router in ROUTERS[tag] for route in router.routes]
    assert len(every) == len(set(every))


def test_the_docs_close_outside_local_and_the_schema_stays():
    settings = get_settings()
    prod = settings.model_copy(update={"prism_web_url": "https://readprism.news"})
    local = settings.model_copy(update={"prism_web_url": "http://localhost:3000"})
    assert docs_urls(prod) == {"docs_url": None, "redoc_url": None}
    assert docs_urls(local) == {"docs_url": "/api/docs", "redoc_url": "/redoc"}
    assert (app.docs_url, app.redoc_url) == tuple(docs_urls(settings).values())
    assert app.openapi_url == "/api/openapi.json"


def test_local_is_the_hostname_not_a_substring():
    settings = get_settings()

    def local(url: str) -> bool:
        return is_local(settings.model_copy(update={"prism_web_url": url}))

    assert local("http://localhost:3000")
    assert local("http://127.0.0.1:3000")
    assert not local("https://localhost-preview.example.com")
    assert not local("https://x.localhost.example")
    assert not local("https://readprism.news/?next=http://localhost")
    on_railway = settings.model_copy(update={"railway_environment_id": "an-environment-id"})
    assert not is_local(on_railway.model_copy(update={"prism_web_url": "http://localhost:3000"}))
    assert docs_urls(on_railway.model_copy(update={"prism_web_url": "http://localhost:3000"}))["docs_url"] is None
