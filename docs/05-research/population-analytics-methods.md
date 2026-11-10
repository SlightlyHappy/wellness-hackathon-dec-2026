# Population Analytics and Policy-Insight Methods

**Goal:** turn data collected from users (carers, employees) into trustworthy, policy-relevant insight about populations, without exposing individuals and without over-claiming causality.

Every method below states: the policy question it answers, data needed, assumptions, what can go wrong, and how we would show it at the hackathon on synthetic data. Citations are in the [bibliography](bibliography.md) (tags [V], [V-2nd], [M] apply there).

## 0. The analytics stack in one picture

```
Raw individual data (private plane)
   │  consent + purpose filter
   ▼
Privacy engine (k-threshold, suppression, differential privacy, budget)
   │
   ▼
Aggregate tables (tenant-scoped, pseudonymised)
   │
   ├─► 1. Describe: surveillance, small-area estimation        (who, where, how much?)
   ├─► 2. Explain: multilevel models, trajectories              (what drives it?)
   ├─► 3. Predict: calibrated risk at population level          (what is coming?)
   ├─► 4. Evaluate: ITS, DiD, synthetic control, stepped-wedge  (did the intervention work?)
   ├─► 5. Optimise: micro-randomised trials, adaptive designs   (what works for whom, when?)
   └─► 6. Value: cost-effectiveness, budget impact              (is it worth paying for?)
```

Ladder of claims: description < association < prediction < causal effect < cost-effectiveness. We label every output with its rung and never present a lower rung as a higher one.

## 1. Describe: surveillance and small-area estimation

### 1.1 Policy questions
- How many carers in each local authority show high load? Which strata (age, hours of care, deprivation, employment)?
- Which teams or sites have high demand exposure?

### 1.2 Problem
App users are not a random sample. Raw averages are biased (selection into the app) and noisy for small areas.

### 1.3 Method: multilevel regression and poststratification (MRP)
- Fit a multilevel model of the outcome on individual covariates with random effects for area. Predict for every cell of a poststratification table (area x age x sex x care-hours band x employment) and aggregate using population counts from Census 2021 tables [V-2nd: ONS Census 2021 unpaid care bulletins]. Origin: Gelman and Little (1997); designed to combine bias correction for non-representative samples with variance reduction for small areas [V-2nd].
- Implement in Python (bambi/PyMC) or R (`brms`, `rstanarm`).

### 1.4 Assumptions and pitfalls
| Issue | Why it matters | Response |
|---|---|---|
| Selection on unobservables (people who are most struggling may not use the app, or may use it more) | MRP only corrects for observed covariates | Sensitivity analysis; compare with population surveys (e.g., GP Patient Survey) as an external benchmark [V-2nd] |
| Poststratification frame quality | Wrong margins → wrong estimates | Use Census joint distributions where available; document |
| Overshrinkage | Hides real outliers | Show raw vs. shrunk; prior sensitivity |
| Model validation | LOO-CV ranking may not suit MRP [V-2nd] | Use held-out areas and external benchmarks |
| Privacy | Small-area estimates can reveal individuals | Publish only after privacy engine; DP noise on inputs or release rules |

### 1.5 Hackathon demo
Synthetic 20-area dataset with known true area means; show naive vs. MRP error and CI coverage.

## 2. Explain: drivers, heterogeneity, trajectories

### 2.1 Questions
- What work-design factors predict exhaustion after adjusting for confounders?
- Do carer strain trajectories differ by hours of care, employment, deprivation?

### 2.2 Methods
| Method | Use | Notes |
|---|---|---|
| Multilevel (mixed) models | Repeated weekly measures nested in persons nested in groups | [M: Gelman and Hill 2007]. Report ICCs |
| Group-based trajectory models / latent class growth | Identify subpopulations with different strain paths | [M: Nagin 1999]. Beware over-extraction of classes |
| Hidden Markov models | States such as stable, strained, crisis-risk, with transition probabilities | Gives policy-relevant "how long until" and "how often recover" |
| Survival analysis (Cox, competing risks) | Time to events: leaving work, crisis presentation, assessment completed | [M: Fine and Gray 1999 for competing risks] |
| Mediation with sensitivity analysis | Does flexible working reduce strain via fewer unplanned absences? | Causal assumptions explicit |
| Bayesian hierarchical models | Small samples; coherent uncertainty | Priors documented |

### 2.3 Theory-driven structure
Use theory to specify the model, not data dredging:
- **JD-R:** demands drive exhaustion; resources buffer; resources promote engagement [V-2nd: Bakker and Demerouti 2017 evidence on buffering].
- **Pearlin stress process (carers):** primary stressors (care demands) → secondary strains (role conflict, finances) → outcomes, moderated by support and coping [M].
- **Effort-reward imbalance** [M: Siegrist 1996] and **demand-control** [M: Karasek 1979] as alternative specifications for robustness.

