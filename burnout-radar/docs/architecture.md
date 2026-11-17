# Burnout Radar: Project Architecture

Status: design (planning). This document **extends** the baseline in [docs/04-burnout/architecture.md](../../docs/04-burnout/architecture.md) (invariants I1 to I7, two-plane diagram, connectors, feature builder, privacy engine and threat model). Read that first. This one adds: release scope, services, the DAG evaluator and report checker integration, contracts and deployment.

Tags: [V] verified, [V-2nd] secondary, [M] memory, [A] assumption, [U] unknown.

## 1. Features covered

| ID | Feature | Release |
|---|---|---|
| B1 to B12 | Connectors, pulse, digest, data controls, team load index, pulse aggregates, HSE map, lever recommender, governance dashboard, evaluation module, working-carer module | R0 thin slice, R1 full (see [product spec](../../docs/04-burnout/product-spec.md)) |
| B13 | DAG-first impact evaluator | R0 lite (only if time), R1 full |
| B14 | Evaluation report checker (idea L14), applied to every B11 report | R1 |

## 2. Service map

```mermaid
flowchart TB
  EMP[Employee<br/>web app] --> API[Radar API: Next.js route handlers]
  API --> VAULT[(Employee vault: Postgres + RLS + encryption)]
  CONN[Connector workers<br/>calendar metadata only] --> VAULT
  VAULT --> FB[Feature builder + digest engine]
  FB --> VAULT
  VAULT --> GATE[shared-core gate<br/>consent, k, suppression, DP, budget]
  GATE --> AGG[(Aggregate store)]
  AGG --> STATS[shared-core stats]
  AGG --> DAG[shared-core dag-engine]
  STATS --> EVAL[Evaluation service B11]
  DAG --> EVAL
  EVAL --> RC[report-checker B14]
  RC --> HR[HR and governance dashboards]
  GATE --> HR
  HR --> USER[HR / OH / staff reps]
```

**Hard separation:** the organisation plane (`AGG`, `STATS`, `DAG`, `EVAL`, `HR`) has no credentials to `VAULT`. It receives only what the gate releases.

## 3. Services

| Service | Responsibility | Tech |
|---|---|---|
| `web` | Employee app, HR dashboard, governance dashboard | Next.js, TypeScript, Tailwind |
| `api` | Auth, consent, pulse, digest, data controls | Next.js route handlers |
| `connectors` | Calendar metadata ingestion with field masks and tests that assert allowed fields only | Worker; Google and Microsoft client libraries |
| `features` | Weekly feature builder and personal baseline | Python or TypeScript worker (decide in ADR B3) |
| `gate` | Privacy engine (shared) | Python FastAPI |
| `stats` | Multilevel, ITS, DiD, ICC (shared) | Python |
| `dag` | Graph model, adjustment sets, warnings, locking (shared) | Python service; browser preview |
| `evaluation` | Orchestrates B11: estimand, DAG, design choice, estimate, report | Python |
| `report-checker` | Checklist copilot (shared) | Python with LLM through the AI gateway |

## 4. New component designs

### 4.1 Evaluation service with DAG-first flow (B11 plus B13)

```mermaid
sequenceDiagram
  participant U as HR user
  participant W as web
  participant E as evaluation
  participant D as dag
  participant G as gate
  participant R as report-checker
  U->>W: State question (PICOT form)
  W->>E: Create evaluation
  U->>W: Draw DAG (temporal order, latent nodes)
  W->>D: Validate and classify paths
  D-->>W: Confounders, colliders, mediators, adjustment set, warnings
  U->>W: Lock DAG (versioned, timestamped)
  E->>G: Request allow-listed aggregates (groups at least k)
  G-->>E: Noisy statistics or suppression
  E->>E: Fit design (ITS or DiD), sensitivity analysis
  E->>R: Draft report
  R-->>E: Checklist table (found, unclear, missing)
  E-->>W: Report with evidence label and caveats
```

