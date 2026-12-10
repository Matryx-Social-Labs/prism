"""The committed OpenAPI document and its CI check (api/contract.py).

Each case breaks a copy of the live schema the way a real change would and asserts the
check names it: drift from the committed file, a new untyped reply, a stale allowlist entry.
"""

import copy

import pytest

from api import contract
from api.main import app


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


def test_an_untyped_error_reply_fails_even_on_an_allowlisted_operation(schema):
    untyped = sorted(contract.UNTYPED)[0]
    _operation(schema, untyped)["responses"]["4XX"]["content"]["application/json"]["schema"] = {"type": "object"}
    found = contract.problems(schema, contract.render(schema))
    assert any(untyped in p and "4XX" in p for p in found), found


def test_an_allowlisted_operation_that_is_gone_fails(schema):
    gone = "meta_get_regions"
    assert gone in contract.UNTYPED
    del schema["paths"]["/api/v1/regions"]["get"]
    found = contract.problems(schema, contract.render(schema))
    assert any(gone in p and "UNTYPED" in p for p in found), found


def test_an_allowlisted_operation_that_is_now_typed_fails(schema):
    typed = "meta_get_regions"
    _json_2xx(_operation(schema, typed))["schema"] = {"type": "string"}
    found = contract.problems(schema, contract.render(schema))
    assert any(typed in p and "UNTYPED" in p for p in found), found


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


def test_the_allowlist_is_sorted_and_names_only_published_operations():
    assert list(contract.UNTYPED) == sorted(contract.UNTYPED)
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
