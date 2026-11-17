# Carewell: Project Architecture

Status: design (planning). This document **extends** the baseline in [docs/03-carewell/architecture.md](../../docs/03-carewell/architecture.md) (principles, logical diagram, components, data model, failure modes). Read that first. This one adds: release scope, the new features (F10 to F13), service boundaries, contracts, deployment and decisions.

Tags: [V] verified, [V-2nd] secondary, [M] memory, [A] assumption, [U] unknown.

## 1. Features covered

| ID | Feature | Release | Source |
|---|---|---|---|
| F1 to F9 | Capture, care log, strain indicator, support finder, pre-filled request, council view, employer view, privacy proof, evaluation panel | R0 | [product spec](../../docs/03-carewell/product-spec.md) |
| F10 | Carer triage traffic light | R0 core, R1 full | [triage design](../../docs/03-carewell/triage-traffic-light.md) |
| F11 | Care-setting handover pack (L12) | R1 | [brainstorm](../../docs/02-ideas/leeds-msc-brainstorm.md) |
| F12 | Carer-inclusive economic evidence module (L11), with the report checker (L14) | R1 | brainstorm |
| F13 | Carer-strain forecasting (L13) | R3 | brainstorm |

## 2. System context

```mermaid
flowchart LR
  C[Carer<br/>phone or web] --> APP[Carewell web app / PWA]
  APP --> API[Carewell API: Next.js route handlers]
  API --> PRIV[(Private store: Postgres + RLS)]
  API --> AI[AI gateway: ASR + LLM]
  API --> KB[(Knowledge base: pgvector)]
  PRIV --> GATE[shared-core gate: Python service]
  GATE --> AGG[(Aggregate store)]
  GATE --> CV[Council / NHS dashboard]
  GATE --> EV[Evidence module + report checker]
  GATE --> EMP[Employer view]
  CV --> L[Commissioner]
  EV --> L
  EMP --> H[HR / OH]
```

The invariant from the baseline holds: **organisation-facing views read only from the gate.**

## 3. Services and boundaries

| Service | Responsibility | Tech | Talks to |
|---|---|---|---|
| `web` | Carer app, council and employer dashboards, governance pages | Next.js, TypeScript, Tailwind | `api` |
| `api` | Auth, consent, capture, extraction orchestration, tiers, eligibility, handover, exports | Next.js route handlers (TypeScript) | Postgres, AI gateway, `gate` |
| `rules` | Strain engine, tier engine, eligibility engine as pure, tested modules | TypeScript package inside the monorepo | Used by `api` |
| `kb` | Curated UK support entries with versions, embeddings, citation retrieval | Postgres + pgvector | `api` |
| `gate` | Privacy engine and statistics (from shared-core) | Python FastAPI | Aggregate store |
| `evidence` | Economic scenarios, outcome summaries, report checker (from shared-core) | Python FastAPI | `gate` outputs only |
| `worker` | Weekly load and tier computation, consent-revocation cleanup, handover generation queue | Small queue consumer | Postgres |

Why rules are a TypeScript package: they must run identically in the API and in the browser for the "why this tier" explanation, and be unit tested without a server.

## 4. New component designs

### 4.1 Tier engine (F10)

- Pure function: `computeTier(weeklyFeatures, baseline, safetyFlags, ruleSet) -> {tier, reasons[], ruleIds[]}`.
- Rule sets are versioned files; `rule_version` is stored with every result so history can be re-scored.
- Safety flags short-circuit to red. Uncertainty about a flag also resolves to the crisis-resources display (fail safe).
- Aggregate output to the gate: tier counts by area and week. Small cells are suppressed.
- Opt-in contact: stored as a `shares` row with purpose `tier_alert_contact`; the notification worker sends only to that contact and logs to the audit table.

### 4.2 Handover pack generator (F11)

- Input: the carer's own structured events and notes for a chosen period and category set (medicines, mobility, behaviour, appointments, incidents).
- Process: deterministic selection and grouping first; the LLM may only **summarise the carer's own entries**, each line carrying the source note id and span. A citation check removes any line it cannot trace.
- Output: a one-page editable document (PDF and shareable link with expiry). Sharing is an explicit consent event.
- Boundary: no clinical interpretation, no advice. The cover line states it is a carer-written summary.

### 4.3 Evidence module (F12, idea L11)

| Part | Spec |
|---|---|
| Data | New tables `care_time_entries` (minutes by task category, optional) and `outcome_measures` (carer outcome scores at set intervals). Both stay in the private store; only aggregates reach the module via the gate |
| Perspective | Selector: health and social care provider, or societal (includes informal care). The course notes the NICE reference case uses the provider perspective, which can omit informal care [V, slides] |
| Valuation | Care hours can be valued in more than one contested way (for example replacement cost or opportunity cost) [M]. Show **scenarios side by side**, never a single headline number |
| Outcome instruments | Carer-specific outcome and quality-of-life instruments need a licensing check before use [U] |
| Output | A commissioner report: cohort size (suppressed if small), hours bands, outcome change with interval, cost scenarios, assumptions page |
| Reporting quality | The `report-checker` runs on the generated report against an economic-evaluation reporting checklist (CHEERS [M, verify]) and flags missing items |
| Causal claims | Any claim that a service caused an outcome change must go through the DAG engine and a comparison group, otherwise it is labelled association only |

