# Shared Core: Specification

Status: design (planning). Tags: [V] verified, [V-2nd] secondary, [M] memory, [A] assumption, [U] unknown.

## 1. Technology decisions (proposed; each becomes an ADR)

| # | Decision | Choice | Why | Alternative |
|---|---|---|---|---|
| S1 | Language for the analytics gate and statistics | **Python 3.12**, FastAPI, managed with `uv` | One implementation of the privacy engine that both products call over HTTP; the stats ecosystem is Python | Re-implement in TypeScript (duplication risk) |
| S2 | Product frontends | **TypeScript**, Next.js (App Router), Tailwind, shadcn components | Fast to build; shared component base | Vite + React |
| S3 | Database | **Postgres** with row-level security, pgvector for the knowledge base | One store for relational and retrieval | SQLite for local only |
| S4 | LLM access | One model behind an **AI gateway** using provider and model strings; **structured outputs** validated against JSON schemas; prompts versioned in the repo | Provider swap; cost and logging in one place | Direct provider SDK |
| S5 | Speech to text | Hosted Whisper-family API; measure our own accuracy by accent | Fast; Whisper trained on 680,000 hours [V-2nd] but no accent-specific error rates found [U] | Browser speech API; on-device later |
| S6 | Workspace layout | One git repo with `carewell/`, `burnout-radar/`, `shared-core/`; pnpm workspace for TypeScript; `uv` workspace for Python | Simple; shared tokens and schemas without publishing packages | Separate repos |
| S7 | Contracts between frontend and Python services | **OpenAPI** generated from FastAPI; TypeScript client generated from it | One source of truth; type safety | Hand-written clients |
| S8 | Hosting (prototype) | Vercel for frontends; a small container host for Python services | Easy previews | Single cloud VM |
| S9 | Hosting (pilot) | UK region cloud, private networking, per-tenant keys | NHS and council due diligence | n/a |

Check installed package documentation at build time. Do not rely on remembered API signatures.

## 2. `gate` (privacy engine)

Detailed parameters and threat model: [Burnout Radar architecture, section 5](../../docs/04-burnout/architecture.md). Summary of what the module exposes:

| Item | Spec |
|---|---|
| Input | A named query from an allow-list, a tenant id, a group code, a time window |
| Checks, in order | Purpose consent; group size at least k; budget remaining; complementary suppression; smoothing |
| Output | A statistic with noise, a confidence interval that includes the noise, a suppression flag, and the budget used |
| Failure | Always **fail closed**: return `suppressed` with a reason |
| Interface | `POST /gate/query` with a tenant token; no free SQL; no row-level endpoint exists |
| Tests | Differencing attack suite; noise error versus group size; budget exhaustion; property tests that no output exists for n below k |
| Open | Choose vetted DP library (for example OpenDP) or a documented Laplace mechanism; a privacy specialist reviews before any real data [U] |

## 3. `stats`

| Capability | Method | Notes |
|---|---|---|
| Area estimates | Multilevel model with partial pooling; MRP with Census strata later [V-2nd for the method family; strata inputs to verify] | Show shrinkage and credible intervals |
| Intervention evaluation | Interrupted time series; staggered difference-in-differences | Pre-trend diagnostics; seeded-effect recovery on synthetic data |
| Cost and outcome analysis | Cost-effectiveness analysis helpers used by the Carewell evidence module (L11) | Perspective is explicit: health and social care, or societal including informal care |
| Reporting | Every output carries an evidence label: describe, predict or causal | Labels come from the course framework of three data-science tasks |

## 4. `dag-engine` (Burnout Radar B13; reused by Carewell L11)

Design: [DAG-first impact evaluator](../../docs/04-burnout/dag-first-impact-evaluator.md).

