# Burnout Radar

Status: **planning only. No code.** Working name.

A privacy-first workforce burnout platform. Employees get a private coach built on their own calendar metadata and a short weekly pulse. Employers get aggregate, actionable insight into which work-design factors drive strain, plus a causal evaluation tool that checks whether an intervention worked.

## Documents

| Document | What it covers |
|---|---|
| [Architecture](docs/architecture.md) | Two-plane design, components, release scope, contracts, deployment |
| [Development plan](docs/development-plan.md) | Releases, epics, tickets, testing, timeline |
| [Design language](docs/design-language.md) | Principles, voice, colour, type, components, governance patterns |
| [Product spec](../docs/04-burnout/product-spec.md) | Problem, users, features B1 to B14 |
| [DAG-first evaluator](../docs/04-burnout/dag-first-impact-evaluator.md) | B13 design |
| [Measurement framework](../docs/04-burnout/measurement-framework.md) | Constructs and instruments |
| [Shared core](../shared-core/README.md) | Privacy gate, statistics, DAG engine, report checker |

## Releases

| Release | When | Goal |
|---|---|---|
| **R0** | 5 Dec 2026 | Thin employer aggregate view inside the Carewell-led hackathon build |
| **R1** | Jan to Mar 2027 | Standalone demo on synthetic calendars; DAG-first evaluator; governance dashboard |
| **R2** | Mid 2027 | Pilot-ready with one real connector, DPIA, works-council materials |
| **R3** | Later | Micro-experiments, more connectors |

## Positioning for Propel

Propel is about NHS adoption. The employer buyer is not the NHS, so Burnout Radar is presented as the second product on the same platform, with occupational health and NHS-as-employer as possible entry points [A, test in interviews].

## Rules

1. No application code before the team settles the hackathon "start from scratch" question.
2. No individual data to employers, ever. Enforced by architecture.
3. No content analysis, no emotion inference, no per-person prediction.
4. Outcome measures are self-reported; behaviour is exposure only.
