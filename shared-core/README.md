# shared-core

Status: **planning only. No code.** Code starts only after the hackathon rule question is settled (see [open questions](../docs/08-reference/open-questions-and-todo.md), U2) and after the team decides which project goes first.

The shared core is the part of the platform both products reuse. Building it once is the point of the unified strategy ([strategy decision](../docs/02-ideas/strategy-decision.md)).

| Module | Purpose | Used by |
|---|---|---|
| `gate` | Privacy engine: minimum group size, suppression, differential privacy noise, budget ledger, query allow-list | Carewell, Burnout Radar |
| `stats` | Multilevel models, MRP, ITS, DiD, simulation-based checks | Both |
| `dag-engine` | Causal diagrams, adjustment sets, collider and mediator checks (B13) | Burnout Radar first, Carewell evidence module |
| `report-checker` | STROBE, TRIPOD and economic-reporting checklist copilot (L14) | Both |
| `synthetic-data` | Generators for synthetic carers, calendars and pulses with seeded ground truth | Both |
| `eval-harness` | Extraction, safety, privacy and statistical evaluation suites | Both |
| `design-tokens` | Shared design tokens; each product applies its own theme | Both |

Full specification: [docs/shared-core-spec.md](docs/shared-core-spec.md).
Sibling projects: [carewell](../carewell/README.md), [burnout-radar](../burnout-radar/README.md).
