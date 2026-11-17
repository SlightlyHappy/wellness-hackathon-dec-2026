# Ideas from the Leeds MSc (Health Informatics and Data Science)

Source: module YCHI5085M, Informatics and Data Science in Health Care and Research, 2026-27. Files read so far:
- Day 1: module introduction; "Introduction to causal inference and DAGs" (Dr Peter Tennant), both lectures
- Day 2: "Research methods and datasets" (Dr Kate Absolom); "Using health datasets in statistical models" (Dr Paula Avello); "Health system structure, policy and clinical data" (Ruth Evans, text only)
- Day 4: "Introduction to economic evaluation of health" (Tayamika Zabula, text only)

Not read: the Day 1 clinical-process and intro decks, the Day 3 critical-appraisal material, reading lists, and exercises. Statistics on slides are quoted as shown and not independently checked. Personal admin folders were deliberately not opened.

Status: brainstorm. Nothing is built. Scores are judgement [A].

## 1. Adopted into the plan

| ID | Idea | Where it went |
|---|---|---|
| L1 | Carer triage traffic light (eRAPID-style tiers) | Carewell feature F10. See [design](../03-carewell/triage-traffic-light.md) |
| L3 | DAG-first impact evaluator | Burnout Radar feature B13. See [design](../04-burnout/dag-first-impact-evaluator.md) |

Also adopted on 2026-11-17 (planning, not built): **L11** carer-inclusive economic evidence (Carewell F12, R1), **L12** care-setting handover pack (F11, R1), **L13** carer-strain forecasting (F13, R3 only), **L14** reporting-checklist copilot (shared-core `report-checker`, Burnout Radar B14, used by Carewell F12). Designs: [Carewell architecture](../../carewell/docs/architecture.md), [Burnout Radar architecture](../../burnout-radar/docs/architecture.md), [shared core](../../shared-core/docs/shared-core-spec.md).

## 2. What the course gives us

| Theme | Why it matters |
|---|---|
| Consented vs unconsented data | Defines what we may collect and link. Consented: cohorts, questionnaires, trials. Unconsented: EHRs, registers, audits, national and aggregated data |
| Hierarchy of evidence; trial emulation with real-world data | Honest evidence claims; a route to evaluate without an RCT |
| Bias in routine data | Missing groups, opt-outs, coding incentives |
| eRAPID | Proven interaction pattern (tiers, alerts, self-review of scores) in a randomised trial with a qualitative component |
| Causal inference and DAGs | Estimand, DAG, adjustment sets, collider and mediator traps, Table 2 fallacy |
| Statistical models | Choose the model by outcome type; a causal question needs a minimally sufficient adjustment set; a prediction model is judged on performance and its coefficients should not be interpreted; reporting checklists STROBE (observational) and TRIPOD (prediction models) |
| Health systems | Primary and secondary care hold different data; many electronic record systems; information does not travel well between settings |
| Health economics | QALYs, EQ-5D, cost-effectiveness; the NICE reference case takes a health and social care provider perspective, which can leave out informal care |

## 3. Data sources named in the course, mapped to our ideas

| Source | Type | Possible use | Access |
|---|---|---|---|
| Census 2021, government surveys | Public | Carer population (already used) | Open |
| National Data Opt-out open data | Public aggregate | Who is missing from routine data. Slide: 3,569,007 opt-outs, 5.72% at 22 Sep 2026, higher in women and in more deprived areas, with a large rise in 2021 and smaller recent rises | Open dashboard |
| QOF (Quality and Outcomes Framework) | Public indicators | Shows incentives drive recording | Open |
| HES, CPRD, QResearch, ResearchOne, OpenSAFELY | Routine EHR | Carer recording, crisis events | Governance approval, months. Not for the hackathon |
| Born in Bradford | Consented cohort | Model for a carer cohort | Application |
| Bowel Cancer Improvement Programme | Registry plus PROMs | Pattern: outcomes at baseline, 12 months, 3 and 5 years, including job and cost impact | Design reference |
| UK Biobank, ELSA | Consented cohorts | Context | Application |

## 4. Idea shortlist (rounds 1 and 2)

H, M, L = high, medium, low.

