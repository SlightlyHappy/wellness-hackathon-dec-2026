# Measurement Framework (shared by Carewell and Burnout Radar)

Purpose: define what we measure, with which instruments, why they are credible, and what licensing and validity traps to avoid. This is the document that answers "how do you know your score means anything?"

## 1. Principles

1. **Measure constructs, not vibes.** Every metric maps to a named construct with a literature basis.
2. **Self-report for outcomes; behaviour for exposure.** We do not infer burnout from behaviour for individuals.
3. **Report uncertainty.** Intervals, reliability, and sample sizes accompany every aggregate.
4. **Check licensing before using any instrument.** Several are proprietary.
5. **Validate before comparing groups.** Measurement invariance first.

## 2. Construct map

| Domain | Construct | Why it matters | Anchor theory |
|---|---|---|---|
| Work | Job demands | Primary driver of exhaustion | Job Demands-Resources model [V-2nd: Bakker and Demerouti 2017; Demerouti et al. 2001] |
| Work | Job control / autonomy | Buffer against demands | Karasek demand-control [M] |
| Work | Social support | Resource | JD-R; HSE "Support" standard [M] |
| Work | Role clarity, relationships, change | Other stressors | HSE Management Standards (six areas) [M] |
| Person | Exhaustion | Core burnout dimension | Burnout research: ICD-11 describes exhaustion, mental distance, reduced efficacy [V]; Maslach tradition [M] |
| Person | Wellbeing | General outcome | WEMWBS family, WHO-5 [V-2nd] |
| Carer | Caregiver burden | Core carer outcome | Zarit Burden Interview and short forms [V-2nd]; Pearlin stress process [M] |
| Carer | Carer quality of life | Broader outcome | CarerQol, AC-QoL, ASCOT-Carer [M] |

## 3. Instruments: options, evidence and licensing

| Instrument | Items | Use | Evidence (what we verified) | Licensing | Our decision |
|---|---|---|---|---|---|
| **Copenhagen Burnout Inventory (CBI)** | 19 items; 3 subscales: personal, work-related, client-related | Burnout outcome | Developed by Kristensen, Borritz, Villadsen, Christensen (2005), Work & Stress 19(3), 192-207; high internal reliability reported; designed as an alternative to the MBI [V-2nd] | Reported as freely available for use [M]; **confirm terms** before commercial use | **Primary outcome candidate** (use personal-burnout subscale in pulse; full scale in surveys) |
| **Maslach Burnout Inventory (MBI)** | 22 (MBI-HSS) | Gold-standard-by-use burnout measure | Widely used [M] | **Proprietary (Mind Garden)** [M]. Fees apply | Avoid for product; consider for research validation only |
| **Zarit Burden Interview (ZBI)** | 22 original; short forms ZBI-12, ZBI-7, ZBI-6, ZBI-4, ZBI-1 | Caregiver burden | 7-item and 12-item versions have the strongest support across settings; 4-item and 1-item for screening only [V-2nd]; one study found ZBI-1 overestimates burden [V-2nd] | Licensing via Mapi Research Trust [M]; confirm | Use as **criterion for calibrating** our strain indicator in pilot; confirm licence for study use |
| **Carer Strain Index** | 13 | Carer strain screen | [M] | Check | Optional |
| **WEMWBS / SWEMWBS** | 14 / 7 | General mental wellbeing | UK validation (Tennant et al. 2007) [V-2nd]; Warwick states a licence is needed, and a **commercial licence** if a third party builds an app that hosts it [V-2nd] | **Licence required** | Avoid in the product; consider licensed use in research |
| **WHO-5 Well-Being Index** | 5 | Brief wellbeing | Used as criterion in WEMWBS validations [V-2nd] | Reported free to use [M]; **confirm** | **Wellbeing outcome candidate** |
| **HSE Management Standards Indicator Tool** | 35 | Organisational stress risk assessment | HSE tool [M] | HSE-published, free [M]; confirm | Map our org dashboard to its six standards; consider using the tool itself for baseline |
| PHQ-9, GAD-7 | 9, 7 | Depression/anxiety screening | Clinical screening tools [M] | Free [M] | **Do not use.** Clinical-adjacent; would risk device status and crisis-handling obligations |
| Karasek Job Content Questionnaire | varies | Demand-control | [M] | Licence terms apply [M] | Use own short items inspired by constructs; validate |

