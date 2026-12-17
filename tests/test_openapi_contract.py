"""The committed OpenAPI document and its CI check (api/contract.py).

Each case breaks a copy of the live schema the way a real change would and asserts the
check names it: drift from the committed file, a new untyped reply, a stale allowlist entry, a
published route hidden from the schema without its name in HIDDEN.
"""

import copy
import json

import pytest
from fastapi import APIRouter

from api import contract
from api.main import ROUTERS, app
from api.schemas import CyberFacts


@pytest.fixture
def schema() -> dict:
    return copy.deepcopy(app.openapi())


def _operation(schema: dict, operation_id: str) -> dict:
    return next(op for ops in schema["paths"].values() for op in ops.values() if op["operationId"] == operation_id)


def _json_2xx(op: dict) -> dict:
    return op["responses"]["200"]["content"]["application/json"]


def test_the_committed_file_is_the_live_schema():
    assert contract.PATH.read_text(encoding="utf-8") == contract.render(app.openapi())
    assert contract.problems(app.openapi(), contract.PATH.read_text(encoding="utf-8")) == []
    assert contract.hidden_problems(ROUTERS) == []


def test_drift_from_the_committed_file_fails(schema):
    committed = contract.render(schema)
    _operation(schema, "feed_get_feed")["summary"] = "moved"
    found = contract.problems(schema, committed)
    assert len(found) == 1 and "api/openapi.json" in found[0] and contract.REGENERATE in found[0]


def test_an_untyped_published_reply_outside_the_allowlist_fails(schema):
    assert "feed_get_feed" not in contract.UNTYPED
    _json_2xx(_operation(schema, "feed_get_feed"))["schema"] = {}
    found = contract.problems(schema, contract.render(schema))
    assert any("feed_get_feed" in p and "unknown" in p for p in found), found


def test_an_allowlisted_untyped_reply_passes(schema, monkeypatch):
    monkeypatch.setattr(contract, "UNTYPED", ("feed_get_feed",))
    _json_2xx(_operation(schema, "feed_get_feed"))["schema"] = {}
    assert contract.problems(schema, contract.render(schema)) == []


def test_an_untyped_error_reply_fails_even_on_an_allowlisted_operation(schema, monkeypatch):
    monkeypatch.setattr(contract, "UNTYPED", ("feed_get_feed",))
    _json_2xx(_operation(schema, "feed_get_feed"))["schema"] = {}
    _operation(schema, "feed_get_feed")["responses"]["4XX"]["content"]["application/json"]["schema"] = {"type": "object"}
    found = contract.problems(schema, contract.render(schema))
    assert found == ["feed_get_feed: its 4XX error reply is `unknown` at /; errors are ErrorResponse"], found


def test_an_allowlisted_operation_that_is_gone_fails(schema, monkeypatch):
    monkeypatch.setattr(contract, "UNTYPED", ("meta_get_regions",))
    del schema["paths"]["/api/v1/regions"]["get"]
    found = contract.problems(schema, contract.render(schema))
    assert found == ["meta_get_regions no longer exists; delete it from UNTYPED in api/contract.py"], found


def test_an_allowlisted_operation_that_is_now_typed_fails(schema, monkeypatch):
    monkeypatch.setattr(contract, "UNTYPED", ("meta_get_regions",))
    found = contract.problems(schema, contract.render(schema))
    assert found == ["meta_get_regions is typed now; delete it from UNTYPED in api/contract.py"], found


def test_every_reply_is_typed_and_the_allowlist_is_empty():
    assert contract.UNTYPED == ()


def _hidden_route() -> APIRouter:
    router = APIRouter()

    @router.get("/sneaky", include_in_schema=False)
    async def sneaky():
        return {}

    return router


@pytest.mark.parametrize("tag", ["public", "reader", "metered"])
def test_a_published_route_hidden_from_the_schema_without_a_name_fails(tag):
    routers = {**ROUTERS, tag: [*ROUTERS[tag], _hidden_route()]}
    found = contract.hidden_problems(routers)
    assert found == ["GET /sneaky: hidden from the schema on a published router; type it or name it in HIDDEN"], found


def test_a_hidden_internal_route_needs_no_name():
    assert contract.hidden_problems({**ROUTERS, "internal": [*ROUTERS["internal"], _hidden_route()]}) == []


def test_a_named_hidden_route_passes(monkeypatch):
    monkeypatch.setattr(contract, "HIDDEN", (*contract.HIDDEN, "GET /sneaky"))
    assert contract.hidden_problems({**ROUTERS, "public": [*ROUTERS["public"], _hidden_route()]}) == []


def test_a_second_path_on_a_named_function_fails(monkeypatch):
    """The name is the path, not the function: stacking a new path on an allowed one is caught."""
    router = _hidden_route()
    router.add_api_route("/sneakier", router.routes[0].endpoint, methods=["GET"], include_in_schema=False)
    monkeypatch.setattr(contract, "HIDDEN", (*contract.HIDDEN, "GET /sneaky"))
    found = contract.hidden_problems({**ROUTERS, "public": [*ROUTERS["public"], router]})
    assert found == ["GET /sneakier: hidden from the schema on a published router; type it or name it in HIDDEN"], found


def test_a_route_that_is_not_an_api_route_is_flagged():
    """A plain Starlette route serves outside the schema whatever include_in_schema says."""
    router = APIRouter()
    router.add_route("/plain", lambda request: None)
    found = contract.hidden_problems({**ROUTERS, "public": [*ROUTERS["public"], router]})
    assert found == [f"{m} /plain: hidden from the schema on a published router; type it or name it in HIDDEN" for m in ("GET", "HEAD")], found


