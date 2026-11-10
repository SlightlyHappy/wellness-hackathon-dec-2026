# Privacy and Data Protection

**Not legal advice.** This is a planning document by non-lawyers. Have a UK data-protection solicitor or DPO review before any real-data pilot. Items tagged [M] are from background knowledge and need legal confirmation.

## 1. Hackathon position

- **Synthetic data and consenting team members only.** No real carers, no real employees, no scraped data, no real health data.
- Any LLM/ASR provider used receives only synthetic or team-generated content.
- Do not connect real company calendars. If a connector is demonstrated, use a personal test account of a consenting teammate with no sensitive events, and delete afterwards.

## 2. Why this is high-risk processing

| Factor | Carewell | Burnout Radar |
|---|---|---|
| Special category data (health) | Yes: care logs describe health of carer and cared-for person | Potentially (wellbeing/exhaustion self-report; inferred stress) [M] |
| Data about third parties | Yes: cared-for person who has not consented | Colleagues appear as attendee counts only |
| Vulnerable data subjects | Yes: carers under strain; cared-for adults who may lack capacity | Power imbalance employer-employee |
| Innovative tech / AI | Yes | Yes |
| Systematic monitoring | Moderate | Yes (calendar metadata) |
| Large scale | Potentially | Potentially |

Result: **a Data Protection Impact Assessment (DPIA) is required** before processing [M: UK GDPR Art. 35]. ICO guidance says employers should consider a DPIA for monitoring likely to be high risk and, if they skip one, document why; it also advises consulting workers and involving them in the DPIA [V-2nd].

## 3. Roles (controller / processor)

| Scenario | Likely roles [A] | Notes |
|---|---|---|
| Carewell consumer use | We are controller for carer's account data | Cared-for person's data is minimal and indirect |
| Carewell sold to council | Council controller for its service use; we processor; or joint controllers for the analytics layer | Needs data-sharing agreement (DSA) |
| Burnout Radar | Employee-facing app: we are controller for the private plane; employer is controller for organisational analytics from aggregates | Aggregates intended to be non-personal after DP; document the anonymisation assessment |
| LLM/ASR providers | Sub-processors | Zero-retention terms, UK/EU region, DPA, no training on data |

Do not claim "anonymous" lightly. Treat released aggregates as potentially personal data until the anonymisation assessment (motivated intruder test style [M: ICO anonymisation guidance]) is done.

## 4. Lawful basis (starting analysis [M], to be confirmed by counsel)

| Processing | Candidate basis | Special-category condition | Notes |
|---|---|---|---|
| Carer's private log | Contract (provide the service) or consent | Explicit consent (Art. 9(2)(a)) | Consent is easier to defend for a consumer app than in employment |
| Contribution to area statistics | Consent (separate, granular) | Explicit consent; or research/statistics condition with safeguards | Separate toggle; revocable |
| Employee wellbeing coaching via employer | **Consent is difficult to rely on in employment because of power imbalance, but the ICO notes an exception for entirely voluntary wellbeing initiatives** [V-2nd] | Explicit consent | Participation must be genuinely voluntary with no detriment for declining |
| Employer aggregate analytics | Legitimate interests (employer) over aggregated, non-identifying outputs | Likely not special category if properly anonymised | Needs anonymisation assessment |
| Safeguarding flags | Vital interests / legitimate interests with clear policy | Depends | Escalation policy needed (clinical safety) |

## 5. Principles applied

| Principle | Implementation |
|---|---|
| Lawfulness, fairness, transparency | Plain-English privacy notice at point of use; data inventory page generated from code ([burnout architecture](../04-burnout/architecture.md) §3) |
| Purpose limitation | Purposes as separate consents; purpose checked at query time |
| Data minimisation | Calendar metadata only; coarse categories for cared-for person; delete audio after transcription by default |
| Accuracy | User can edit all extracted fields; correction history |
| Storage limitation | Default retention: raw audio 0 days (delete after transcription); transcripts 30 days or delete-on-extract (user choice); structured events until deletion; analytics aggregates per DSA |
| Integrity and confidentiality | Encryption, RLS, key separation, audit log |
| Accountability | DPIA, ROPA (records of processing), DPO/lead, training, vendor due diligence |
| Privacy by design and default (Art. 25) | Private-by-default; k-threshold; DP; fail-closed |