### 2.4 Pitfalls
Ecological fallacy (group associations ≠ individual causes); Simpson's paradox across strata; multiple testing (control false discovery rate [M: Benjamini and Hochberg 1995]); forking paths (pre-register the model); measurement noise attenuating effects.

## 3. Predict: population-level forecasting

### 3.1 Questions
- How many carers will likely need respite or assessment in the next quarter in area X? (capacity planning)
- Which teams will have rising exposure next month?

### 3.2 Principles
- Predict **at population level** for planning. Individual-level prediction of crisis is high-stakes and out of scope for the first release.
- Report calibration (reliability curves, Brier score), not just discrimination. Decision-curve analysis for any threshold-based action [M].
- Follow TRIPOD+AI reporting when publishing prediction models [M].
- Audit for subgroup performance and disparate error rates [M: Obermeyer et al. 2019 on bias from proxy labels; Hardt et al. 2016 on equality of opportunity].

### 3.3 Pitfall: proxy outcomes
Obermeyer et al. (2019) showed a widely used healthcare algorithm gave systematically lower risk to Black patients because it predicted cost as a proxy for need [M]. Lesson for us: do not predict "uses services" or "has appointments" as a proxy for "has need". Carers facing barriers use fewer services but may have greater need.

## 4. Evaluate: did the intervention change outcomes?

This is the most important section for the "measurably improve" brief and for policy credibility.

### 4.1 Design selection guide

| Situation | Design | Key assumption | Tool |
|---|---|---|---|
| One unit (org/area) adopts at a known time; many pre/post observations | **Interrupted time series (ITS)**, segmented regression | No concurrent change at the same time; autocorrelation and seasonality modelled | Bernal, Cummins, Gasparrini (2017) tutorial with Stata and R code; use the 2020 corrigendum's corrected parameterisation (β2 level change, β3 slope change) [V-2nd] |
| Many units adopt at different times | **Staggered difference-in-differences** with group-time ATTs | Parallel trends (conditional); no anticipation | Callaway and Sant'Anna (R package `did`; Python port `moderndid`) [V-2nd]. Avoid naive two-way fixed effects under heterogeneous effects [M] |
| One treated unit, many untreated | **Synthetic control** | Weighted donors reproduce pre-trend | [M: Abadie, Diamond, Hainmueller 2010] |
| Eligibility threshold exists (e.g., earnings limit) | **Regression discontinuity** or bunching analysis | Continuity at threshold; no precise manipulation | See §4.3 |
| Prospective rollout, ethically randomisable | **Stepped-wedge cluster RCT** | Secular trend modelled | [M: Hussey and Hughes 2007] |
| Observational cohort, treatment decisions in routine data | **Target trial emulation** | No unmeasured confounding after design | [M: Hernán and Robins 2016] |
| Individual-level optimisation of nudges | **Micro-randomised trial** | Proximal outcomes defined | [M: Klasnja et al. 2015]; JITAI framework [V-2nd: Nahum-Shani et al. 2018] |

### 4.2 Example: evaluating "no-meeting Wednesday" in an employer
1. Pre-register: primary outcome = group exhaustion (pulse, 12 weeks); secondary = focus blocks, after-hours events; analysis = ITS if single rollout, DiD if teams adopt at different dates.
2. Collect >= 12 weekly pre-intervention points per group.
3. Fit segmented regression with autocorrelation (e.g., AR(1)) and seasonality terms; report level and slope change with CI.
4. Diagnostics: pre-trend placebo tests, alternative lag structures, negative-control outcomes (an outcome that should not change).
5. Report effect in plain language with uncertainty; flag threats (concurrent reorganisation).

### 4.3 Example: earnings-limit cliff and Carer's Allowance (policy insight)
Context: for 2026/27, Carer's Allowance is £86.45 a week with a £204 weekly earnings limit; earning even £1 over loses the whole allowance [V-2nd: Carers UK]. A news report says the Autumn Budget 2026 will introduce a taper (details and start date unverified) [U].
Analysis ideas (consent-based aggregate or administrative data; synthetic for demo):
- **Bunching estimator**: examine the distribution of earnings bands around the threshold; excess mass just below £204 suggests carers cap their hours to keep the benefit [M: Saez 2010; Kleven 2016].
- If a taper is introduced, treat the policy change as an ITS/DiD opportunity to measure behavioural response.
- Policy output: estimate of earnings foregone / hours capped per carer at the threshold; fiscal and welfare trade-offs.
Data caution: self-reported earnings bands in our app have measurement error and selection; this analysis would be framed as indicative, with administrative data (DWP) needed for a definitive answer.

