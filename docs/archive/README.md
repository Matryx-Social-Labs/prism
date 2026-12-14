# Archive

Documents that describe a system, a plan or a product that no longer exists. They were moved here
on 2026-12-04 (v0.0.138.1). Nothing in them was rewritten; only the targets of relative links were
re-pointed so they still open. They are kept because the reasoning and the measurements still matter.
**Nothing here describes what runs today.** For that, start at [`../README.md`](../README.md).

| Document | What it was | Read instead |
|---|---|---|
| [BLUEPRINT](./BLUEPRINT.md) | the first blueprint: a cyber and compliance beachhead, Kafka or NATS, "codename Prism" | [ARCHITECTURE](../ARCHITECTURE.md), [`PRODUCT.md`](../../PRODUCT.md) |
| [ROADMAP](./ROADMAP.md) | the July 2026 phasing (cyber beachhead, GDELT) | the programme plan (`~/prism-program/PLAN.md` §7) |
| [PRODUCT](./PRODUCT.md), [PRODUCT-BRIEF](./PRODUCT-BRIEF.md), [PERSONAS](./PERSONAS.md), [MARKET-RESEARCH](./MARKET-RESEARCH.md) | the July 2026 product documents, written before the India-only reset | [`PRODUCT.md`](../../PRODUCT.md) at the repo root |
| [FEATURES](./FEATURES.md) | the feature inventory of 2026-09-17 (story spine and branches, magic-link sign-in only, no checkout) | [`PRODUCT.md`](../../PRODUCT.md), [`CHANGELOG.md`](../../CHANGELOG.md) |
| [STORYLINE-DESIGN](./STORYLINE-DESIGN.md) | the 2026-07-24 proposal for the Leiden story layer: global partition, branches, veto | [STORIES](../STORIES.md) |
| [STORY-GRAPH](./STORY-GRAPH.md) | the 2026-07-30 on-read story graph | [STORIES](../STORIES.md) |
| [desktop-design-brief](./desktop-design-brief.md) | the 2026-07-25 desktop brief for the first design system | [DESIGN-v2](./DESIGN-v2.md) for the live site; [`DESIGN.md`](../../DESIGN.md) (v3) and [`design/v3/`](../design/v3/) for new work |
| [DESIGN-v2](./DESIGN-v2.md) | Design System v2 (2026-09-24, tokens 5.0.0), the root `DESIGN.md` until T-082 (moved 2026-12-10). **It still describes the live site until T-084**: live-site fixes follow it, with `design/tokens.json` | [`DESIGN.md`](../../DESIGN.md), Design System v3 (direction D, D-24), for new design work |
| [PLAN-LAUNCH](./PLAN-LAUNCH.md) | the launch plan of 2026-09-20; its status blocks are stale | [`marketing/MARKETING-PLAN.md`](../marketing/MARKETING-PLAN.md); prices in `common/billing.py` |
| [REBUILD-ISSUES](./REBUILD-ISSUES.md) | the defect log of the v2 rebuild; many rows fixed or superseded | the programme's task board |
| [AUDIT-2026-09](./AUDIT-2026-09.md) | the September hardening audit and what shipped (moved here in T-004) | the programme's task board |
| [todos](./todos.md) | the root `todos.md`: the 2026-09-15 redesign notes, July deferrals, finished items | the programme's task board |

## Plans (`plans/`, from `.claude/plans/`)

Each of these shipped or was superseded. An open tail, where one exists, is carried by the programme.

| Plan | Outcome |
|---|---|
| [quote-language](./plans/quote-language.plan.md) | shipped |
| [crosslingual-merge](./plans/crosslingual-merge.plan.md) | shipped as the verified matching tier ([CANONICALIZATION](../CANONICALIZATION.md)) |
| [jev-decisions](./plans/jev-decisions.plan.md) | shipped |
| [labeller-workspace](./plans/labeller-workspace.plan.md) | shipped (`/label`) |
| [product-hardening](./plans/product-hardening.plan.md) | shipped; the audit it answers is [AUDIT-2026-09](./AUDIT-2026-09.md) |
| [trust-india-indic](./plans/trust-india-indic.plan.md) | shipped in part; the rest is in the programme |
| [stories-breaking-segments](./plans/stories-breaking-segments.plan.md) | its first two phases shipped as persistent stories ([STORIES](../STORIES.md)); the later phases were superseded by the programme plan |

Two plans stay in `.claude/plans/` because they are still open: `data-accuracy-and-sources` and
`taxonomy-tree`.

The previous `docs/ARCHITECTURE.md` (2026-09-25) was rewritten in place, not archived:
`git log --follow docs/ARCHITECTURE.md` has it.
