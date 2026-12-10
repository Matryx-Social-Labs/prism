# API conventions

The rules of `/api/v1`. A client generated from `api/openapi.json` (T-032) relies on every one of them.
Per-route detail is in [API.md](API.md); this file is what holds across routes.

## 1. Resource names

- Paths are `/api/v1/<resource>`, with sub-resources nested under their parent: `feed`,
  `events/{event_id}`, `events/{event_id}/brief`, `trending/{slug}/developments`, `entity/{slug}`,
  `regions/{code}`, `archive/{day}`. The one path outside the prefix is the probe `/healthz`; nothing new
  goes outside `/api/v1`.
- Adding a route means updating `EXPECTED` in `tests/test_api_routes.py` in the same change.

## 2. Errors

Every error body carries one envelope beside the old field (`api/errors.py`):

```json
{"error": {"code": "<string>", "message": "<string>", "details": {"<key>": "<scalar>"}}, "detail": "<deprecated>"}
```

- `code` is the lower-case HTTP status name: `not_found`, `payment_required`, `unprocessable_content`.
  The names Python 3.13 changed (413, 414, 416, 422) are pinned to RFC 9110's, so the code does not depend
  on the interpreter. Named codes per cause are added only when a client needs to branch on one.
- `message` is for a person: the string `detail`, or a dict `detail`'s `error`, or the status phrase.
- `details` is a flat map of scalars (string, number, boolean, null), never nested. A 422 maps each field
  location to its message (`"query.limit": "..."`; two at one location are joined with `; `). A dict `detail` has its scalar fields lifted into it:
  the lens meter's 402 on the brief carries `error`, `lens`, `used`, `limit`, `remaining`, `signin_helps`
  and `plus_helps`.
- An unknown path (404), a wrong method (405) and an unhandled error (500) use the same envelope. A 308
  (a merged record) keeps its `Location` header. A status that allows no body sends none. CORS headers
  are sent on errors.
- **`detail` is deprecated.** It is still sent beside `error`, in its old shape (a string, a small dict,
  or the 422 list). It stays at least 90 days and is removed only after the generated client reads
  `error`. The published schema documents `error` only (`ErrorResponse`, every operation's `4XX`; the
  digest unsubscribe pages answer theirs as HTML). New clients read `error`.

## 3. Pagination and cursors

- A list that can grow is paged by a keyset cursor over `(first_published_at, id)`, newest first. No
  `offset` on a new route.
- The cursor is opaque. The client passes back exactly the value it was given and never builds or parses
  one; its encoding may change. A malformed cursor is a 422.
- The precedent is `GET /api/v1/trending/{slug}/developments?before=`: each page returns `next_before`
  (null on the last page), and the rows are ordered by `(first_published_at, id)` descending
  (`correlation/threads.py`, `_TIMELINE_PAGE`).
- `GET /api/v1/entity/{slug}?before=` pages an actor's records over the list's own order,
  `(last_updated_at DESC, id)`, with the same opaque cursor and `next_before`. `offset` stays until the
  web moves to the cursor (T-032); given both, the cursor applies first, then the offset.
- The feed is a ranked window, not a paged list. It has no cursor.

## 4. Timestamps

ISO-8601 in UTC. A new field never carries a pre-rendered relative time ("3h ago"); the client formats
from the timestamp.

## 5. Operation ids

`operationId` is `{router module}_{function}` (`events_get_event`, `api/main.unique_id`). These are the
generated client's method names, so renaming a handler or moving it to another module is a breaking change.
Ids are unique; a bare function name is not (`verify` is in both auth and billing).

## 6. Tags

Every router carries exactly one tag, set in `api/main.ROUTERS`:

| Tag | Routers |
|---|---|
| `public` | meta, feed, search, digest, events (the record), corrections, grievances, entity, hubs, subject, trending, beacon, links |
| `reader` | auth, billing, watchlist, weekly_digest |
| `metered` | events' brief, questions and Ask |
| `internal` | label, labeller, admin, admin_labellers, admin_controls, admin_metrics, admin_marketing, admin_stories, grievances' founder routes |

`internal` routes are served but left out of the published schema; an admin route sits on an internal
router (the grievances queue and decision are `grievances.admin`), never hidden on a public one. No path
containing `/admin/` is published (`tests/test_api_routes.py`).

`/api/openapi.json` is served everywhere. `/api/docs` and `/redoc` answer only when the app is local
(its web URL's host is `localhost` or `127.0.0.1`) and are closed everywhere else.

## 7. Compatibility

`/api/v1` is additive-only. Adding a route, an optional parameter or a response field is allowed. Removing
or renaming a route, parameter or field, narrowing a type, or making an optional input required is not.
A deprecated field lives 90 days before removal.

## 8. The contract check

`api/openapi.json` is committed. `uv run python -m api.contract --check` runs in CI (the backend job) and
in `make check`, and fails when:

- the app's schema differs from the committed file;
- a published operation's 2xx JSON reply is something openapi-typescript prints as `unknown` (no schema,
  `{}`, an object with no properties, an array with no items, or `additionalProperties: true`, anywhere
  in it, `$ref`s followed) and its operation id is not in `UNTYPED` in `api/contract.py`;
- an error reply is `unknown` (allowlisted or not);
- an `UNTYPED` entry no longer exists or is typed now. The list only shrinks: delete the entry.

Only JSON replies are read. A reply that declares no JSON body (a redirect, a 204, an HTML page, a
stream) has nothing to type. A route documented as JSON, which is FastAPI's default, is checked as JSON,
so a route that sends something else declares it (`response_class=`, as Ask does for its event stream).

`UNTYPED` is empty since T-031 and stays as the mechanism: every published JSON reply has a response
model. Hiding a route is no way round that: `--check` also fails when a route on a public, reader or
metered router is left out of the schema (`include_in_schema=False`) without its method and path
(`"POST /api/v1/billing/razorpay/webhook"`) in `HIDDEN`, or when a `HIDDEN` entry is gone. Keyed by
path, not by function, so a second path stacked on a named function is caught. Two are named:
Razorpay's webhook (a payment provider's signed callback) and `GET /healthz` (the deploy's probe), which
no client of ours calls.
After changing a route or a model, regenerate and commit the snapshot:
`uv run python -m api.contract --write`.
