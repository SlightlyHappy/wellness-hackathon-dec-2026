# Burnout Radar: Product Specification

Working title. Version 0.1 (planning).

## 1. Problem

Employers learn about burnout when people resign or go off sick. Standard annual surveys are slow, low-resolution and often distrusted. Meanwhile employers have a **legal duty to assess and act on work-related stress risk** [V-2nd, HSE guidance as summarised by news coverage; confirm against HSE primary source].

| Fact | Value | Tag |
|---|---|---|
| Workers with work-related stress, depression or anxiety in GB, 2024/25 | 964,000 (409,000 new cases), up from 776,000 in 2023/24 | [V-2nd] (HSE statistics via secondary coverage) |
| Working days lost to these conditions | 22.1M of 40.1M total lost to work-related ill health and injury; average 22.9 days per case | [V-2nd] |
| Cost of poor mental health to UK employers | about £51bn a year (Deloitte, 2024); presenteeism about £24bn | [V-2nd] |
| Return on mental-health investment | £4.70 per £1 (Deloitte, 2024) | [V-2nd] |
| Burnout cited as a major factor in absence | 63% of respondents in 2024, up from 51% in 2021 | [V-2nd] |
| WHO ICD-11 | Burn-out (QD85) is an "occupational phenomenon", not a medical condition | [V] |

(HSE publishes 'Summary statistics for Great Britain'. Re-check numbers there before citing.)

## 2. Product thesis

1. **Individuals should own their own signals.** The employee gets a private, useful coach. It works for them even if HR never sees anything.
2. **Employers should get aggregated, actionable organisational insight, never individual surveillance.** The question HR needs answered is "which work design factors are driving strain, where, and what would change it?" Not "who is struggling?"
3. **Burnout is a work-design problem first.** Evidence points to job demands and resources (see [bibliography](../05-research/bibliography.md): Job Demands-Resources model, HSE Management Standards). The product targets organisational levers, not personal resilience slogans.

## 3. Users

| User | Job to be done | Access |
|---|---|---|
| **Employee** | Notice my own load patterns; get small, evidence-based suggestions; keep control of my data | Own data only |
| **Line manager** | Understand team-level demand patterns and remove blockers | Team-aggregate only, above minimum group size |
| **HR / OH / H&S lead** | Meet stress-risk duties; target interventions; demonstrate ROI | Org-aggregate with segmentation limited by group size |
| **Works council / staff representatives / union** | Assure that monitoring is proportionate | Governance dashboard: what is collected, group-size policy, audit log |
| **Executive** | Understand cost and trend | Org-level KPIs |

## 4. Capabilities

### 4.1 Employee layer (private)

| ID | Feature | Detail | Priority |
|---|---|---|---|
| B1 | Opt-in connectors | Calendar **metadata only** (start, end, attendee count, recurring flag); no titles, no bodies, no attendee identities | P0 |
| B2 | Weekly 3-item pulse | Short self-report on exhaustion, control and support (EMA style), 30 seconds | P0 |
| B3 | Personal baseline and digest | "Meeting load up 38% vs your usual; after-hours work on 3 evenings" with one concrete suggestion | P0 |
| B4 | Micro-experiments | Randomised self-experiments (e.g., two no-meeting mornings) with Bayesian result and uncertainty | P2 |
| B5 | Data controls | View, export, delete, pause; plain-English explanation | P0 |

### 4.2 Organisation layer (aggregate only)

| ID | Feature | Detail | Priority |
|---|---|---|---|
| B6 | Team load index | Aggregated meeting density, after-hours work, focus-time fragmentation, mapped to demand constructs | P0 |
| B7 | Pulse aggregates | Mean and distribution of exhaustion/control/support by group, with CIs | P0 |
| B8 | HSE Management Standards map | Group results organised by the six standards: demands, control, support, relationships, role, change [M] | P1 |
| B9 | Lever recommender | Ranked organisational actions with expected effect and confidence from evidence-based priors | P1 |
| B10 | Governance dashboard | Group-size policy, collection scope, audit log of org queries, DPIA link | P0 |
| B11 | Evaluation module | ITS / DiD for interventions (e.g., "no-meeting Wednesday") with pre-registered outcomes | P2 |
| B12 | Working-carer module (unified option) | Aggregate estimate of carers in workforce (self-declared, opt-in), Carer's Leave uptake, flexible-working take-up | P1 |
| B14 | Evaluation report checker (L14) | Every evaluation report is checked against a reporting checklist (STROBE, TRIPOD or an economic-reporting list); missing items are listed with cited spans; the model never rewrites findings. Shared-core module | R1 |
| B13 | DAG-first impact evaluator | Before any intervention effect is shown, the user states the question (PICOT), draws and locks a causal diagram, and the tool suggests the adjustment set and warns about mediators, colliders, unmeasured confounding and the Table 2 fallacy. See [design](dag-first-impact-evaluator.md) | P1 lite (pre-built DAG, warnings), P2 (editor, locked log) |