## 6. Data subject rights

| Right | How supported |
|---|---|
| Information | Privacy notice; in-product "what happens to my data" |
| Access | Export all data (JSON and readable PDF) |
| Rectification | Edit extracted fields |
| Erasure | One-click delete; cascade to analytics at next cycle; tombstones prevent re-inclusion |
| Restriction | Pause switch |
| Portability | JSON export; FHIR export roadmap [M] |
| Object | Withdraw from analytics purposes without losing the private service |
| Automated decision-making (Art. 22) | No solely automated decisions with legal/similar effects. Eligibility screener outputs information; humans at the administering body decide. Document this stance [M] |

## 7. Employment-specific controls (Burnout Radar)

1. Joint communication with employee representatives before launch; share the DPIA summary.
2. Governance dashboard visible to staff reps (what is collected, group sizes, org query log).
3. Contractual prohibitions: employer must not use outputs for individual performance, disciplinary, redundancy or promotion decisions; no attempts to re-identify; breach is material.
4. Technical prohibition: no individual endpoint exists.
5. Non-participation carries no detriment; employer cannot see who participates (participation only counted in aggregate above k).
6. Annual independent audit of privacy engine.

## 8. International transfers and processors

- Prefer UK/EU regions. If a non-UK provider is used, use an approved transfer mechanism (IDTA or UK Addendum, or adequacy regulations) [M].
- Sub-processor list published; notice of changes.
- Provider terms must prohibit training on customer data and require deletion; verify zero-data-retention availability for LLM and ASR endpoints [U].

## 9. Security measures (summary)

Encryption in transit (TLS 1.2+) and at rest; per-tenant keys for analytics; RLS for all user data; least-privilege IAM; secrets in a managed store; dependency scanning; SAST/DAST in CI; penetration test before pilot; incident response plan with 72-hour breach notification to ICO where required [M]; staff vetting; logging without PII.

## 10. DPIA outline (to complete before any real data)

1. Description of processing: purposes, data, flows (architecture docs).
2. Necessity and proportionality: why this data; alternatives considered.
3. Consultation: carers, employees, reps, DPO, clinical safety.
4. Risk identification: surveillance chilling effect, re-identification, discrimination, misuse by employer, breach, mission creep, incorrect eligibility information, over-reliance on AI, safeguarding failures.
5. Mitigations: from §5 to §9.
6. Residual risk and sign-off; ICO prior consultation if high residual risk [M].
7. Review cycle: every 6 months and on material change.

## 11. Special topics

**Cared-for person's data.** They have not joined the service. Collect only what the carer volunteers; store coarse categories; never build profiles of the cared-for person; do not share with employers; enable carers to delete. If the cared-for person lacks capacity, consider capacity-related legal frameworks (Mental Capacity Act) [M] and ensure the product does not make decisions on their behalf.

**Children.** The product targets adults. Young carers under 18 have separate legal routes [V-2nd]. Age gate; do not market to under-18s; if a minor appears, show child-appropriate signposting.

**Voice data.** Voice recordings are personal data and can identify; biometric use is not intended. Do not create voiceprints. Delete audio after transcription by default.

## 12. Open legal questions [U]

1. Controller/processor allocation per deployment.
2. Whether DP-protected aggregates count as anonymous under UK law and ICO guidance.
3. Impact of the Data (Use and Access) Act 2025 on automated decision-making and research provisions [M].
4. Is employer analytics from calendar metadata "monitoring workers" under ICO's definition? Assume yes; apply the guidance.
5. Cross-border LLM processing terms.
