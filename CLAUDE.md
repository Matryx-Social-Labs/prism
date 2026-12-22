# Prism — agent instructions

## Design System
The look is being redesigned completely (D-42): colour and glass surfaces on every page, for desktop and phone.
Nothing drawn before it binds new design work.
- New design work follows the redesign under `docs/design/v4/` (being written, not on `dev` yet) and the programme's
  task for it, not `DESIGN.md` or `docs/design/v3/`.
- Fixes to the live site follow `docs/archive/DESIGN-v2.md` and `design/tokens.json` until the new system ships, and
  add nothing decorative. `DESIGN.md` describes v3, which never went live.
- In QA mode, flag any live-site code that doesn't match `docs/archive/DESIGN-v2.md`.

What still holds, in new work and in fixes (PRODUCT.md holds the product truth):
- No literal prism imagery: no beams, rays, fans, split lines or logo-like shapes.
- The wordmark is the address, **readPrism.news**; never "Prism" alone or "Prism.news" as the lockup. In running text the name is Prism.
- The product promise is "Follow the story, not the headlines." Never enumerate lens names in generic copy: the set grows.
- A story is its reports laid out in time.
- Counts are printed as counts; quotes are verbatim or absent; no invented numbers and no sample data.
- Meaning is never carried by hue alone. Text meets AA contrast, and all motion has a reduced-motion form.
- Icons come from the icon source (`web/src/components/icons.tsx` on the live site), never text glyphs.
- Routing: `/` is the landing for a first visitor and redirects returning readers (cookie `prism.returning`) to `/feed`, which is always the chart; `/about` is the landing's permanent address.

## Programme
Work is organised in `~/prism-program/`; read its `STATE.md` first. One task per workspace,
on its own branch; pull requests go to `dev`. A new workspace is prepared by
`bash scripts/workspace_setup.sh`: it gets its own databases (`prism_<workspace>` and
`prism_<workspace>_test`), its own Redis container, and no model keys.

## Web tests
The Next.js app has a test suite as of v0.0.70.0: `npm test` at the repo root runs it and every
`packages/*` suite (npm workspaces since T-006; `cd web && npm test` runs the web's alone) (vitest + jsdom +
Testing Library; `npm run test:watch` while iterating). Tests live beside the code as
`web/src/**/*.test.ts(x)`, config in `web/vitest.config.ts`, jsdom shims in
`web/vitest.setup.ts`. A package's tests sit beside its code in `packages/*/src`, run by vitest's
node default (no jsdom, no DOM). CI runs them all in the `web` job, so a failing test blocks the PR.
A rule the web and the app must print identically (counts, datelines, languages, sectors) lives in
`packages/core/src` and `web/src/lib/<name>.ts` is its one-line re-export (plus, where a core type is
generic, an alias binding it to the API's type): edit the rule in core. Core
may not import React, Next or `@/…`, nor use a browser or Node global (its lint and no-DOM typecheck
run in `make web` and CI); it takes a structural type of the fields it reads, never the API's type.
A new endpoint's types (and, from T-032 phase 2, its calls) come from `@prism/api-client`
(`Schema<"Name">`, generated from `api/openapi.json`), never a hand-written type in `web/src/lib/api.ts`.
After an API schema change run `uv run python -m api.contract --write`, then
`npm run gen -w @prism/api-client`, and commit both; CI fails when `schema.d.ts` is stale.
Backend tests: `uv run pytest -q`. The suite runs on `TEST_DATABASE_URL` when it is set (in
the environment or `.env`) and hard-exits (code 2, not a skip) unless the database name ends
in `_test`. The DB tests insert events and supersede partition runs, and this repo reaches prod
over the Railway proxy for admin queries, so a leftover exported URL was a live path to
corrupting production; a local host alone is not enough either, because that is how the shared
dev database filled with fixture rows. Guard is `tests/conftest.py`.

Two jsdom traps that make a test pass without testing anything — both cost real debugging
time here, so check for them when writing or reviewing web tests:
- `vi.spyOn(Storage.prototype, ...)` does **not** intercept `sessionStorage` in jsdom
  (it doesn't route through the prototype), so the spy never fires. Stub the global:
  `vi.stubGlobal("sessionStorage", { getItem, setItem, clear })`. `vi.restoreAllMocks()`
  does not undo a stub — `vi.unstubAllGlobals()` in `afterEach` does.
- `renderHook` swallows errors thrown inside effects, so `expect(...).not.toThrow()` on a
  hook is vacuous. Render a real component that uses the hook and assert the tree survived
  (`expect(screen.getByText(...)).toBeInTheDocument()`).

Every regression test should be mutation-verified: put the bug back, confirm the test fails.

## Branches: dev is where work lands, main is prod

`dev` is the default branch and the only one to commit to. `main` is production —
Railway and Vercel both deploy from it.

**Promote with `make promote`, never by merging a dev→main PR.** A PR merge writes
a merge commit onto `main` that `dev` does not have, so `main` ends up AHEAD of
`dev` by one commit per release while the two trees stay byte-identical. Sixteen of
those accumulated before anyone noticed. It is only bookkeeping, but it makes "is
prod behind?" unanswerable at a glance, which is the single question `main` exists
to answer.

`make promote` fast-forwards instead, so `main` is always a PREFIX of `dev`'s
history — behind or equal, never ahead. It refuses to run on uncommitted changes,
refuses if `main` is not an ancestor of `dev` (someone committed to `main`
directly), and refuses unless CI is green for that exact `dev` commit, so prod
ships what CI vouched for rather than what happens to be on disk.

**GitHub enforces the same thing (ruleset on `main`, 2026-09-20):** no deletion, no
force-push, linear history (a merge commit is refused), and the two CI checks
(`backend · …`, `web · …`) must be green **on the commit being pushed**. Because
those checks ran on `dev` for the same SHA, a fast-forward promote is accepted; an
untested commit, a squash, a rebase or a PR merge is refused with `GH013`. CI does
NOT re-run the tests on `main`: the `main` workflow only re-reads those checks
(`vouched`) and deploys the web. Railway deploys the API and worker from `main` on
its own, so this ruleset is what guarantees prod never receives an untested commit.
No PR ever targets `main`; feature branches PR into `dev`.

Delete every branch after merge except `main`, `dev` and `stage`. The repo has
`delete_branch_on_merge` enabled, so this is automatic for PR merges.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. When in doubt, invoke the skill.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- Strategy/scope → invoke /plan-ceo-review
- Architecture → invoke /plan-eng-review
- Design system/plan review → invoke /design-consultation or /plan-design-review
- Full review pipeline → invoke /autoplan
- Bugs/errors → invoke /investigate
- QA/testing site behavior → invoke /qa or /qa-only
- Code review/diff check → invoke /review
- Visual polish → invoke /design-review
- Ship/deploy/PR → invoke /ship or /land-and-deploy
- Save progress → invoke /context-save
- Resume context → invoke /context-restore
- Author a backlog-ready spec/issue → invoke /spec
