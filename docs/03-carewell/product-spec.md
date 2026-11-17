# Carewell: Product Specification

Version 0.1 (planning). Codename. Final name TBD.

## 1. Problem

Unpaid carers look after a family member or friend who cannot manage alone. They are mostly invisible to the systems that should support them.

| Fact | Value | Tag |
|---|---|---|
| Unpaid carers in England and Wales, Census 2021 | about 5.0M (about 4.7M England, about 310k Wales); down from about 5.8M in 2011 | [V] |
| Share of population providing care | 8.9% England; 10.5% Wales | [V] |
| Carers with a long-term condition | 72% (GP Patient Survey 2025) vs 61% of non-carers | [V-2nd] |
| Carers overwhelmed often or always | 57% (State of Caring survey; fieldwork year disputed between sources) | [V-2nd] |
| Carers rating own mental health bad or very bad | 35%, up from 27% | [V-2nd] |
| Carers reporting rising caring hours | about half | [V-2nd] |
| Value of unpaid care, England and Wales | about £162bn a year (£445m a day) | [V-2nd] |

Core failure: support depends on the carer recognising themselves as a carer, finding a fragmented system, and filling in forms while exhausted. Crisis (carer breakdown, hospital admission, leaving work) is how most organisations find out.

## 2. Users and jobs to be done