### 4.4 Forecasting (F13, R3 only)

- Predict crisis events from tier history for **prioritising human support**, never for labelling people.
- Prerequisites: real outcome data, ethics approval, TRIPOD-style reporting, external validation, a model card, fairness analysis by age, ethnicity and language, and clinical review.
- Coefficients are not interpreted as causes (Table 2 fallacy). Not part of R0 to R2.

## 5. Contracts (main endpoints)

| Endpoint | Purpose | Notes |
|---|---|---|
| `POST /api/notes` | Upload audio or text; returns transcript for review | Audio under 60 s; transcript editable before extraction |
| `POST /api/notes/{id}/extract` | Run schema-constrained extraction | Validates server-side; one retry |
| `GET /api/weeks/{week}` | Weekly load, tier, reasons, rule version | Carer only |
| `GET /api/support` | Eligibility results with reasons and sources | Deterministic first |
| `POST /api/requests/assessment` | Draft carer's-assessment request | Carer reviews and sends |
| `POST /api/handover` | Generate handover pack | Consent event on share |
| `POST /api/consents` | Grant or revoke a purpose | Versioned |
| `POST /gate/query` | Aggregate statistic (shared-core) | Allow-listed names only |
| `POST /evidence/report` | Commissioner evidence report | Reads gate outputs only |

OpenAPI is generated for the Python services and a TypeScript client is generated from it.

## 6. Data model additions

```
tiers(id, user_id, week_start, tier, reasons jsonb, rule_ids text[], rule_version, previous_tier)
escalations(id, user_id, tier_id, offered boolean, taken boolean, contact_share_id)
handover_packs(id, user_id, period_start, period_end, categories text[], content jsonb, shared_to, expires_at)
care_time_entries(id, user_id, entry_date, task_category, minutes, source)   -- source: extracted or entered
outcome_measures(id, user_id, instrument, administered_at, score numeric, item_scores jsonb)
-- analytics schema
a_tier_week(pseudo_id, la_code, week_start, tier, consent_area_stats boolean)
a_care_time_week(pseudo_id, la_code, week_start, minutes_band)
a_outcome(pseudo_id, la_code, instrument, interval, score_band)
```

Free text stays the highest-risk field. Default: extract and discard raw audio; keep transcripts only as long as needed; carer can delete at any time.

## 7. Environments and deployment

| Environment | Purpose | Data | Hosting |
|---|---|---|---|
| local | Development | Synthetic only | Docker compose (Postgres, gate) |
| preview | Per pull request | Synthetic | Vercel preview + a small container for the Python service |
| staging | Release candidate, demos to Propel and partners | Synthetic | UK or EU region |
| prod (R2) | Pilot | Real, after DPIA and clinical safety review | UK region, private networking, per-tenant keys |

Secrets only in environment variables or a secrets manager. No real data outside prod.

## 8. Quality attributes

| Attribute | Target | How checked |
|---|---|---|
| Accessibility | WCAG 2.2 AA; plain English outputs | Automated checks plus manual screen-reader pass on the main path |
| Latency | Voice note to log under 10 s p95 on the demo path | Timing in CI against a fixed sample |
| Safety | Safety-flag recall target set with clinical input | Eval harness |
| Privacy | No output below k; no row-level organisation endpoint | Gate tests, network rules |
| Explainability | Every tier and eligibility result shows reasons and rule ids | UI test |
| Cost | Inference cost per voice note recorded | Logged from day one |

## 9. Decisions (proposed ADRs)

| ADR | Decision | Status |
|---|---|---|
| C1 | Rules, not the LLM, assign tiers and eligibility | Proposed |
| C2 | Rules are a TypeScript package shared by browser and API | Proposed |
| C3 | Organisation views read only from the gate; separate credentials | Proposed (inherited) |
| C4 | Handover and report text must cite carer entries or knowledge-base passages | Proposed |
| C5 | Cost scenarios shown side by side, never a single number | Proposed |
| C6 | Forecasting deferred to R3 behind ethics approval | Proposed |
| C7 | Store structured fields; transcripts optional and short-lived | Proposed, open |

## 10. Open design questions

1. On-device or server speech recognition [U]?
2. Which carer outcome instrument, and its licence [U]?
3. Who may be the opt-in alert contact: professional only, or also friend and relative [U]?
4. Data controller roles across carer, council and employer; legal review needed [U].
5. Whether DCB0129 applies to this tooling when sold to councils [U].
