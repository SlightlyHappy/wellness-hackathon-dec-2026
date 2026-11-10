# Regulatory Position and Clinical Safety

**Not legal or regulatory advice.** Plan for a specialist regulatory consultant review before any real-user deployment. Tags as per [README](../../README.md).

## 1. Is it a medical device? The intended-purpose approach

The MHRA's view, as summarised by legal commentators, is that whether software is a medical device depends on the **intended purpose the manufacturer states** in its labelling, instructions and promotion [V-2nd]. Monitoring general fitness, general health and general wellbeing is generally not considered a medical purpose [V-2nd]. A disclaimer does not override a medical purpose [V-2nd]. MHRA published guidance on digital mental health technologies in 2025 on qualification and classification [V-2nd].

### Our stance

| Product | Intended purpose statement (draft) | Why it should sit outside device regulation | Watch-outs |
|---|---|---|---|
| Carewell | "Helps unpaid carers keep a personal record of their caring day, understand how their own load is changing, and find information about support they may be entitled to." | Record-keeping, general wellbeing monitoring and information signposting | A "strain indicator" must not diagnose, predict a medical condition, or recommend treatment. No thresholds like "probable depression". Do not claim to prevent or treat illness |
| Burnout Radar | "Helps employees reflect on their workload patterns and helps organisations understand work-design factors associated with stress." | General wellbeing and organisational analytics; ICD-11 treats burn-out as an occupational phenomenon, not a medical condition [V] | Avoid clinical constructs (PHQ-9, GAD-7); avoid "detect", "diagnose", "screen for" language |

### Red-line vocabulary (do not use in product, marketing or pitch)

diagnose, detect depression/anxiety/PTSD, screen for mental illness, treat, therapy (as a claim), clinical-grade, medical-grade, predict suicide/self-harm, risk of illness, patient (use "carer", "user").

### Triggers that would change the answer

| Change | Consequence |
|---|---|
| Output labelled as a clinical risk score or used to triage care | May become Software as a Medical Device; classification and UKCA/CE route required |
| Integration with clinical records that drives clinical decisions | Clinical safety standards and potential device status |
| Claims about reducing hospital admissions in marketing | Evidence and claims substantiation; potential device implication |
| Adding therapeutic content (CBT-style programmes) | Digital mental health technology guidance applies |

Re-assess intended purpose at every product change. Keep a versioned **Intended Purpose and Claims Register**.

## 2. NHS and care-system assurance (needed to sell to NHS or councils)

| Requirement | What it is | Our plan |
|---|---|---|
| **DTAC** (Digital Technology Assessment Criteria) | Buyer-facing framework with five domains: clinical safety, data protection, technical security, interoperability, usability and accessibility [V-2nd] | Build DTAC evidence pack in parallel with product. Check the current DTAC version on NHS England's site (a vendor guide claimed a 2026 revision, unverified) [U] |
| **DCB0129** (manufacturer) | Clinical risk management for health IT manufacturers: Clinical Safety Officer, hazard log, safety case report, incident log [V-2nd] | Needed if the product is used by NHS organisations in health/care settings; appoint a CSO; maintain hazard log from day one |
| **DCB0160** (deploying organisation) | Deploying organisations' obligations | Buyer's responsibility; we supply evidence |
| Standards review | NHS England is reviewing DCB0129/DCB0160 [V-2nd] | Track updates |
| **DSPT** (Data Security and Protection Toolkit) | Annual self-assessment for those with NHS data access [M] | Required before accessing NHS data |
| Cyber Essentials Plus / ISO 27001 | Security assurance | Roadmap |
| Accessibility | WCAG 2.2 AA | Required in DTAC usability domain; build in |

Whether DCB0129 applies to a non-clinical carer app sold to a council (social care) should be confirmed with NHS England guidance and the buyer's clinical safety officer [U]. Doing the hazard analysis anyway is cheap insurance and a strong signal to buyers.