| User | Job to be done | Success looks like |
|---|---|---|
| **Primary carer** (18 to 80+) | "Keep track of what is happening, stay well enough to keep going, and get the help I'm entitled to without paperwork pain" | Less time on admin; earlier help; sustained wellbeing |
| **Working carer** | "Keep my job and my sanity" | Uses flexible working / carer's leave; fewer unplanned absences |
| **Professional** (GP, social worker, carers' centre worker) | "See a concise, accurate picture of the carer and cared-for person's situation" | Better-prepared appointments |
| **Commissioner** (council, ICB) | "Know where carers are struggling and what works" | Evidence-based allocation; fewer crises |
| **Employer** (HR, OH) | "Support carers in the workforce and measure it" | Retention; lower absence; compliance with carer's-leave rights |

## 3. Value proposition

1. **Effortless capture.** Speak or type a note, any time. No forms.
2. **Structured, shareable log.** Meds, mood, incidents, appointments, sleep, own wellbeing. Exportable to GP or social worker with the carer's consent.
3. **Carer-strain early warning.** Transparent indicator based on validated constructs, with plain-English reasons, not a black box.
4. **Entitlements and support finder.** Rule-based eligibility screening grounded in a curated UK knowledge base, with the reason for each suggestion, and pre-filled requests.
5. **Population insight (for organisations).** Aggregated, privacy-protected, statistically sound. Never an individual.

## 4. Scope

### 4.1 MVP for the hackathon (P0/P1)

| ID | Feature | Detail | Priority |
|---|---|---|---|
| F1 | Voice or text capture | Record or type; ASR transcription; language auto-detect (English first) | P0 |
| F2 | Structured care log | LLM extraction into a fixed schema (below); each field has confidence and source span; user can edit | P0 |
| F3 | Strain indicator | Transparent score from a small set of drivers; shows contributing factors and uncertainty; framed as "load", not a clinical state | P0 |
| F4 | Support finder | Deterministic eligibility rules plus retrieval over curated KB; shows "why suggested" and official link; never claims entitlement | P0 |
| F5 | Pre-filled request | Draft carer's-assessment request to local council; user reviews and sends themselves | P1 |
| F6 | Council aggregate view | Area-level carer-load map and service-gap panel from synthetic data; suppression of small cells | P0 |
| F7 | Employer aggregate view | Workforce carer-load and policy levers; same privacy engine | P1 |
| F8 | Privacy proof | Drill-down below minimum group size refused with explanation | P1 |
| F9 | Evaluation panel | Extraction accuracy and calibration from the held-out synthetic set | P1 |
| F10 | Carer triage traffic light | Rules (not the LLM) assign a green, amber or red tier from the extracted fields; each tier gives tailored next steps; red shows crisis resources and, only if the carer opted in, alerts a named contact. Pattern borrowed from the Leeds eRAPID programme. See [triage design](triage-traffic-light.md) | P0 (tier and explanation), P1 (history chart, council tier shares) |
| F11 | Care-setting handover pack (L12) | One-page structured summary from the carer's own log for admission, discharge or a new GP, with consent; every line cites a source entry. See [Leeds brainstorm](../02-ideas/leeds-msc-brainstorm.md) | R1 (P2 stretch on the hackathon day) |
| F12 | Carer-inclusive economic evidence module (L11) | Aggregate, consented carer time and carer outcomes give commissioners cost scenarios from a health and social care or societal perspective; the report checker (L14) reviews every report; causal claims go through the DAG engine | R1 |
| F13 | Carer-strain forecasting (L13) | Predict crisis events from tier history to prioritise human support. Needs real outcome data, ethics approval, TRIPOD-style reporting, external validation, fairness analysis | R3 |

Project architecture, development plan and design language: [carewell/](../../carewell/README.md).

### 4.2 Post-hackathon roadmap

- Multi-language and low-literacy support; WhatsApp or SMS channel.
- Proxy view for the cared-for person's care plan (with consent).
- Respite planning and rota negotiation with family.
- Integrations (GP systems via standards, employers' HR systems for leave data) under DTAC.
- Micro-randomised trials to optimise nudges ([methods](../05-research/population-analytics-methods.md)).

### 4.3 Out of scope

Diagnosis; medication advice; crisis counselling replacement; legal or benefits *advice* (we give information and signposting); anything touching the cared-for person's clinical decision-making.

## 5. Core data schema (care log extraction)

Strict JSON schema; model output validated; invalid output rejected and retried once.

```json
{
  "note_id": "uuid",
  "captured_at": "ISO-8601",
  "source": "voice|text",
  "events": [
    {
      "type": "medication|mobility|behaviour|appointment|incident|meal|sleep_carer|sleep_cared_for|admin|other",
      "summary": "string (<=140 chars, carer's words preserved where possible)",
      "time_reference": "string|null",
      "severity": "none|low|moderate|high|unknown",
      "evidence_span": [start_char, end_char],
      "confidence": 0.0
    }
  ],
  "carer_load": {
    "hours_slept_last_night": "number|null",
    "unplanned_work_impact": "none|late|missed_hours|missed_shift|unknown",
    "isolation_mentions": "boolean",
    "financial_strain_mentions": "boolean",
    "help_requested_or_wanted": ["string"]
  },
  "safety_flags": [
    { "type": "carer_crisis_language|cared_for_risk|safeguarding", "evidence_span": [0,0] }
  ]
}
```

`safety_flags` do not trigger automated interventions beyond showing crisis resources and a prompt to contact a professional. See [clinical safety](../06-governance/regulatory-and-clinical-safety.md).

## 6. Carer-strain indicator: design

Goal: a transparent, defensible "load" signal, not a diagnosis.

- **Constructs** drawn from validated caregiver measures (Zarit Burden Interview and its short forms [V-2nd]; Carer Strain Index [M]; AC-QoL and CarerQol [M]). Items are **not** reproduced without licence checks; use our own wording to elicit the *constructs* and calibrate against the validated instruments in a pilot ([measurement framework](../04-burnout/measurement-framework.md), [validation plan](../05-research/evaluation-and-validation-plan.md)).
- **Drivers (weekly):** sleep disruption; unplanned work impact; time since last break; help-seeking language; social isolation; financial strain; incident count in cared-for person.
- **Model (hackathon):** ordinal model with fixed, documented weights (a clear baseline); show each driver's contribution; confidence band from bootstrap or Bayesian credible interval on synthetic calibration.
- **Output language:** "Your load this week looks higher than your usual", not "you are burnt out". Actions offered are about support, not labels.
- **From score to action:** the load signal feeds the four-tier traffic light in [triage-traffic-light.md](triage-traffic-light.md) (F10). The indicator is a **measurement**, not a causal model; do not explain its weights as causes (Table 2 fallacy).
- **Calibration target (pilot):** agreement with short-form Zarit (ZBI-7/ZBI-12 families have the strongest support in the literature we found [V-2nd]); report AUC with caveats, not accuracy.

## 7. Support finder: design

Two-stage, to avoid hallucinated entitlements.

1. **Deterministic screener.** Encoded rules (e.g., age, caring hours, earnings, cared-for person's qualifying benefit, nation of residence). Output: eligible / possibly eligible / not eligible / cannot tell, with the rule ids that fired.
2. **Retrieval-grounded explanation.** The LLM may only explain and cite passages retrieved from the curated [KB](uk-support-knowledge-base.md). If no passage supports a claim, the claim is dropped.

Always display: "This is information, not advice or a decision. The decision is made by the organisation that administers the benefit or service."

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Accessibility | WCAG 2.2 AA target; plain English (reading age about 9 to 11 for outputs); voice and text; large touch targets; screen-reader tested for main path |
| Latency | Voice note to log < 10 s p95 on demo path |
| Availability | Hackathon: best effort plus offline fallback. Production target 99.9% |
| Privacy | UK GDPR by design. See [privacy doc](../06-governance/privacy-and-data-protection.md) |
| Security | Encryption in transit and at rest; row-level security; audit log; secrets management |
| Explainability | Every inference shows reason and source |
| Safety | Crisis resources always visible; no unsupervised high-stakes outputs |
| Localisation | England first; rules parameterised by nation (Scotland differs for some benefits [V-2nd]) |

## 9. Success metrics

| Level | Metric | Hackathon | Pilot (target-setting only [A]) |
|---|---|---|---|
| Product | Voice note to log time; edit rate of extracted fields | measured on synthetic eval set | edit rate < 20% on core fields |
| Quality | Extraction F1 per event type; calibration of confidence | reported | stratified by accent and language |
| Safety | Safety-flag recall on labelled synthetic cases | reported | clinical review |
| Outcome (carer) | Change in validated wellbeing/burden score at 12 weeks | not measured today | primary outcome |
| Outcome (system) | Time to carer's assessment; unplanned work absence; crisis presentations | not measured today | via ITS/DiD ([methods](../05-research/population-analytics-methods.md)) |

## 10. Risks (product)

| Risk | Mitigation |
|---|---|
| Overreach into medical advice | Intended-purpose statement; copy review; no clinical outputs |
| Hallucinated entitlements | Rules-first screener; retrieval grounding; dropped unsupported claims |
| Carer distrust ("who sees this?") | Default private; explicit sharing prompts; plain-English privacy summary |
| Exhausted users abandon | Voice-first; zero-form capture; weekly digest not daily nagging |
| Digital exclusion | Phone/WhatsApp roadmap; partner with carers' centres |
