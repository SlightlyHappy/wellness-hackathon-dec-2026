# Ethics and Responsible AI

## 1. Ethical stance in one paragraph

We build tools that help vulnerable or overloaded people while giving organisations insight into *systems*, not people. We refuse to build tools that make it easier to monitor, rank or penalise individuals. When an ethical consideration conflicts with a feature, the feature loses.

## 2. Principles and how they bind the product

| Principle | Meaning | Binding mechanism |
|---|---|---|
| **Autonomy** | Users control their data and participation | Private by default; granular consent; deletion; no detriment for declining |
| **Non-maleficence** | Avoid harm, including from false reassurance and surveillance | Hazard log; red-line vocabulary; no individual scores to employers |
| **Beneficence** | Real benefit to users first | Individual layer must be useful on its own |
| **Justice / equity** | Works for people regardless of accent, age, language, working pattern, disability | Subgroup evaluation; DIF testing; user-declared working hours; alternative channels |
| **Transparency** | Users and representatives can see what is collected and why | Data inventory generated from code; governance dashboard; reasons for every suggestion |
| **Accountability** | Someone is answerable | Named safety officer and DPO; audit logs; incident process |

## 3. Specific ethical risks and responses

### 3.1 Workplace surveillance and chilling effects
- Risk: even aggregate analytics can feel like surveillance and may cause stress. The ICO notes that excessive monitoring can undermine privacy and mental wellbeing [V-2nd].
- Response: voluntary participation; co-design with staff; visible governance; limit data; independent audits; right to leave without detriment; annual transparency report.

### 3.2 Employer misuse and re-identification
- Risk: HR combines dashboards with rosters to infer individuals.
- Response: k floor; differential privacy; complementary suppression; budget; contractual ban and termination rights; audit log accessible to representatives.

### 3.3 Emotion and affect inference
- We do **not** infer emotions from voice tone, facial expression or biometrics. Reasons: weak scientific validity, bias risk, legal restrictions (e.g., the EU AI Act prohibits emotion recognition in workplaces and education except for medical or safety reasons [M: verify Art. 5(1)(f)]).
- Voice is used only to transcribe what the person says.

### 3.4 Algorithmic fairness
- Risk: ASR performs worse for some accents; LLM extraction misreads dialect or cultural expressions of distress; "load" indicators penalise part-time or night-shift patterns.
- Response: stratified evaluation (accent, age, first language, gender) with published results; error-rate thresholds before release; human-editable outputs; user-declared working hours; DIF analyses ([measurement framework](../04-burnout/measurement-framework.md) §8).
- Avoid proxy labels such as "service use" as stand-ins for "need" [M: Obermeyer et al. 2019].

### 3.5 Informed consent and capacity
- Consent screens in plain English; short; tested with real users (reading age target about 9 to 11 for UI text).
- For carers under stress, avoid dark patterns; do not make consent a condition of getting basic value.
- Cared-for person: minimal data, no profiling, special care if capacity is lacking.

### 3.6 Dependence and over-reliance
- The tool should not replace human contact. Always surface human support (carers' centres, GP, helplines). Do not simulate friendship or therapy.

### 3.7 Commercial incentives
- Risk: engagement metrics encourage manipulation.
- Response: success measured by outcomes (reduced strain, faster access) not time-in-app; no advertising; no sale of personal data; commitments in terms and privacy notice.

### 3.8 Research ethics
- If we publish findings or run trials: independent ethics review; participant information and consent; benefit sharing (feed results back to participants and carers' organisations); pre-registration.

## 4. Responsible AI practices for the LLM components

| Practice | Implementation |
|---|---|
| Constrain outputs | JSON schema; refusal templates; no free-form advice in medical or legal areas |
| Ground in sources | Retrieval from curated KB; citation check; drop unsupported sentences |
| Human in the loop | Editable extractions; professional review in pilot for safety flags |
| Evaluate | Held-out sets, red-team prompts, stratified metrics, regression tests per model/prompt change |
| Red-teaming | Adversarial prompts (jailbreaks, requests for medication doses, self-harm content, attempts to extract other users' data) |
| Monitoring | Log metadata (not content) for latency, validity and refusal rates |
| Documentation | Model card per component and datasheet per dataset [M: Mitchell et al. 2019; Gebru et al. 2021] |
| Provenance | Record model, prompt and KB versions per output |
| Fail-safe | Fail closed on privacy; fail to manual entry on extraction errors |

## 5. Accessibility and inclusion

- WCAG 2.2 AA; keyboard, screen-reader, captioned audio; adjustable text; dark mode.
- Low-literacy and plain-English content; multi-language roadmap prioritised from Census language data [U].
- Non-voice paths for people who cannot or will not speak.
- Consider neurodivergent users and carers with their own disabilities (72% of carers report a long-term condition [V-2nd]): flexible pacing, no timed tasks.
- Co-design with carers and employee representatives before launch.

## 6. Equity analysis checklist (before any release)

- [ ] ASR word error rate by accent group and age band
- [ ] Extraction F1 by group
- [ ] Strain indicator calibration by group
- [ ] Eligibility engine tested for all nations and edge cases
- [ ] UI tested with assistive tech
- [ ] Group-size thresholds checked for disproportionate suppression of small minority groups (a risk: privacy rules can hide exactly the groups we most need to see). Consider pooled multi-period reporting and secure research access for equity analysis.
- [ ] Review of language for stigma and blame

## 7. Governance

| Body | Role | Cadence |
|---|---|---|
| Product owner | Ensures ethics requirements are in backlog | Continuous |
| Clinical safety officer | Hazard log, safety case | Each release |
| DPO / privacy lead | DPIA, rights requests | Quarterly review |
| Advisory panel (carers, employee reps, clinician, ethicist, statistician) | Challenge function | Quarterly |
| External audit | Privacy engine; fairness | Annual |
| Whistleblowing channel | Staff can raise concerns | Always |

## 8. Pitch-ready ethical answers

- "Who sees my data?" Only you, unless you choose to share. Organisations see statistics about groups of at least ten people, with mathematical noise added.
- "Can my boss see I'm struggling?" No. There is no screen anywhere in the product that shows an individual to an employer.
- "Are you reading my emails or messages?" No. Calendar times and counts only, never titles or content, and only if you connect it.
- "Is this a diagnosis?" No. It shows how your load compares with your own usual and points to support.
- "What if the AI is wrong?" You can edit anything; rules decide entitlements; we show our sources and our uncertainty.