## 3. Clinical safety: hazard analysis (starter hazard log)

Severity 1 (minor) to 5 (catastrophic). Likelihood 1 (rare) to 5 (frequent). Scores are illustrative [A], to be reviewed by a clinical safety officer.

| ID | Hazard | Cause | Harm | Sev | Lik | Controls | Residual |
|---|---|---|---|---|---|---|---|
| H1 | Carer in crisis language not recognised | ASR error; model miss | Delayed help | 5 | 2 | Keyword rules + classifier; recall-first; crisis resources always visible; disclaimers; no reliance claims | Medium |
| H2 | False reassurance from low strain indicator | Model underestimates | Carer delays seeking help | 3 | 3 | Wording "compared with your usual"; always show how to seek help; do not call it healthy | Low-Med |
| H3 | Incorrect eligibility information | Stale KB; rule bug | Lost entitlements; wasted effort | 3 | 3 | Rules-first; KB review dates; citations; "confirm with the administering body" | Low |
| H4 | Hallucinated claim in support text | LLM | Misleading advice | 3 | 2 | Citation checker; drop unsupported | Low |
| H5 | Medication or care instruction generated | LLM overreach | Harm to cared-for person | 5 | 1 | Hard guardrails: no medication advice; refusal template; tests | Low |
| H6 | Safeguarding concern about cared-for person missed | Model miss | Harm to vulnerable adult | 5 | 2 | Safeguarding phrase rules; escalate message to contact local adult safeguarding or 999 if immediate danger; human review in pilot | Medium |
| H7 | Data breach exposing health details | Security failure | Distress; discrimination | 4 | 2 | Security controls ([privacy doc](privacy-and-data-protection.md)) | Low-Med |
| H8 | Employer infers an individual from aggregates | Small groups; differencing | Discrimination; distress | 4 | 2 | k floor, DP, complementary suppression, no individual endpoint | Low |
| H9 | Alert fatigue or app causes stress | Over-notification | Increased burden | 2 | 3 | Weekly cadence; user-controlled | Low |
| H10 | Digital exclusion | Voice/English only | Inequity | 3 | 3 | Alternative channels, language roadmap, partner with carers' centres | Medium |
| H11 | Wrong language/accent transcription changes meaning | ASR bias | Missed risks | 3 | 3 | Editable transcript; evaluation by accent; confidence flags | Medium |

## 4. Incident and escalation policy (draft)

1. **Crisis language detected:** show immediate-help panel (emergency number 999 for immediate danger; NHS 111; Samaritans; local crisis line). Log the event with timestamp (no further automatic action). In a pilot, a named human reviews flagged events within agreed time and may contact the user if they have opted in to that.
2. **Safeguarding concern:** show guidance to contact local authority adult safeguarding team or emergency services; pilot protocol with the commissioning council.
3. **Product incident (harm or near miss):** log, triage within 24 hours, root-cause, notify clinical safety officer and customers per contract; update hazard log.
4. **Data incident:** follow breach procedure; ICO notification within required timeline where applicable [M].

Verify all contact numbers and services on the day of release; they change.

## 5. Claims substantiation and advertising

- Do not claim effectiveness without evidence meeting the claim. Use "designed to" language until trial data exists.
- Any ROI statement must cite its source and be labelled illustrative if modelled.
- UK advertising rules (CAP code) for health claims [M]: check before marketing.

## 6. Regulatory roadmap

| Stage | Action |
|---|---|
| Hackathon | Intended-purpose statement in README and pitch; red-line vocabulary; no real data |
| Pre-pilot | DPIA; hazard log v1; CSO appointed; DTAC gap analysis; legal review of KB approach |
| Pilot | Safety monitoring; ethics review for evaluation; DCB0129 safety case if applicable |
| Commercial | DTAC pack; Cyber Essentials Plus; penetration test; accessibility audit; ISO 27001 plan |
| Scale | Re-assess device status as features expand; track MHRA AI/SaMD reforms [U] |
