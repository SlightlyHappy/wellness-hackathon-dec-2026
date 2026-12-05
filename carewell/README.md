# Carewell

Status: **R0 MVP live on `main` (5 Dec).** Public PWA at https://carewell-pwa.vercel.app ([front-end docs](pwa/README.md)); backend live at https://carewell-api.bearsystems.co.uk ([API docs](api/README.md)). Working name.

An AI co-pilot for unpaid carers. A carer speaks or types a note and gets a structured care log, a transparent strain indicator, a clear next step (traffic light), and the UK support they are owed. Councils, NHS bodies and employers see only privacy-protected aggregates.

## Documents

| Document | What it covers |
|---|---|
| [Architecture](docs/architecture.md) | Components, release scope, contracts, data model additions, deployment |
| [Carer evidence reports](docs/carer-evidence-reports.md) | UK assessment and payment routes, personal report workflow and model hosting |
| [Development plan](docs/development-plan.md) | Releases, epics, tickets, testing, definition of done, timeline |
| [Design language](docs/design-language.md) | Principles, voice, colour, type, components, accessibility |
| [Product spec](../docs/03-carewell/product-spec.md) | Problem, users, features F1 to F13 |
| [Triage traffic light](../docs/03-carewell/triage-traffic-light.md) | F10 design |
| [Knowledge base](../docs/03-carewell/uk-support-knowledge-base.md) | UK support entries |
| [Shared core](../shared-core/README.md) | Privacy gate, statistics, DAG engine, report checker |

## Releases

| Release | When | Goal |
|---|---|---|
| **R0** | 5 Dec 2026 | Hackathon golden path, built fresh on the day |
| **R1** | Dec 2026 to Feb 2027 | Propel-ready demo on synthetic data, with evidence module and handover pack |
| **R2** | Spring 2027 | Pilot-ready: DPIA, clinical safety file, real data controls |
| **R3** | Later | Forecasting (L13), integrations |

## Rules

1. No application code before the team settles the hackathon "start from scratch" question.
2. Synthetic data only until a DPIA and clinical-safety review exist.
3. Wellbeing and signposting, not diagnosis or advice.
4. Organisations never see individuals.
