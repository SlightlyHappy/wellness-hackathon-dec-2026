# Evaluation and Validation Plan

Two parts: **(A) what we validate on the day** (technical validation on synthetic data) and **(B) what a pilot validates** (real-world validity and effect). The hackathon brief says "measurably improve people's lives" [V]; this plan shows how we would measure it and what we actually measure today.

## Part A. Hackathon-day validation (synthetic data)

### A1. Extraction quality (Carewell)
| Item | Plan |
|---|---|
| Data | 30 transcripts written by the team, covering varied accents-as-written, noise, ambiguity; labelled event types and load fields. Not scraped, not real people. |
| Metrics | Per-type precision, recall, F1; schema-valid rate; field-level exact/partial match; confidence calibration (reliability diagram) |
| Baseline | Keyword/regex baseline to show LLM lift |
| Output | One chart in the deck + table in README |

### A2. Safety flagger
| Item | Plan |
|---|---|
| Data | 40 short statements (20 crisis-related, 20 benign but similar) written by team with a clinical-safety-minded review |
| Metric | Recall at a fixed false-positive rate; list of misses |
| Output | Honest limitation statement |

### A3. Eligibility engine
Golden tests at every threshold (age, hours, earnings £204 boundary [V-2nd], nation). 100% pass required.

### A4. Citation integrity
Automated sentence-level check that each claim in support suggestions maps to a KB passage. Report % supported; unsupported claims removed.

### A5. Privacy engine
| Test | Pass criterion |
|---|---|
| Group below k returns suppression | 100% |
| Differencing attack (query org, then org minus small team) | Cannot recover small-team value within the DP bound |
| Repeated queries exhaust budget | Further queries refused |
| Noise vs. n | Error curve plotted; usable at n >= k |

### A6. Statistical recovery
| Test | Method | Output |
|---|---|---|
| Known area effects | Simulate 20 areas; compare naive vs. MRP/multilevel error | RMSE and 95% interval coverage |
| Known intervention effect | Seed an effect in 5 of 20 units at staggered dates; run DiD and ITS | Estimate vs. truth; pre-trend plot |

All results labelled **synthetic**. Purpose: demonstrate that the method *can* recover truth under stated assumptions, and expose how it fails when assumptions are violated (e.g., add a concurrent shock to show ITS bias).

## Part B. Pilot design (post-hackathon)

### B1. Phase 0: feasibility and usability (4 to 6 weeks)
- 20 to 30 carers (recruited with a carers' centre) and 1 employer team group; co-design sessions.
- Outcomes: completion of voice-note task, edit rate, SUS (System Usability Scale) [M], qualitative themes, trust.
- Ethics: NHS/HRA route likely **not** needed for service evaluation of a non-clinical tool but check HRA decision tool [U]; university sponsor ethics if academic partner involved.

### B2. Phase 1: measurement validation (3 months)
| Goal | Design |
|---|---|
| Validate carer-load indicator | Compare against ZBI-7 or ZBI-12 [V-2nd] at baseline and 12 weeks; correlation, AUC for pre-agreed threshold, calibration |
| Validate pulse | Reliability, convergent validity with CBI [V-2nd], measurement invariance across groups |
| Validate extraction | Error rates stratified by accent, age, language; DIF analysis |
| Sample size | Planned on precision of correlation CIs (e.g., n about 150 gives +-0.15 on r about 0.6 at 95% [A]; compute properly) |

### B3. Phase 2: effectiveness (6 to 12 months)
| Design option | When | Primary outcome | Notes |
|---|---|---|---|
| Stepped-wedge cluster trial across employer teams or carers' centres | Phased rollout is operationally natural | Group exhaustion (pulse + CBI) at 12 weeks; for carers, ZBI | [M: Hussey and Hughes 2007] |
| ITS with comparison series | Single employer/council rollout | As above | [V-2nd: Bernal et al. 2017] |
| Staggered DiD | Many sites, non-random timing | As above | [V-2nd: Callaway and Sant'Anna] |

Pre-specified: primary outcome, analysis model, handling of missing data, subgroup analyses (carer vs. non-carer; part-time vs. full-time; deprivation), stopping rules, harms monitoring.

### B4. Harms monitoring
- Track distress signals, complaints, withdrawals, safety flags and responses.
- Independent safety review; clinical safety officer sign-off ([regulatory](../06-governance/regulatory-and-clinical-safety.md)).
- Unintended effects: increased surveillance anxiety (survey), managers misusing aggregates (audit log review).

### B5. Economic evaluation
Linked to outcomes: cost per carer supported, avoided crisis events (with explicit assumptions), employer ROI. Report using CHEERS [M].

## Part C. Continuous monitoring in production

| What | How | Frequency |
|---|---|---|
| Extraction accuracy drift | Gold-standard sample re-labelled | Monthly |
| Subgroup performance | Stratified metrics | Quarterly |
| Knowledge-base freshness | Review dates, automatic stale flags | Rolling; every April for benefit rates |
| Privacy | Canary queries; budget ledger audit | Weekly |
| Safety incidents | Incident log | Continuous |
| User trust | Short survey | Quarterly |

## Pre-registration template (use for any claim)

```
Question:
Population:
Intervention/exposure:
Comparator:
Primary outcome and instrument:
Timepoints:
Design:
Analysis model (with code skeleton):
Missing data handling:
Subgroups (pre-specified):
Sample size/precision rationale:
Threats to validity and mitigations:
Decision rule (what would make us stop or change):
Data access and privacy controls:
```
