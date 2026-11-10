# UK Carer Support Knowledge Base (curation spec and seed content)

Purpose: the controlled source the support finder is allowed to cite. **Nothing here is advice.** Every row needs a primary-source URL and a "last verified" date before production use. For the hackathon, curate about 12 to 20 entries and mark as demo data.

Rules apply to **England** unless stated. Scotland, Wales and Northern Ireland differ for some items [V-2nd].

## 1. Entry schema

```yaml
id: string                  # e.g. cw-kb-0001
title: string
nation: [england, wales, scotland, ni, uk]
category: [money, assessment, work, health, respite, legal, practical]
who_it_is_for: string       # plain English
eligibility_rules:          # machine-readable; evaluated by the rules engine
  - field: weekly_care_hours
    op: ">="
    value: 35
what_it_gives: string
how_to_get_it: string
primary_source_url: string
last_verified: date
verified_by: string
confidence: [high, medium, low]
caveats: string
```

## 2. Seed entries (verify each before use)

| ID | Item | What we know | Tag |
|---|---|---|---|
| cw-kb-0001 | **Carer's assessment (Care Act 2014)** | In England councils have a duty to assess an adult carer who appears to need support, regardless of the intensity of care provided. After assessment the council determines whether the carer's needs meet national eligibility criteria (Care and Support (Eligibility Criteria) Regulations 2014, reg. 3). If eligible, the council has a duty to meet the carer's needs, even if the person cared for is not eligible. Adult carers of adults; young carers and carers of disabled children have separate routes. | [V-2nd] (statute explanatory notes, council and charity summaries). Re-check statutory guidance Chapter 6 |
| cw-kb-0002 | **Carer's Allowance** | 2026/27 weekly rate £86.45; earnings limit £204 a week after deductions (Carers UK). Exceeding the limit by any amount loses the whole allowance (the "cliff edge"). A news report says the Autumn Budget 2026 announced ending the cliff edge with a taper, start date unverified. Other eligibility conditions (minimum caring hours, qualifying benefit of the cared-for person, age, residence) are from background knowledge and need checking. | Rate and limit [V-2nd]; conditions [M]; taper [U] |
| cw-kb-0003 | **Carer Support Payment (Scotland)** | Replaces Carer's Allowance in Scotland; same weekly amount reported (£86.45). | [V-2nd] |
| cw-kb-0004 | **Carer's Leave (Employment Rights)** | Employees can take one week of unpaid carer's leave per rolling 12 months, from day one of employment, from 6 April 2024. For a dependant with a care need lasting over three months. Can be taken as days or half-days. Dismissal for taking it is automatically unfair. Unpaid. Applies in England, Wales, Scotland. Carers UK reports more than half of working carers cannot afford to take unpaid leave. | [V-2nd] |
| cw-kb-0005 | **Right to request flexible working** | General employment right. Details change over time; confirm current law (day-one right reforms). | [M] [U] |
| cw-kb-0006 | **Carer's Credit (National Insurance)** | Credits toward State Pension for carers who care 20 or more hours a week and are not earning enough. | [M] |
| cw-kb-0007 | **Attendance Allowance / PIP (for the person cared for)** | Benefits for the cared-for person that can unlock Carer's Allowance eligibility. | [M] |
| cw-kb-0008 | **Council Tax discounts and reductions** | Severe mental impairment disregard, carer disregard, local reduction schemes. Varies by council. | [M] |
| cw-kb-0009 | **NHS carer support in GP practice** | Carers can be registered as carers at their GP; some areas offer health checks. | [M] |
| cw-kb-0010 | **Respite / short breaks** | Provided or funded via council carer support plans or charities. | [M] |
| cw-kb-0011 | **Carers' centres and helplines** | Local carers' organisations; national charities provide advice lines. | [M] |
| cw-kb-0012 | **Crisis support (carer and cared-for)** | NHS 111, 999 in emergencies, Samaritans, local crisis lines. Always visible in the UI. | [M] (verify numbers) |

## 3. Eligibility engine: initial rule inputs

Collected conversationally and never forced.

| Input | Source | Notes |
|---|---|---|
| Nation / local authority | postcode area | Use outcode only in demo |
| Age band | self | Under-18 route differs |
| Weekly care hours (band) | self / log | Used for CA and Carer's Credit |
| Employment and earnings band | self | CA earnings limit |
| Cared-for person's relevant benefit | self | Qualifying benefit |
| Employer / leave rights | self | Carer's Leave |
| Caring for adult / child | self | Care Act route |

Outputs: `eligible | possibly | not | cannot_tell`, with rule ids and the KB entry cited. Users are always told to confirm with the administering body.

## 4. Curation workflow

1. Pull primary source (gov.uk, legislation.gov.uk, NHS, council pages). 
2. Write entry in schema; second person reviews.
3. Record `last_verified`; set review cycle (benefit rates change each April; check after each fiscal-event).
4. Store content hash; the app refuses to cite an entry past its review date.
5. Unit tests: golden cases for each rule (age boundary, earnings boundary, nation).

## 5. Legal note on benefits information

Providing general information about public entitlements is different from regulated advice, but the product must avoid representing that a person *will* receive anything, and must avoid giving tailored legal advice. Confirm with a welfare-rights adviser before launch [U]. See [regulatory doc](../06-governance/regulatory-and-clinical-safety.md).
