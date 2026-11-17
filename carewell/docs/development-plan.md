# Carewell: Development Plan

Status: plan (no code). Sizes are relative: S under 1 day, M 1 to 3 days, L 3 to 7 days, for one developer [A]. Dates are targets, not promises.

## 1. Constraints that shape the plan

1. **Hackathon rule:** start from scratch on 5 Dec. Nothing built before kick-off is reused in the submission unless organisers confirm it is allowed (task U2). Until then this plan contains **no code tasks before 5 Dec**.
2. **Synthetic data only** until a DPIA and clinical-safety review exist.
3. **Two audiences:** the hackathon on 5 Dec, and Propel HealthTech (next intake probably early 2027 [A]). Both get the same product; the Propel version adds evidence and governance.

## 2. Releases and timeline

| Release | Window | Exit criteria |
|---|---|---|
| Prep (no code) | now to 4 Dec | Team, name, wireframes, labelled evaluation notes, tier thresholds draft, KB curated, accounts and limits, demo script |
| **R0** hackathon | 5 Dec | Golden path runs end to end; submitted by 16:15; backup video recorded |
| Harvest | 6 to 20 Dec | Hackathon code cleaned into the project folder (or kept as is if rules require); judge feedback collected; known bugs fixed |
| **R1** Propel demo | Jan to Feb 2027 | Evidence module, handover pack, governance pages, accessibility pass, staging demo, 8 or more interviews done, application kit ready |
| Apply to Propel | When the window opens (about Feb to Apr 2027 [A]) | Application submitted; confirm dates with HIYH |
| **R2** pilot-ready | Spring 2027 | DPIA, clinical-safety file, real consent flows, one design partner |
| **R3** | Later | Forecasting, integrations |

## 3. Epics and tickets

Priority P0 must, P1 should, P2 could. Each ticket has acceptance criteria summarised after the dash.

### E1 Foundations (R0, P0)
- E1-1 Repo, workspace, lint, tests, CI (M) - pipeline passes on an empty app
- E1-2 Deploy skeleton in the first hour (S) - preview URL live
- E1-3 Postgres schema and RLS (M) - a user cannot read another user's rows (test)
- E1-4 Demo auth with seeded personas (S) - three personas log in

### E2 Capture and speech (R0, P0)
- E2-1 Record and upload audio under 60 s (M) - works on phone browsers
- E2-2 ASR endpoint with editable transcript (M) - transcript shown before extraction
- E2-3 Text input path (S) - same pipeline as voice

### E3 Extraction (R0, P0)
- E3-1 JSON schema and validator (S) - invalid output rejected
- E3-2 LLM extraction with one retry and spans (M) - schema-valid rate reported
- E3-3 Care log UI with highlighted source text and editing (M) - edits saved

### E4 Strain and triage (R0, P0 to P1)
- E4-1 Strain engine with driver contributions (M) - golden cases pass
- E4-2 Tier engine, rules package, rule versions (M) - tier matches hand-applied rules on the labelled set
- E4-3 Safety flags and fail-safe crisis display (M) - recall target met on the labelled set
- E4-4 Tier explanation panel (S) - shows drivers and rule ids
- E4-5 Tier history chart (P1, S)
- E4-6 Mocked opt-in contact alert (P1, S)

### E5 Support finder (R0, P0)
- E5-1 Knowledge base import and retrieval (M) - every entry has a source link
- E5-2 Eligibility rules engine and golden cases (M) - 100% pass
- E5-3 Citation checker (S) - unsupported sentences removed
- E5-4 Pre-filled carer's-assessment request (P1, S)

### E6 Aggregate views (R0, P0 to P1)
- E6-1 Synthetic data generator with seeded effects (M)
- E6-2 Gate integration: allow-list, k, noise, suppression (L, from shared-core)
- E6-3 Council view with tier shares by area (M)
- E6-4 Privacy proof: refused drill-down (P1, S)
- E6-5 Employer aggregate view (P1, M)

### E7 Evaluation harness (R0, P1)
- E7-1 Extraction, safety and tier metrics in CI (M)
- E7-2 One-page science summary generated (S)

### E8 Handover pack (R1, F11)
- E8-1 Selection and grouping logic (M)
- E8-2 Cited summarisation and citation check (M)
- E8-3 Editable one-page output, expiring share link, consent event (M)

### E9 Evidence module (R1, F12)
- E9-1 Care time entries and outcome measure capture (M)
- E9-2 Perspective selector and scenario engine (L)
- E9-3 Commissioner report with assumptions page (M)
- E9-4 Report checker integration (M, shared-core)
- E9-5 DAG-gated causal claims (M, shared-core)

### E10 Governance and trust (R1, P0)
- E10-1 Plain-English privacy summary and data inventory page generated from code (M)
- E10-2 Consent centre: grant, revoke, view audit (M)
- E10-3 Intended-purpose statement and red-line copy review (S)

### E11 Accessibility and content (R1, P0)
- E11-1 Design tokens and components per the design language (M)
- E11-2 WCAG 2.2 AA audit and screen-reader pass (M)
- E11-3 Plain-English content review, reading age target (S)

### E12 Pilot readiness (R2)
- DPIA, clinical safety file and hazard log, security review, real authentication, monitoring, backups, support process (L each; owners outside the dev team where needed)

## 4. Sequencing for the hackathon day (R0)

Matches the hour plan in the [runbook](../../docs/01-hackathon/03-day-of-runbook.md): E1 and E6-1 in hour one; E2 and E3 before lunch; gate G1 at 13:30; E4, E5, E6 after; integration freeze 15:30.

## 5. Test strategy

| Layer | What | Tooling |
|---|---|---|
| Unit | Rules (strain, tier, eligibility), schema validators | Vitest |
| Property | Privacy gate never emits below k | Hypothesis (Python) |
| Contract | OpenAPI schema versus generated client | CI check |
| Evaluation | Extraction, safety, tier, citation metrics against the labelled set | Eval harness |
| End to end | Golden path, three personas | Playwright |
| Accessibility | Automated checks plus manual | axe or similar, plus screen reader |
| Security | Dependency audit, secret scanning, RLS tests | CI |

Check current tool documentation at build time.

## 6. Working agreements

- Trunk-based with short-lived branches; pull requests need one review (or a self-review checklist when solo).
- `main` is always demoable; commit every 30 minutes on hackathon day.
- Every prompt and rule set is versioned in the repo.
- Definition of done: tests pass, no console errors, accessibility checks pass, copy reviewed against red-line vocabulary, documentation updated, eval metrics unchanged or improved.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Scope creep from the new features | R0 contains only F1 to F10 core; F11 to F13 wait |
| Team too small | Fallback rule: under 3 people by 21 Nov means Carewell only |
| LLM or ASR outage on demo day | Cached demo path, second model, offline video |
| Real data temptation | Synthetic-only rule; no real uploads before DPIA |
| Hackathon rule dispute | Ask organisers; keep prep non-code |
| Propel needs NHS traction we lack | Interviews and a design-partner conversation run in parallel with the build |

## 8. Decisions needed from you

1. Team size and roles (D2).
2. Whether Carewell or Burnout Radar is built first once code is allowed.
3. Whether R1 includes F11 and F12 (task T16).
