# Carer Triage Traffic Light (Carewell feature F10)

Status: design (planning). No code before kick-off. Source of the pattern: the Leeds eRAPID programme as presented in the MSc module YCHI5085M, Day 2 (Kate Absolom). We borrow the **interaction design**, not the clinical results.

## 1. Why this feature

Carewell already turns a voice note into a transparent strain indicator (F3). F10 turns that indicator into **a clear next step for the carer** and a **safe escalation path**. It answers the judge and buyer question "what happens when someone is struggling?".

| Question | Answer |
|---|---|
| What is the pattern? | A symptom-scoring algorithm assigns a colour tier; each tier gives severity-tailored advice; the most severe tier alerts a human; the person sees their own scores over time |
| Where does it come from? | eRAPID: online symptom reporting for people on cancer treatment, with tiered advice, severe-symptom alerts to staff, and a graph of scores over time. It was tested in a randomised trial with a mixed-methods (interviews, surveys, staff reports) component [V, module slides]. Publications cited on the slides: Warrington et al. 2019 BMJ Open (doi 10.1136/bmjopen-2018-025185); Absolom et al. 2021 JCO (doi 10.1200/JCO.20.02015); Velikova et al. 2022 NIHR Journals Library (doi 10.3310/FDDE8516) |
| What do we NOT claim? | That eRAPID's results transfer to carers. The evidence is in cancer patients on treatment. Our carer version is **untested** until we pilot it [U] |

## 2. The tiers

The eRAPID tiers on the slides are: no symptoms (no advice); mild or moderate (self-management advice); severe improving, or a combination of moderate (contact the hospital or discuss at review); medically severe (contact the hospital immediately). Our carer adaptation:

| Tier | Name in app | Trigger (deterministic rules, to be reviewed) | What the carer sees | Who is told |
|---|---|---|---|---|
| Green | Steady | Load at or near the carer's own baseline; no safety flags | Short affirmation; optional tip; link to the support finder | Nobody |
| Amber 1 | Stretched | One or two moderate drivers (for example poor sleep, or a missed break) | Self-management suggestions; matching support entries from the knowledge base | Nobody |
| Amber 2 | Under strain | Sustained high load over a set number of weeks, or several moderate drivers together, or a new unplanned work impact | A prompt to contact the carers' service, GP or council about a carer's assessment (F5 pre-fills the request); suggests a respite option | Nobody, unless the carer has opted in to a named contact |
| Red | Needs help now | Any safety flag: carer crisis language, risk to the cared-for person, safeguarding concern | Crisis resources at the top of the screen; plain advice to contact a professional or emergency services now | Only the carer's own named contact, **and only if they opted in** |

Design rules:
1. **Rules assign the tier. The LLM never does.** The language model only extracts structured fields (F2). The tier comes from fixed, documented, versioned thresholds.
2. **Fail safe on safety flags.** If extraction is uncertain about a possible safety flag, show the crisis resources. Over-escalating a flag is acceptable; missing one is not.
3. **Explain every tier.** Show the drivers and the rule IDs that fired.
4. **Compare to the carer's own baseline** where history exists, as well as to fixed thresholds.
5. **Language is about support, not labels.** "Your load looks higher than usual", never "you are burnt out".
6. **No automated notification to an employer or a council.** Ever. Human-in-the-loop alerts go only to a contact the carer chose.

## 3. Data additions

Added to the care-log schema (see [product spec](product-spec.md)):

| Field | Type | Note |
|---|---|---|
| `tier` | green, amber1, amber2, red | Assigned by rules |
| `tier_reasons[]` | list of driver IDs | For the explanation panel |
| `rule_ids[]` | list | Which thresholds fired |
| `rule_version` | string | Versioned so we can re-score history |
| `previous_tier` | enum or null | For trend |
| `escalation_offered` | boolean | Was the next step shown |
| `escalation_taken` | boolean or null | Optional self-report or click |

## 4. What the carer and the organisation see

- **Carer:** colour tier now, a chart of tiers and drivers over time (as eRAPID lets patients review their scores over time), and the next step.
- **Council or NHS view (aggregate only):** share of registered carers in each tier by area, with small cells suppressed (k at least 10) and noise per the [privacy engine](../04-burnout/architecture.md). This is a **population insight**: where are carers stretched, and is it improving after a service change? Never named individuals.
- **Employer view:** the same pattern for working carers, opt-in and aggregate only.

## 5. Evaluation (how we would know it works)

| Measure | Hackathon (synthetic) | Pilot |
|---|---|---|
| Safety-flag recall on labelled cases | Report on the 30-note evaluation set (add a tier label to each) | Clinical review of every miss |
| Tier agreement with rules applied by hand | Report | n/a |
| Alert burden (share of weeks in amber 2 or red) | Report on the synthetic population | Monitor for alert fatigue |
| Calibration against validated burden (ZBI-7 or ZBI-12) | Not possible without real data | Primary validity check |
| Acceptability and trust | n/a | Interviews and surveys alongside any trial, as in the eRAPID mixed-methods design |
| Outcome | n/a | Change in carer burden and time to a carer's assessment; use ITS or DiD (see [methods](../05-research/population-analytics-methods.md)) |

## 6. Hackathon scope

| Tier | Item |
|---|---|
| P0 | Four-colour tier computed by rules from the extracted fields, with the explanation panel (part of F3) |
| P1 | Tier-over-time chart; mocked opt-in "tell my contact" step; council view showing tier shares with suppression |
| P2 | Baseline-relative scoring; real notification |

## 7. Risks

| Risk | Mitigation |
|---|---|
| The tiering looks like clinical triage and drifts toward medical-device territory | Keep the intended purpose as wellbeing support and signposting; legal and clinical-safety review before pilots (see [regulatory doc](../06-governance/regulatory-and-clinical-safety.md)); add a new hazard to the hazard log |
| Missed safety flag | Fail-safe rule; recall target; clinical review |
| Alert fatigue | Track alert burden; tune thresholds with carers' centre staff |
| Carer feels surveilled | Notification only to a chosen contact, opt-in, visible in the privacy panel |
| Thresholds are arbitrary | Treat as hypotheses; calibrate in a pilot; document and version them |
| Evidence is from another population | Say so in the pitch; pilot before claiming effect |

## 8. Open questions

1. Who reviews the thresholds before a pilot: a clinician, a carers' centre manager, both [U]?
2. Does the opt-in contact need to be a professional, or can it be a friend or relative [U]?
3. What are the right crisis resources to show by nation (England, Scotland, Wales, Northern Ireland)? Verify at primary sources before use [U].
