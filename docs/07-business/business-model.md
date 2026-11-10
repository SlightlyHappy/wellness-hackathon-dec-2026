# Business Model

All prices, conversion rates and savings in this document are **hypotheses [A]** to be tested in customer interviews. Facts that are verified carry [V]/[V-2nd] tags. Do not quote [A] numbers as facts.

## 1. Customer segments and who pays

| Segment | Pain (verified context) | Budget owner | Buying trigger | Product they buy |
|---|---|---|---|---|
| **Local authorities** (adult social care) | Statutory duty to assess carers who appear to need support and to meet eligible needs [V-2nd]; crisis admissions and breakdowns are costly [A] | Director of Adult Social Services; commissioning | Carers strategy; Care Act duties; demand pressure | Carewell council licence (assessment pathway tool + area insight) |
| **NHS bodies** (ICBs, trusts, GP federations) | 72% of carers have a long-term condition vs 61% of non-carers [V-2nd] | Integrated care board commissioners; population health | Population health and prevention programmes | Carewell + insight (requires DTAC; see [regulatory](../06-governance/regulatory-and-clinical-safety.md)) |
| **Carers' charities / centres** | Need to reach carers early and show impact to funders | Service managers; fundraising | Funder reporting | Carewell as a tool for their members (low price / grant-funded) |
| **Employers** | 22.1M working days lost to work-related stress, depression or anxiety in 2024/25 [V-2nd]; Deloitte £51bn annual cost to UK employers [V-2nd]; Carer's Leave right since April 2024 [V-2nd] | HR director, occupational health, H&S | Absence/attrition cost; duty to assess stress risk; retention of working carers | Burnout Radar + working-carer module |
| **Insurers / benefits platforms** (later) | Claims and productivity | Group benefits | Wellbeing propositions | White-label |
| **Individuals** | Overwhelm | Self | Word of mouth | Free core; optional paid features (low priority) |

Primary wedge: **one council + one large employer in the same area**, because the same people (working carers) appear in both.

## 2. Value propositions by buyer

| Buyer | Value | Evidence we would show |
|---|---|---|
| Council | Earlier identification and assessment of carers; fewer crises; insight into service gaps by area; evidence for commissioning | Time to assessment, crisis events, carer burden change (ZBI), area maps |
| NHS | Prevention and better-prepared appointments; population insight | Engagement, burden trends, appointment preparation, DTAC pack |
| Employer | Lower unplanned absence and attrition among carers and others; compliance support; targeted interventions; credible evaluation | Pulse exhaustion trend, absence days, leave take-up, evaluation reports |
| Charity | Reach, reporting, outcomes data for funders | Dashboard exports |

## 3. Revenue model (hypotheses)

| Stream | Model | Illustrative price logic [A] |
|---|---|---|
| Council licence | Annual per-carer-registered or per-population bands | Set below the avoided cost of one crisis event per N carers (see break-even) |
| Employer subscription | Per employee per month (PEPM) | Benchmark against existing wellbeing/EAP spend per employee; quote only after interviews |
| Insight/evaluation services | Fixed-fee evaluation packages (ITS/DiD reports) | Cost-plus; builds credibility |
| Grants and innovation funding | Non-dilutive | Innovate UK, NIHR and charity innovation funds [M]; confirm current calls |
| Data/research licence (later, strictly privacy-preserving) | Approved queries to researchers/policy bodies | Only with ethics approval and consent; never individual-level |

Avoid advertising and sale of personal data (see [ethics](../06-governance/ethics-and-responsible-ai.md)).

## 4. Break-even logic (formulas, not claims)

**Council.** Let:
- `C` = annual price per active carer
- `p0` = baseline annual probability of a costly crisis event for a carer in the target segment
- `r` = relative risk reduction attributable to the service
- `E` = average public cost of that event

The council breaks even on avoided events when `C < p0 × r × E`.
Required evidence: `p0`, `E` from NHS/PSSRU unit costs [U: retrieve and cite], and `r` from our evaluation ([plan](../05-research/evaluation-and-validation-plan.md)). Until `r` is measured, present this as a sensitivity table, not a claim.

**Employer.** For an organisation with `N` employees:
- Annual benefit = `(ΔA × d × N) + (ΔT × V × N)` where `ΔA` = reduction in absence incidence, `d` = days lost per case and daily cost, `ΔT` = reduction in attrition, `V` = replacement cost.
- Compare to annual spend `N × PEPM × 12`.
- Context benchmarks: average 22.9 days lost per work-related stress/depression/anxiety case [V-2nd]; Deloitte reports £4.70 return per £1 invested in support measures [V-2nd]. Use these as context only.

Create a spreadsheet with ranges for each parameter; show tornado-chart sensitivity; use it in the pitch's business slide as "illustrative".