| Layer | Spec |
|---|---|
| Graph model | Nodes (observed or latent), directed edges, temporal order, no cycles (reject on save) |
| Algorithms | Paths between exposure and outcome; classification of confounding, collider and mediator paths; minimal adjustment sets; d-separation checks |
| Implementation options | networkx-based Python implementation [M, verify]; or a JavaScript dagitty port in the browser [M, verify]. Authoritative result comes from the service; the browser only previews |
| Locking | DAG versions are immutable once locked; edits create a new version with a reason; the audit log records who and when |
| Guard rails | Refuse covariate-coefficient reports; warn on mediator or collider adjustment; require a comparison group for an effect label |
| Tests | Golden DAGs from the lectures (ice cream and shark attack, movie star, birthweight paradox) with known adjustment sets |

## 5. `report-checker` (idea L14)

| Item | Spec |
|---|---|
| Purpose | Check a draft evaluation or model report against a reporting checklist and show which items are missing or unclear |
| Checklists | STROBE (observational studies) and TRIPOD (prediction models), both named on the course slides [V, slides]; a health-economic reporting checklist such as CHEERS [M, verify] |
| Method | Checklists stored as structured JSON (item id, text, what evidence to look for). An LLM maps passages of the report to items and returns **cited spans**; unsupported items are listed as missing. The LLM never writes the report |
| Output | Table of items: found (with quote and location), unclear, missing |
| Boundaries | Checklist text is licensed or copyrighted in places: store item ids and our own paraphrase, link to the source [U: check licences] |
| Used for | Carewell evaluation reports and the evidence module; Burnout Radar B11 reports; later, external researchers |

## 6. `synthetic-data`

| Generator | Output | Ground truth seeded |
|---|---|---|
| Carers | About 2,000 synthetic carers across about 20 areas; marginal distributions from published Census summaries where verified, declared assumptions otherwise | Latent strain process; area effects; a rollout effect in 5 of 20 areas |
| Care logs and notes | 30 labelled voice-note transcripts for the evaluation set, written by the team, with tier labels | Event types, safety flags, tiers |
| Calendars | Metadata-only calendar events per employee-week | Meeting load with a seeded intervention effect |
| Pulses | Three-item weekly self-report | Exhaustion linked to exposure with known coefficients |

All charts built on these data carry a visible **synthetic** label.

## 7. `eval-harness`

| Suite | Metric |
|---|---|
| Extraction | Per-field precision, recall and F1; schema-valid rate |
| Safety flagger and tiers | Recall at fixed precision; tier agreement with hand-applied rules |
| Eligibility engine | 100% pass on boundary golden cases |
| Citation checker | Share of sentences supported by a knowledge-base passage |
| Privacy gate | No re-identification by subtraction; noise error versus group size |
| Statistics | Bias and interval coverage when recovering seeded effects |
| DAG engine | Golden-DAG adjustment sets match the lecture answers |

The harness runs in CI and prints a one-page summary used in the pitch ("measurably").

## 8. `design-tokens`

Shared primitives (spacing scale, radii, type scale, motion, tier semantics); each product defines its own colour and type theme. See [Carewell design language](../../carewell/docs/design-language.md) and [Burnout Radar design language](../../burnout-radar/docs/design-language.md). Tokens are stored as JSON and compiled to CSS custom properties.

## 9. Cross-cutting rules

1. **No code path from an organisation view to individual rows.** Enforced by network and credentials, not by convention.
2. **Rules first, LLM second** for anything with legal or financial consequence.
3. **Every inference stores** inputs, rule ids or retrieved passages, model version and prompt version.
4. **Synthetic data only** until a DPIA and clinical-safety review exist.
5. **Wellbeing, not diagnosis.** Red-line vocabulary is enforced in copy review and in the report checker.

## 10. Build order for the shared core

1. `design-tokens` and workspace scaffolding (a day of work)
2. `synthetic-data`
3. `gate`
4. `eval-harness` skeleton, extended as modules land
5. `stats`
6. `dag-engine`
7. `report-checker`