Rules enforced by the service:
- No effect label without a locked DAG and a comparison group; otherwise "association only".
- Covariate coefficients are never shown as effects (Table 2 fallacy).
- Edits to a locked DAG create a new version with a reason, visible to staff representatives.
- Evaluation inputs come only from the gate, so privacy limits apply to every analysis.

### 4.2 Report checker (B14)

- Checklists as structured data (STROBE, TRIPOD, economic reporting); an LLM maps report passages to items and returns cited spans; anything unsupported is listed as missing.
- Runs automatically on each B11 report; the HR user sees the table before sharing the report.
- The LLM does not write or rewrite findings.

### 4.3 Governance dashboard (B10)

Generated from code and configuration, not hand-written: collected fields, never-collected fields, group-size policy, privacy budget used, last 10 organisational queries, DPIA link. A test fails the build if the page and the connectors disagree.

### 4.4 Working-carer module (B12)

Opt-in self-declaration; aggregates only through the gate; shares the group-size rules with everything else. Shared concepts with Carewell for the unified pitch.

## 5. Contracts (main endpoints)

| Endpoint | Purpose | Notes |
|---|---|---|
| `POST /api/pulse` | Submit weekly three-item pulse | Employee only |
| `GET /api/digest` | Personal weekly digest | Employee only |
| `POST /api/consents` | Grant or revoke purposes | Versioned |
| `POST /gate/query` | Allow-listed aggregate | Fails closed |
| `POST /evaluations` | Create an evaluation with PICOT | HR role |
| `POST /evaluations/{id}/dag` | Save or lock a DAG version | Immutable once locked |
| `GET /evaluations/{id}/report` | Report with checklist table | After checks run |
| `GET /governance` | Governance dashboard data | Staff representative role |

## 6. Roles

| Role | Can | Cannot |
|---|---|---|
| Employee | See and delete own data; control connectors | See other people |
| Line manager | View team aggregates above k | See individuals or small teams |
| HR / OH | Run allow-listed aggregates and evaluations | Query raw data; see individuals |
| Staff representative | View governance dashboard and query log | See individuals |
| Platform admin | Operate the system | Read the vault without a logged break-glass process (production) |

## 7. Environments and deployment

Same pattern as [Carewell](../../carewell/docs/architecture.md): local, preview, staging, prod. Synthetic calendars only before R2. Production: UK region, private networking, per-tenant keys, separate processors per tenant.

## 8. Quality attributes

| Attribute | Target | Check |
|---|---|---|
| Privacy | No output for n below k; budget enforced; no row-level org endpoint | Property tests; attack simulations |
| Connector minimality | Requests include only allowed fields | Unit tests on request masks |
| Fairness | Working hours declared by the user; no default 9 to 17 | Config test; fairness analysis |
| Evidence quality | No effect label without a locked DAG and comparison group | Service tests |
| Accessibility | WCAG 2.2 AA | Automated plus manual |
| Auditability | Every org query logged and visible to staff reps | Integration test |

## 9. Decisions (proposed ADRs)

| ADR | Decision | Status |
|---|---|---|
| B1 | Org plane has no credentials to the vault | Proposed (inherited) |
| B2 | Calendar scopes are metadata only; request masks tested | Proposed (inherited) |
| B3 | Feature builder language (Python or TypeScript) | Open |
| B4 | DAG engine authoritative in Python; browser preview only | Proposed |
| B5 | No effect label without locked DAG and comparison group | Proposed |
| B6 | Governance dashboard generated from code | Proposed |
| B7 | Report checker cites spans and never rewrites findings | Proposed |

## 10. Open questions

1. Microsoft calendar minimal scope names [M, verify].
2. Whether staff representatives get their own login type and what they may see [U].
3. DP library choice and a privacy specialist's review [U].
4. Legal position on employee monitoring and the DPIA; consent is hard to rely on in employment [V-2nd, ICO guidance].