## 5. Market sizing (top-down; verified inputs only)

| Layer | Quantity | Source/tag |
|---|---|---|
| People in England and Wales providing unpaid care | about 5.0M | [V] |
| People combining work and care (UK, Census 2021 reading) | about 2.8M | [V-2nd] |
| Annual economic value of unpaid care (E&W) | about £162bn | [V-2nd] |
| Workers with work-related stress, depression or anxiety in GB 2024/25 | 964,000 | [V-2nd] |
| Number of English local authorities with adult social care responsibility | roughly 150 | [M] |

A serviceable market estimate needs willingness-to-pay data from interviews. Do not publish TAM/SAM/SOM figures built from assumed prices until then [U].

## 6. Go-to-market

### Phase 0: hackathon (now)
Win attention; collect judge and sponsor contacts; identify pilot partners.

### Phase 1: discovery (0 to 3 months)
- 20 interviews: 8 carers, 4 carers' centre staff, 4 council commissioners/social workers, 4 HR/OH leads.
- Questions: what do you do today; what does a crisis cost; who decides; what evidence do you need; what privacy red lines; what would you pay.
- Produce a one-page problem validation and updated price hypotheses.

### Phase 2: design partner pilots (3 to 9 months)
- 1 carers' centre + 1 council: Carewell pilot with consent-based area insight.
- 1 employer (500 to 5,000 staff) with strong employee-rep relationships: Burnout Radar + working-carer module with co-designed governance.
- Pre-registered evaluation plan ([doc](../05-research/evaluation-and-validation-plan.md)).
- Outputs: case study, effect estimates with intervals, safety log.

### Phase 3: commercial (9 to 24 months)
- Council frameworks (e.g., public procurement frameworks such as G-Cloud [M], confirm).
- NHS DTAC pack for ICB sales.
- Employer channel through carer-friendly employer networks (e.g., Carers UK's employer membership [M], confirm) and occupational health providers.
- Partnerships: carers' charities, EAP providers, HR platforms.

### Messaging by buyer
- Council: "Find carers earlier. Meet your duty. Show your impact."
- Employer: "Keep your working carers. See where work design causes strain. Prove what works, without watching anyone."
- Carers: "Your co-pilot for the hard days, and the support you're owed."

## 7. Competitive landscape (to be researched [U])

Do not make comparative claims until researched. Categories to map:
1. Employee assistance programmes and wellbeing platforms (generic).
2. Burnout/engagement survey vendors.
3. Workplace analytics vendors (collaboration analytics).
4. Carer apps and digital carer support (charity and commercial).
5. Social-care case management software (council systems).
6. Benefits-calculator tools.
7. General AI assistants (substitutes that users may already use).

Differentiation hypothesis: (i) carer-first design + dual-sided; (ii) aggregate-only privacy by architecture; (iii) causal evaluation built in; (iv) transparent constructs. Test each through interviews.

## 8. Unit economics template (fill after pilots)

| Item | Council | Employer |
|---|---|---|
| Price | | |
| Gross margin target | | |
| Onboarding cost | | |
| Support cost per user | | |
| LLM/ASR cost per active user per month | measure at hackathon (tokens, minutes) | |
| Cloud/infrastructure | | |
| Sales cycle length | long (public procurement) | medium |
| Payback | | |

Measure inference cost per voice note during the hackathon build and record it.

## 9. Funding and organisation (options)

| Option | Pros | Cons |
|---|---|---|
| Bootstrap + grants | Control; mission fit | Slow |
| Social-impact/health-tech seed | Speed | Dilution; scrutiny of data ethics |
| University partnership | Credibility, ethics route, evaluation capacity | IP and pace |
| CIC/B-Corp structure | Trust with public sector and carers | Constraints on investment |

Decision deferred until after discovery.

## 10. Risks (business)

| Risk | Mitigation |
|---|---|
| Long public-sector sales cycles | Start with charities and a single design-partner council; use innovation procurement |
| Employers unwilling to pay for aggregate-only | Position as compliance + evidence; reduce price; show ROI sensitivity |
| Trust failure (privacy scandal) | Governance dashboard; audits; transparent contracts |
| Regulatory drift (device status) | Intended-purpose register; legal review |
| Evidence gap | Pilot with pre-registered design |
| LLM cost/volatility | Model routing; caching; smaller models for extraction; ASR on-device option |
| Incumbent bundling | Specialise on carers and evaluation |

## 11. Success criteria to continue after the hackathon

1. At least 3 of the 12 interviewed buyers say they would pilot.
2. At least one design-partner letter of intent.
3. Clinical-safety and legal reviewers see no blocking issue.
4. Team commitment and capacity for part-time work over 6 months.
