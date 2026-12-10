"""The committed OpenAPI document (api/openapi.json) and its check (docs/API-CONVENTIONS.md).

    uv run python -m api.contract --write   # regenerate api/openapi.json from the app
    uv run python -m api.contract --check   # CI: exit 1 on drift, an untyped reply, an unnamed hidden route or a stale entry

"Typed" means openapi-typescript prints no `unknown` for the reply: no `{}`, no bare object, no
array without items and no `additionalProperties: true` anywhere in it, $refs followed. Only JSON
replies are read; a reply that declares no JSON body (a redirect, a 204, an HTML page, an image, a
stream) has nothing to type. A route that returns something else while documented as JSON (FastAPI's
default) is checked as JSON, so it must declare its `response_class` or sit in UNTYPED.
"""

from __future__ import annotations

import argparse
import difflib
import json
import sys
from pathlib import Path

PATH = Path(__file__).with_name("openapi.json")
REGENERATE = "uv run python -m api.contract --write"

# Published operations whose 2xx JSON reply may stay untyped. Empty since T-031, and it stays so:
# --check fails on a name here that is gone or typed, and on any other untyped reply.
UNTYPED: tuple[str, ...] = ()

# Routes on a public, reader or metered router kept out of the schema, by method and path (a second
# path stacked on a named function is caught). Hiding is no way round typing: --check fails on any
# other hidden route there, and on an entry here that is gone.
HIDDEN = (
    "GET /api/v1/admin/grievances",  # founders' grievance queue, admin-only on the public grievances router
    "GET /healthz",  # the deploy's liveness probe
    "PATCH /api/v1/admin/grievances/{ref}",  # a founder's decision on a grievance, admin-only as above
    "POST /api/v1/billing/razorpay/webhook",  # Razorpay's callback, checked by its signature; no client of ours calls it
)
PUBLISHED_TAGS = ("public", "reader", "metered")

# A schema with none of these says nothing about its value: openapi-typescript prints `unknown`.
TYPING_KEYS = {"type", "$ref", "anyOf", "oneOf", "allOf", "enum", "const", "properties", "items", "prefixItems"}
NESTED_ONE = ("items", "additionalProperties", "not")
NESTED_MANY = ("anyOf", "oneOf", "allOf", "prefixItems")
METHODS = {"get", "put", "post", "delete", "options", "head", "patch", "trace"}


def render(schema: dict) -> str:
    """The document as committed: sorted keys, two-space indent, one trailing newline."""
    return json.dumps(schema, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def loose(node: dict | bool, components: dict, where: str = "", seen: frozenset[str] = frozenset()) -> str | None:
    """Where the first `unknown` sits in this schema, or None when it is typed all the way down."""
    if isinstance(node, bool):  # `true` admits anything (`unknown`); `false` admits nothing
        return (where or "/") if node else None
    if ref := node.get("$ref"):
        name = ref.rsplit("/", 1)[-1]
        return None if name in seen else loose(components[name], components, f"{where}/{name}", seen | {name})
    if not TYPING_KEYS & node.keys():
        return where or "/"
    if node.get("additionalProperties") is True:
        return f"{where}/additionalProperties"
    if node.get("type") == "object" and not ({"properties", "additionalProperties", "patternProperties"} & node.keys()):
        return where or "/"
    if node.get("type") == "array" and not ({"items", "prefixItems"} & node.keys()):
        return where or "/"
    children = [(f"{where}/{name}", child) for key in ("properties", "patternProperties") for name, child in node.get(key, {}).items()]
    children += [(f"{where}/{key}", node[key]) for key in NESTED_ONE if isinstance(node.get(key), (dict, bool))]
    children += [(f"{where}/{key}/{i}", child) for key in NESTED_MANY for i, child in enumerate(node.get(key, []))]
    return next((spot for path, child in children if (spot := loose(child, components, path, seen))), None)


def _replies(schema: dict):
    """(operation id, status, first untyped spot or None) for every JSON reply of every published operation."""
    components = schema.get("components", {}).get("schemas", {})
    for path_item in schema["paths"].values():
        for method, op in path_item.items():
            if method not in METHODS:  # a path item's shared `parameters`, `summary`, …
                continue
            for status, reply in op.get("responses", {}).items():
                for media, body in reply.get("content", {}).items():
                    if "json" in media:
                        yield op["operationId"], status, loose(body.get("schema", {}), components)


def problems(schema: dict, committed: str | None) -> list[str]:
    """Everything --check refuses, one line each; empty when the schema is committed and typed."""
    found = []
    if committed != render(schema):
        diff = difflib.unified_diff((committed or "").splitlines(), render(schema).splitlines(), "committed", "app", lineterm="")
        found.append(f"api/{PATH.name} is not the app's schema. Regenerate: {REGENERATE}\n" + "\n".join(list(diff)[:40]))
    ids, untyped = set(), set()
    for op_id, status, spot in _replies(schema):
        ids.add(op_id)
        if spot and status.startswith("2"):
            untyped.add(op_id)
            if op_id not in UNTYPED:
                found.append(f"{op_id}: its {status} reply is `unknown` at {spot}; give it a response model")
        elif spot:
            found.append(f"{op_id}: its {status} error reply is `unknown` at {spot}; errors are ErrorResponse")
    for op_id in UNTYPED:
        if op_id not in untyped:
            state = "is typed now" if op_id in ids else "no longer exists"
            found.append(f"{op_id} {state}; delete it from UNTYPED in api/contract.py")
    return found


def hidden_problems(routers: dict) -> list[str]:
    """A published router's route hidden from the schema without its method and path in HIDDEN, and a HIDDEN entry that is gone."""
    from fastapi.routing import APIRoute

    hidden = {
        f"{method} {r.path}"
        for tag in PUBLISHED_TAGS
        for router in routers[tag]
        for r in router.routes
        if not (isinstance(r, APIRoute) and r.include_in_schema)  # a plain Starlette route is never in the schema
        for method in sorted(getattr(r, "methods", None) or {"*"})  # a mount or a websocket has no methods
    }
    found = [f"{key}: hidden from the schema on a published router; type it or name it in HIDDEN" for key in sorted(hidden - set(HIDDEN))]
    found += [f"{key} is not a hidden published route; delete it from HIDDEN in api/contract.py" for key in HIDDEN if key not in hidden]
    return found


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m api.contract", description=__doc__.splitlines()[0])
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="regenerate api/openapi.json")
    mode.add_argument("--check", action="store_true", help="fail on drift or an untyped reply")
    args = parser.parse_args()

    # Here, not at the top: the tests import this module beside the app.
    from api.main import ROUTERS, app

    schema = app.openapi()
    if args.write:
        PATH.write_text(render(schema), encoding="utf-8")
        print(f"wrote {PATH}")
        return 0
    committed = PATH.read_text(encoding="utf-8") if PATH.exists() else None
    found = problems(schema, committed) + hidden_problems(ROUTERS)
    for line in found:
        print(line, file=sys.stderr)
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
