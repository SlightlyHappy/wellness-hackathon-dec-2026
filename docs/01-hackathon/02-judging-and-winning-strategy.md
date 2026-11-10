# 02. Judging and Winning Strategy

## 1. What the judges probably score [A]

Official rubric unknown [U]. Working hypothesis from the theme ("measurably improve") and past Encode criteria (see [event brief](01-event-brief.md)):

| Criterion | Hypothesised weight [A] | What earns points | Our lever |
|---|---|---|---|
| Impact and "measurably" | 25% | A named population, a quantified problem, an outcome we can measure, a validation plan | Verified stats; outcome metrics; evaluation plan |
| Technical depth | 25% | Something that is not "LLM wrapper"; real modelling, sound architecture, working integration | Structured extraction with evals; aggregation and privacy engine; statistical layer |
| Product and usability | 20% | Clear user, smooth flow, works live | Single golden-path demo; accessibility; low-friction input (voice) |
| Business viability / startup potential | 20% | Named buyer, willingness to pay, pricing logic, route to market | [Business model](../07-business/business-model.md) |
| Creativity / originality | 10% | A non-obvious insight | Working-carer / dual-sided angle; privacy-as-architecture |

Adjust weights once the real rubric is known.

## 2. Positioning: what makes us different from 90% of entries

Most entries will be: chat-based wellness coach; journaling app; meditation or sleep tracker with an LLM summary. They will compete on the Mind and Body tracks.

Our differentiators:

1. **We pick the Care track** (carers are explicitly in the brief) with less competition.
2. **Two-sided, institutional buyer.** We sell to organisations who pay to avoid costly outcomes, not to stressed individuals.
3. **Science and policy layer.** Anonymised population insight with stated methods (multilevel models, interrupted time series, difference-in-differences). Few hackathon teams talk about causal evaluation. See [population analytics methods](../05-research/population-analytics-methods.md).
4. **Privacy as a feature and an architecture.** Minimum group size, differential privacy on releases, no individual data to employers. Directly answers the obvious judge question: "isn't this creepy for employees?"
5. **Honest measurement.** We show uncertainty and what we do *not* claim. Judges with domain knowledge reward this.

## 3. The 3-minute pitch (structure)

Time-box strictly. Demos are at 17:00; the exact slot length is unknown [U]. Prepare a **3-minute** and a **90-second** cut.

| Time | Beat | Content |
|---|---|---|
| 0:00 to 0:25 | **Hook / problem** | One human story. Then the number: about 5.0M unpaid carers in England and Wales [V]; 72% of carers have a long-term condition vs 61% of non-carers [V-2nd]; 2.8M people juggle work and care (Census 2021, via Carers UK) [V-2nd]. |
| 0:25 to 0:45 | **Why now / why it fails today** | Carers fall between services; employers and councils find out at crisis point (resignation, hospital admission). Work-related stress, depression or anxiety: 22.1M working days lost in GB in 2024/25 [V-2nd]. |
| 0:45 to 1:55 | **Live demo (golden path)** | See section 4. |
| 1:55 to 2:25 | **How it works and why it is credible** | One architecture slide: private core, aggregate layer, privacy guardrails, validated instruments, method for policy insight. |
| 2:25 to 2:50 | **Business** | Buyer, price logic, ROI framing. Deloitte: employers get £4.70 per £1 invested in mental-health support (2024) [V-2nd]. |
| 2:50 to 3:00 | **Ask / close** | Pilot with one council and one employer; what we need. |

## 4. The golden-path demo (design for failure)

Rules for hackathon demos: one path, rehearsed ten times, offline fallback, no live typing.

**Demo A: Carewell**
1. Press record. Speak a realistic 30-second voice note: "Mum refused her tablets again, I haven't slept properly since Tuesday, I've missed two shifts' worth of hours and I don't know if I can ask the council for help."
2. Within seconds: (a) structured care log (medication adherence event, sleep disruption, work impact); (b) carer strain indicator with a plain-English *explanation* and uncertainty; (c) "You may be able to get these" panel (carer's assessment under the Care Act, Carer's Allowance eligibility check, Carer's Leave), each with the reason it was suggested and a link; (d) pre-filled carer's-assessment request.
3. Switch to **Council view**: anonymised heatmap of carer strain by area with minimum-cell suppression, and a "predicted crisis-risk caseload" list showing only consented, flagged carers.

**Demo B: Burnout Radar**
1. Employee view (private): weekly digest "Your meeting load was 38% above your baseline; your after-hours work rose on 3 days. Here is one change worth testing."
2. HR view: team-level load index across 12 teams; teams below the minimum group size are visibly suppressed; a "levers" panel (meeting density, after-hours, focus-time) with an estimated effect size and confidence interval; mapped to the six HSE stress-risk areas.
3. Show the **privacy proof**: attempt to drill into a small team and get "insufficient group size".

**Unified demo** (recommended): a working carer's voice note (Carewell) feeds a private signal; the employer sees only "carers in your workforce: estimated N, average weekly care-hours bracket, and policy levers (flexible hours, carer's leave uptake)", with the same privacy guard.

**Fallbacks:** pre-recorded screen capture (MP4) on the desktop; seeded synthetic dataset loaded offline; mobile hotspot; a second laptop with the same build.

## 5. Questions judges will ask: prepare answers

| Likely question | Strong answer (summary) | Detail doc |
|---|---|---|
| Isn't this surveillance? | Individual data never reaches the employer; aggregates only above a minimum group size with noise; voluntary participation; works council / staff consultation built in. | [privacy](../06-governance/privacy-and-data-protection.md) |
| Is this a medical device? | Intended purpose is general wellbeing support and information, not diagnosis or treatment. MHRA treats general wellbeing tracking as generally not a medical purpose [V-2nd]. Intended-purpose statement is controlled. | [regulatory](../06-governance/regulatory-and-clinical-safety.md) |
| How do you know it works? | Validated instruments, a pre-registered evaluation plan, an ITS/DiD design for rollout. Today we show measurement validity; efficacy comes from a pilot. | [validation](../05-research/evaluation-and-validation-plan.md) |
| Who pays and why? | Councils: statutory duty to assess carers; crisis avoidance. Employers: legal duty to assess stress risk; cost of absence. | [business](../07-business/business-model.md) |
| What stops hallucinations? | Schema-constrained extraction, citations to a curated knowledge base, deterministic eligibility rules, human-in-the-loop for anything consequential, eval set with measured error. | [Carewell architecture](../03-carewell/architecture.md) |
| What about bias and accessibility? | Fairness audit across age, ethnicity, language; speech recognition error by accent; plain-language outputs; non-voice fallback. | [responsible AI](../06-governance/ethics-and-responsible-ai.md) |
| Why you? | Team story and the discipline shown in documentation. | n/a |

## 6. Submission pack (prepare skeletons before the day, fill on the day)

- Public repo README (problem, solution, architecture diagram, how to run, limitations).
- 60 to 90 second demo video (record at 15:30 as insurance).
- 8 to 10 slide deck (template prepared now; fill figures from the [facts register](../08-reference/facts-and-figures.md)).
- One-page "science and safety" sheet (instruments, privacy, regulatory stance).
- Unknown submission portal [U]: check at kick-off.

## 7. Anti-patterns to avoid

- Claiming efficacy we have not measured.
- Showing real personal data.
- Feature sprawl. Better one flawless path than five half-working.
- Using the words "diagnose", "detect depression", "predict suicide", or similar. Banned in the deck, UI and speech.
- Spending the last hour on new features instead of rehearsal.
