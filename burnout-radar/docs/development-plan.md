# Burnout Radar: Development Plan

Status: plan (no code). Sizes are relative: S under 1 day, M 1 to 3 days, L 3 to 7 days, for one developer [A]. Dates are targets.

## 1. Constraints

1. Hackathon rule: start from scratch on 5 Dec. **No code tasks before then.** Only a thin employer view is in scope for the hackathon (Carewell leads).
2. Synthetic calendars and pulses only until a DPIA exists.
3. Privacy invariants I1 to I7 are acceptance criteria for every release, not features.
4. For Propel the employer product is the second product; see the [README](../README.md).

## 2. Releases and timeline

| Release | Window | Exit criteria |
|---|---|---|
| Prep (no code) | now to 4 Dec | Pulse wording, measurement framework reviewed, DAG examples drawn, synthetic calendar spec written |
| **R0** | 5 Dec | Thin employer aggregate view reusing the Carewell gate (P1 on the day; cut at G1 if behind) |
| **R1** | Jan to Mar 2027 | Standalone synthetic demo: employee digest, HR dashboard, governance dashboard, DAG-first evaluator with report checker |
| **R2** | Mid 2027 | One real calendar connector, DPIA, staff-representative consultation materials, a design-partner employer |
| **R3** | Later | Micro-experiments, more connectors, wearables |

## 3. Epics and tickets

### E1 Foundations
- E1-1 Reuse the monorepo, CI and design tokens from the shared core (S)
- E1-2 Vault schema, RLS and encryption (M) - cross-user reads fail in tests
- E1-3 Roles and permissions matrix (M) - tests for each role in the architecture table

### E2 Synthetic data and features
- E2-1 Synthetic calendar generator (metadata schema only) with a seeded intervention effect (M)
- E2-2 Feature builder: meeting hours, back-to-back blocks, focus blocks, after-hours, fragmentation (M) - unit tests against hand-computed weeks
- E2-3 Declared working hours support (S) - part-time and flexible patterns do not inflate after-hours

### E3 Pulse and digest (employee)
- E3-1 Three-item weekly pulse (S) - wording from the measurement framework
- E3-2 Personal baseline and weekly digest with one suggestion (M)
- E3-3 Data controls: view, export, pause, delete (M) - deletion removes vault rows and aggregates next cycle

### E4 Gate integration and org views
- E4-1 Allow-listed query names for team load and pulse aggregates (M)
- E4-2 HR dashboard with suppression tiles and intervals (M)
- E4-3 Line-manager view limited to groups at least k (S)
- E4-4 Working-carer module (B12) (M, shared with Carewell)

### E5 Governance and trust
- E5-1 Governance dashboard generated from code (M) - build fails if it disagrees with connectors
- E5-2 Query log visible to staff representatives (S)
- E5-3 Plain-English consent and privacy summary (S)
- E5-4 "What we read / never read" panel (S)

### E6 Statistics
- E6-1 ICC and agreement checks to flag meaningless group means (M)
- E6-2 Multilevel exposure-to-outcome model with partial pooling (M)
- E6-3 ITS and DiD with seeded-effect recovery (L)
- E6-4 Sensitivity analysis helpers (M)

### E7 DAG-first evaluator (B13)
- E7-1 Graph model, cycle rejection, path classification, adjustment sets (L, shared-core `dag-engine`) - golden DAGs from the lectures pass
- E7-2 PICOT estimand form (S)
- E7-3 DAG editor with observed and latent nodes, temporal layout (L; lite version is a pre-built DAG)
- E7-4 Warnings: mediator, collider, unmeasured confounder, Table 2 guard (M)
- E7-5 Locking, versioning, audit entries (M)

### E8 Report checker (B14)
- E8-1 Checklists as structured data (M) - licences checked
- E8-2 LLM mapping with cited spans and a missing-items list (M)
- E8-3 Embed in the evaluation report flow (S)

### E9 Connectors (R2)
- E9-1 One calendar connector with field masks (L)
- E9-2 Request-mask tests and data inventory generation (M)
- E9-3 Token handling and revoke-on-delete (M)

### E10 Accessibility and content (R1)
- E10-1 Design tokens and components per the [design language](design-language.md) (M)
- E10-2 WCAG 2.2 AA audit (M)
- E10-3 Copy review against red-line vocabulary (S)

### E11 Micro-experiments (R3)
- Randomised within-person blocks, Bayesian estimate, partial pooling across consenting users (L)

## 4. Test strategy

| Layer | What | Tooling |
|---|---|---|
| Unit | Feature builder, baselines | Vitest or pytest |
| Property | Gate never emits below k; DP noise bounds | Hypothesis |
| Attack simulation | Differencing, composition, small-team inference | Custom suite in the eval harness |
| Golden | DAG adjustment sets from lecture examples | pytest |
| Statistical recovery | Seeded effects recovered within stated intervals | Eval harness |
| Contract | OpenAPI client check | CI |
| End to end | Employee digest, HR query, evaluation flow | Playwright |
| Accessibility | Automated plus manual | axe or similar |
| Security | Dependency audit, secret scanning, role tests | CI |

## 5. Definition of done

Tests pass; privacy invariants I1 to I7 tests pass; accessibility checks pass; copy reviewed; documentation updated; evaluation metrics unchanged or better; governance dashboard matches the code.

## 6. Risks

| Risk | Mitigation |
|---|---|
| Perceived surveillance | Governance first; staff-representative visibility; contracts |
| Legal exposure | DPIA; do not rely on consent alone in employment |
| Re-identification in small teams | k floor, suppression, noise, budget |
| Statistics too complex to explain | Plain-English wording beside each chart and warning |
| Weak Propel fit | Position as second product; test occupational health and NHS-as-employer angle |
| Scope | Employer view stays thin at the hackathon |

## 7. Decisions needed

1. Which project goes first once code is allowed.
2. Feature builder language (ADR B3).
3. Whether Burnout Radar's R1 starts before Carewell's R1 is done.