### 4.3 Explicitly not built

- Individual risk scores visible to anyone other than the individual.
- Email/chat content analysis; keystroke or screen monitoring.
- Voice or facial emotion inference.
- Predicting resignation per person.
- Linking to performance management or disciplinary systems. (Contractual and technical prohibition.)

## 5. Core metrics (constructs and indicators)

Full detail in [measurement framework](measurement-framework.md). Summary:

| Construct | Behavioural indicator (from metadata) | Self-report indicator | Instrument family |
|---|---|---|---|
| Demands (workload) | Meeting hours per week, back-to-back count, after-hours events | 1 item on workload | JD-R demands [V-2nd]; HSE "Demands" standard [M] |
| Control | Share of week in blocks >= 2 h without meetings | 1 item on autonomy | Karasek job-strain [M] |
| Recovery | Evening/weekend events; late-night activity | 1 item on switching off | Recovery experience [M] |
| Exhaustion (outcome) | n/a | 3 to 6 items (personal burnout subscale of CBI) | Copenhagen Burnout Inventory [V-2nd] |

The outcome measure used in analytics is a **self-report**, never a behaviour-derived guess about individuals. Behavioural indicators are *predictors of exposure*, evaluated at group level.

## 6. User flows

**Employee onboarding (consent-first)**
1. Invite from employer includes plain-English summary and a link to the governance dashboard.
2. Employee creates a private account (not tied to HR identity beyond a group code).
3. Chooses connectors one by one, sees a "what we read / what we never read" panel.
4. First digest within a week. Can pause or delete any time.

**HR consumption**
1. Dashboard shows groups meeting the minimum size; small groups appear as "insufficient data".
2. Choose a lever; get evidence summary, estimated effect with interval, and an evaluation plan.
3. Launch intervention; the module sets a baseline window and tracks outcomes with ITS/DiD.

## 7. Differentiation

| Typical wellbeing vendor | Burnout Radar |
|---|---|
| Surveys and generic content | Behavioural exposure + validated outcome + causal evaluation |
| Individual-level dashboards for managers | Aggregate-only by design and contract |
| "Resilience" training | Organisational levers mapped to HSE standards |
| Black-box scores | Transparent constructs and uncertainty |
| ROI claims from vendor surveys | Pre-specified evaluation designs |

Competitor landscape is not yet researched [U]. Do not make comparative claims until it is.

## 8. Success metrics

| Level | Metric | Notes |
|---|---|---|
| Adoption | Opt-in rate; weekly pulse response rate | Low opt-in is a trust failure signal |
| Trust | Share who say "I trust my data is private" | Survey item |
| Quality | Reliability (alpha/omega) of pulse scale; ICC for group aggregation | See [validation plan](../05-research/evaluation-and-validation-plan.md) |
| Outcome | Change in group-level exhaustion after interventions | ITS/DiD |
| Business | Absence days, voluntary attrition in treated vs. comparison groups | Over 6 to 12 months |
| Evidence quality | Share of intervention evaluations with a locked DAG, a comparison group and a sensitivity analysis | Supports B13 |

## 9. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Perceived surveillance | High | Design invariants; staff consultation; governance dashboard; contractual ban on individual access |
| Legal exposure (UK GDPR, monitoring) | High | DPIA; avoid consent as sole basis in employment context; see [privacy](../06-governance/privacy-and-data-protection.md) |
| Re-identification in small teams | High | Minimum group size; differential privacy; complementary suppression |
| Construct validity | Medium | Validated outcome measures; pilot validation |
| Gaming of metrics | Medium | Focus on exposure (work design) not individual performance |
| Equality impacts (part-time, carers, disabled staff) | Medium | Fairness analysis; avoid penalising reduced availability |