def test_a_hidden_name_that_is_gone_fails(monkeypatch):
    monkeypatch.setattr(contract, "HIDDEN", (*contract.HIDDEN, "GET /gone"))
    found = contract.hidden_problems(ROUTERS)
    assert found == ["GET /gone is not a hidden published route; delete it from HIDDEN in api/contract.py"], found


def test_a_reply_without_a_json_body_needs_no_allowlist_entry(schema):
    op = _operation(schema, "feed_get_feed")
    op["responses"]["200"]["content"] = {"text/html": {"schema": {}}}
    op["responses"]["204"] = {"description": "No Content"}
    assert contract.problems(schema, contract.render(schema)) == []


def test_a_path_items_shared_keys_are_not_operations(schema):
    path_item = schema["paths"]["/api/v1/feed"]
    path_item["summary"] = "The feed"
    path_item["parameters"] = [{"name": "x", "in": "query", "schema": {"type": "string"}}]
    assert contract.problems(schema, contract.render(schema)) == []


def test_the_allowlists_are_sorted_and_untyped_names_only_published_operations():
    assert list(contract.UNTYPED) == sorted(contract.UNTYPED)
    assert list(contract.HIDDEN) == sorted(contract.HIDDEN)
    ids = {op["operationId"] for ops in app.openapi()["paths"].values() for op in ops.values()}
    assert set(contract.UNTYPED) <= ids


COMPONENTS = {
    "Loose": {"type": "object", "properties": {"x": {"type": "object", "additionalProperties": True}}},
    "Tight": {"type": "object", "properties": {"x": {"type": "string"}, "self": {"$ref": "#/components/schemas/Tight"}}},
    "Cycle": {"type": "object", "properties": {"next": {"$ref": "#/components/schemas/Cycle"}, "v": {}}},
}


@pytest.mark.parametrize(
    "node",
    [
        {},
        {"title": "Only a title"},
        {"type": "object"},
        {"type": "object", "additionalProperties": True},
        {"type": "array"},
        {"type": "array", "items": {"type": "array", "items": {}}},
        {"type": "array", "items": {"type": "object"}},
        {"anyOf": [{"type": "string"}, {"type": "object", "additionalProperties": True}]},
        {"anyOf": [{"type": "null"}, {"$ref": "#/components/schemas/Loose"}]},
        {"type": "object", "properties": {"a": {"type": "object", "additionalProperties": {}}}},
        {"$ref": "#/components/schemas/Cycle"},
        {"type": "array", "items": True},
        {"type": "array", "items": {"type": "array", "items": {"type": "object", "additionalProperties": True}}},
        {"type": "object", "patternProperties": {"^x-": {}}},
    ],
)
def test_the_walker_finds_what_openapi_typescript_prints_as_unknown(node):
    assert contract.loose(node, COMPONENTS) is not None


@pytest.mark.parametrize(
    "node",
    [
        {"type": "string"},
        {"$ref": "#/components/schemas/Tight"},
        {"type": "array", "items": {"anyOf": [{"type": "integer"}, {"type": "null"}]}},
        {"type": "object", "additionalProperties": {"type": "integer"}},
        {"enum": ["a", "b"]},
        {"const": 1},
        {"type": "object", "properties": {"a": {"type": "string"}}, "additionalProperties": False},
        {"type": "object", "patternProperties": {"^x-": {"type": "string"}}},
    ],
)
def test_the_walker_passes_a_fully_typed_schema(node):
    assert contract.loose(node, COMPONENTS) is None


# Every reply carries these keys (T-032-c), so the web's types can be aliases of the generated ones.
ALWAYS_SENT = {
    "OutletRef": ("language",),
    "SourceRef": ("funding",),
    "ClipShow": ("art_url", "site_url"),
    "FollowUpRef": ("source_count",),
    "CyberControl": ("framework", "control", "relevance"),
}
# Stored keys stay optional (a key the writer left out stays out), but none is ever a stored null.
NEVER_NULL = {
    "EventProjection": ("source_count", "independent_count"),
    "CyberFacts": ("cve_ids", "cvss", "affected", "exploitation", "weakness", "remediation", "control_mapping"),
    "FinanceFacts": ("tickers", "sector", "catalyst", "price_impact"),
}


def test_the_keys_every_reply_carries_are_required_and_never_null_where_never_stored_null():
    schemas = json.loads(contract.PATH.read_text(encoding="utf-8"))["components"]["schemas"]
    for name, fields in ALWAYS_SENT.items():
        assert set(fields) <= set(schemas[name].get("required", [])), name
    for name, fields in NEVER_NULL.items():
        for field in fields:
            prop = schemas[name]["properties"].get(field)
            assert prop, f"{name}.{field} is gone"
            branches = prop.get("anyOf", [prop])
            assert all("type" in b or "$ref" in b for b in branches), f"{name}.{field} is untyped"
            assert "null" not in [b.get("type") for b in branches], f"{name}.{field} is nullable"
            assert field not in schemas[name].get("required", []), f"{name}.{field} can be absent"
    assert schemas["CorrectionOut"]["properties"]["reason"]["enum"] == ["source_correction", "prism_error"]


def test_a_stored_control_missing_a_key_serves_it_empty_instead_of_failing_the_record():
    facts = CyberFacts.model_validate({"control_mapping": [{"framework": "NIST CSF", "control": "PR.IP-12"}]})
    assert facts.model_dump(mode="json") == {
        "control_mapping": [{"framework": "NIST CSF", "control": "PR.IP-12", "relevance": ""}]
    }