### 4.4 Estimating heterogeneity
Causal forests or Bayesian additive regression trees for conditional effects [M], used cautiously, pre-specified subgroups first (e.g., carers working full-time vs. part-time). Report equity-relevant subgroup effects, with multiplicity control.

### 4.5 Common threats
Regression to the mean after selection on high scores; novelty effects; differential attrition (those most strained drop out) → use inverse probability weighting or sensitivity bounds [M]; spillovers within teams; Hawthorne effects.

## 5. Optimise: adaptive experimentation

- **Micro-randomised trials** randomise the delivery of a nudge at decision points to estimate proximal effects and learn when it works [M: Klasnja 2015; V-2nd: Nahum-Shani 2018 six JITAI components].
- **Thompson sampling / contextual bandits** to allocate nudges, with guardrails: minimum exploration, harm-avoidance constraints, no exploration on high-risk states.
- **Bayesian N-of-1 designs** for personal experiments, with hierarchical pooling across consenting users.
- Always keep a "no-nudge" control share to estimate the true effect and avoid self-reinforcing artefacts.

## 6. Value: economic evaluation

| Output | Method | Data |
|---|---|---|
| Cost per carer supported | Activity-based costing | Our costs |
| Avoided crisis events | Use causal estimate × unit cost | Unit costs from NHS National Cost Collection / PSSRU [U: to retrieve and cite] |
| Cost-effectiveness | QALY gain per £, using EQ-5D or carer-specific measures (CarerQol) [M] | Pilot data |
| Employer ROI | (Avoided absence + attrition cost) / spend | Employer HR data, with Deloitte-type benchmarks as context [V-2nd] |
| Budget impact | Population × uptake × cost | Council commissioning data |
| Reporting | CHEERS 2022 checklist [M] | n/a |

Do not state savings in a pitch without an explicit source or "illustrative" label.

## 7. Governance of analytics

| Control | Description |
|---|---|
| Analysis plans | Written before data access; stored in repo with timestamps (pre-registration, e.g., OSF) |
| Data access tiers | Tier 0: public aggregates; Tier 1: org dashboards via privacy engine; Tier 2: researchers via approved queries with DP; Tier 3: no individual-level export |
| Reproducibility | Code + environment pinned; synthetic-data run of every analysis in CI |
| Disclosure control | All released tables checked: minimum counts, dominance, complementary suppression |
| Publication ethics | Independent review (ethics board) before external publication; participant benefit-sharing |
| Model monitoring | Drift in measurement properties, extraction accuracy, subgroup performance |
| Reporting standards | STROBE for observational; CONSORT-style for trials; TRIPOD+AI for prediction; CHEERS for economic [M] |

## 8. Missing data and measurement

- Mechanisms: MCAR/MAR/MNAR assessed explicitly; multiple imputation under MAR [M: Rubin 1987]; MNAR sensitivity (delta-adjustment).
- Voice-note-derived features are **missing not at random** (a carer under most strain may not record). Treat absence as informative; do not impute silently.
- Measurement invariance before comparing groups [M: Meredith 1993; Putnick and Bornstein 2016].
- Reliability of 3-item pulses is lower; use multilevel models to account for measurement error (latent variable models).

## 9. Privacy-preserving analysis options

| Technique | Use | Trade-off |
|---|---|---|
| Differential privacy on released statistics | Core | Utility loss at small n; budget management [M: Dwork and Roth 2014] |
| Secure aggregation / federated analytics | When employers keep data on-prem | Engineering complexity [M: Bonawitz et al. 2017] |
| Synthetic data for external sharing | Share structure without individuals | Must be tested for leakage |
| Trusted research environment | Controlled researcher access | Operational cost |
| k-anonymity as a policy floor | Understandable rule | Not sufficient alone [V-2nd] |

## 10. What we can claim at the hackathon (honest scope)

| Claim | Support |
|---|---|
| "The pipeline can recover known effects from realistic data." | Synthetic data with seeded effects; coverage of intervals shown |
| "Individual data never reaches organisations." | Architecture + tests + live drill-down refusal |
| "Methods are standard in public health and policy evaluation." | Citations (ITS, DiD, MRP) |
| "Our measures are valid and effective in the real world." | **NOT claimed.** Pilot required |

## 11. Method-to-product map

| Product module | Methods |
|---|---|
| Council carer-load map | MRP; shrinkage; DP release |
| Service-gap panel | Descriptive + MRP; need vs. use gap (careful with proxy trap) |
| Employer workforce view | Multilevel; ICC checks; suppression |
| Lever recommender | Evidence priors from literature + local evaluation (ITS/DiD) |
| Evaluation module | ITS/DiD/stepped-wedge templates |
| Personal coach | N-of-1/micro-randomised designs |
| Policy brief generator (future) | Templates reporting rung of claim + threats to validity |