| # | Idea | Summary | Hackathon | Propel | Data science depth | Data access |
|---|---|---|---|---|---|---|
| L1 | Carer triage traffic light | **Adopted** (F10) | H | H | M | Easy |
| L2 | Who's Missing? Representativeness auditor | Combine opt-out and Census data to estimate which groups and areas are under-represented in routine data; reweight | M | M | H | Easy |
| L3 | DAG-first impact evaluator | **Adopted** (B13) | M | M | H | Easy |
| L4 | QI in a box | For NHS service-evaluation and QI teams: upload linked extracts, get run charts, ITS and a data-quality report with guard rails | M | H | M | Easy (synthetic) |
| L5 | Carer incentive simulator | QOF-style model for commissioners: what happens to carer identification if a recording incentive exists | L | M | H | Public plus assumptions |
| L6 | Data provenance cards | Auto-generated provenance and bias card per dataset | M | L | M | Easy |
| L7 | Carer cohort | Consented longitudinal cohort with job and cost impact | L | M | H | Ethics needed |
| L8 | Carer recording gap study | How completely are carers recorded in GP records; NLP on free text | L | M | H | Hard |
| L9 | Target-trial emulation for Carer's Leave or support | Evaluate policy effects from routine data | L | L | H | Hard |
| L10 | Work and cancer navigator | Rights and leave support for working patients | L | M | M | Easy |
| **L11** | **Carer-inclusive economic evidence** | Carewell care logs record carer hours and carer outcomes **prospectively**. Use them as resource-use and outcome data for cost-effectiveness analysis from a carer or societal perspective, filling the informal-care gap | M | **H** | **H** | Own (synthetic now) |
| **L12** | **Care-setting handover pack** | From the carer log, generate a one-page structured summary (baseline function, medicines, behaviours, recent incidents) for hospital admission, discharge or a new GP, with the carer's consent. Addresses information not travelling between care settings | **H** | **H** | L | Synthetic |
| **L13** | **Carer-strain forecasting (roadmap)** | Later, predict crisis events from tier history. Follow TRIPOD, validate externally, do not interpret coefficients, use only to prioritise human support | L | M | H | Needs real outcomes |
| **L14** | **Reporting-checklist copilot** | LLM-assisted check of a study or model report against STROBE or TRIPOD items, for analysts and student appraisers | M | L | M | Easy |

## 5. New material in round 2

### L11 Carer-inclusive economic evidence

Course points:
- Economic evaluation compares costs and consequences. The perspective matters: the NICE reference case is the health and social care provider, which can exclude **informal care**.
- A slide describes a news report that a dementia drug assessment did not account for caring costs to families.
- Costs need three steps: identify, measure, value. Resource use has historically relied on patient recall; routine data are increasingly used.
- QALYs use instruments such as EQ-5D to value health states.

What Carewell could add: structured, timestamped care logs give **prospective** measures of informal care time and carer outcomes, with less recall bias. With consent and aggregation, this supports evidence for commissioners about the cost of not supporting carers. Check which carer-specific outcome instruments exist and their licensing before use [U].

Caution: converting care hours to money requires valuation choices that are contested. Present as scenario analysis, not fact.

### L12 Care-setting handover pack

Course points: primary care holds a longitudinal record; secondary care holds detailed but episodic data; there are many electronic record systems, and data flows between settings are a known challenge. A carer often holds the most complete picture and re-tells it at every handover.

Demo moment: tap "handover" and get a one-page, editable summary from the carer's own log. Low model risk (summarise the carer's own entries, cite source spans), high emotional clarity. Fits the Care track.

### Reuse of course lessons inside existing features

- **F2 (extraction)** and any prediction work: report against TRIPOD-style items in the science one-pager.
- **Evaluation**: "association versus effect" language comes from the module.
- **Strain indicator**: a model with coefficients must not be explained as causes (Table 2 fallacy). Our fixed-weight indicator is a measurement, not a causal model; say so.

## 6. Recommendations

1. **Build now (cheap, strengthens the golden path):** L1 as F10; L12 as a stretch demo; L3 lite as B13.
2. **Strong Propel story:** L11 (evidence generation) and L4 (QI in a box) if we decide to broaden. Decide whether Propel stays Carewell-only.
3. **Research agenda after the hackathon:** L7, L8, L9, L5, L13.
4. **Showpiece with open data:** L2.

## 7. Cautions

- Synthetic data only at the hackathon. No unconsented patient-level data through any tool.
- eRAPID evidence is from cancer patients, not carers.
- Verify market claims before use; competitors are not researched [U].
- Module summative report is due 14 Dec 2026. Plan around it.
- The module team includes the eRAPID lead and a causal-inference lecturer. Asking for advice is a relationship to approach carefully and not an endorsement.

## 8. Questions to settle

1. Keep Propel Carewell-only, or add an NHS-shaped second product (L4)?
2. Is L12 worth a place in the demo?
3. Could L7 to L9 become an MSc project? Check with the module and programme leads.