**Rule:** where licence is unclear, write original short items targeting the construct, run a pilot validation (reliability and convergent validity vs. a licensed instrument obtained for research), and document it. Do not copy items.

## 4. Pulse design (employee layer)

Weekly, three items on a 5-point agreement scale (original wording, to be validated):

1. "This week I felt worn out by my work." (exhaustion)
2. "This week I had a say in how and when I did my work." (control)
3. "This week I could get help from colleagues or my manager when I needed it." (support)

Design notes:
- Keep to three items to preserve response rates (EMA literature stresses burden-response trade-off [V-2nd: Shiffman, Stone and Hufford 2008 review of ecological momentary assessment]).
- Collect on a consistent weekday; randomised minor wording variants to test acquiescence.
- Validate against the full CBI quarterly in a subsample.

## 5. Behavioural exposure indicators (from calendar metadata)

| Indicator | Construct | Known limitations |
|---|---|---|
| Meeting hours per week | Demands (coordination load) | Not all meetings are demanding; calendars omit unscheduled work |
| Back-to-back blocks | Recovery deprivation | Depends on culture of buffer time |
| Largest focus block | Control / deep-work opportunity | Misses off-calendar interruptions |
| After-hours events | Boundary erosion | Time-zone and flexible hours confound; use user-declared hours |
| Late events | Recovery | As above |

These indicators are **proxies**, tested for associations with the self-reported exhaustion outcome at group level; effect sizes reported with intervals. A proxy that does not predict the outcome in the pilot is removed.

## 6. Carewell load indicators

| Indicator | Source | Construct |
|---|---|---|
| Carer sleep disruption (reported) | Voice/text note | Recovery |
| Unplanned work impact | Note | Role conflict |
| Time since last break | Note / prompt | Respite need |
| Help-seeking language | Note | Perceived support |
| Isolation mentions | Note | Social support |
| Financial strain mentions | Note | Resource strain |
| Incident count (cared-for person) | Log | Demand intensity |

Calibrated in pilot against ZBI-7 or ZBI-12 [V-2nd] to ensure the indicator tracks burden, with agreement reported as correlation and AUC for a pre-agreed threshold, not "accuracy".

## 7. Reliability and validity plan

| Property | Method | Target [A] |
|---|---|---|
| Internal consistency | Cronbach alpha, McDonald omega | omega >= 0.70 for 3-item pulse (low item count lowers alpha, so also report test-retest) |
| Test-retest | Weekly correlation in stable periods | r >= 0.5 |
| Convergent validity | Correlate pulse exhaustion with CBI personal burnout | r >= 0.6 |
| Discriminant validity | Weak correlation with social desirability | r < 0.3 |
| Factor structure | CFA for pulse + CBI | CFI > 0.95 |
| Measurement invariance | Multi-group CFA (full-time vs. part-time; carer vs. non-carer; gender; age bands) [M: Putnick and Bornstein 2016] | Scalar invariance before mean comparisons |
| Group-level validity | ICC(1) > 0.05; ICC(2) > 0.70 for group means [M] | Otherwise report individual-level only to the user, no group claim |
| Response bias | Missingness analysis; weighting | Report missing-data mechanism |

## 8. Fairness and equity measurement

- Report all indicators by protected characteristics **only at aggregate level above group-size thresholds**.
- Test for **differential item functioning** (DIF) in the pulse and in LLM extraction (e.g., by accent, first language, age).
- Check that "load" indicators do not penalise part-time, shift or caring patterns: user-declared working hours are mandatory.
- Document in a model card per component [M: Mitchell et al. 2019].

## 9. Outcome hierarchy for evaluation

| Tier | Outcome | Time horizon |
|---|---|---|
| 1 (primary) | Group-level exhaustion (pulse and CBI) | 12 weeks |
| 2 | Sickness absence days, unplanned leave | 6 to 12 months |
| 3 | Voluntary attrition among working carers and others | 12 months |
| 4 | Carer outcomes: ZBI, time to assessment, crisis events | 6 to 12 months |
| 5 | Economic: cost per QALY-equivalent or cost avoided | After tier 1 to 4 |

Primary outcome and analysis plan are pre-specified before data collection (see [evaluation plan](../05-research/evaluation-and-validation-plan.md)).
