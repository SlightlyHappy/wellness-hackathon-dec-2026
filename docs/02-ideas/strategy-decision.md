# Strategy Decision: What We Build on 5 December

**Status:** Recommendation. Needs team decision. Record the outcome in section 6.

## 1. The options

| Option | Description | Pros | Cons |
|---|---|---|---|
| **A. Carewell only** | Carer-facing app plus council insight | Clear human story; Care track; simple scope | Single-side story; weaker "workplace" angle |
| **B. Burnout Radar only** | Employee coaching plus HR aggregate | Strong enterprise buyer; rich measurement science | Crowded space (many wellbeing vendors [A]); privacy objections dominate Q&A |
| **C. Unified: working carers** | Carewell individual layer plus employer and council aggregate layers on one shared privacy and analytics core | Fewer competitors; two buyers, one product; science and policy story; reuses components | Highest scope risk; needs discipline |

## 2. Recommendation: Option C, built as Carewell-first

Build Carewell's golden path completely, then add a thin employer aggregate view that reuses the same aggregation engine. This is "Option A with a B-shaped second act", not two products.

**Why working carers is the right wedge**

1. It is a real, large, under-served group: about 5.0M unpaid carers in England and Wales [V]; about 2.8M people combining work and care (Carers UK reading of Census 2021) [V-2nd].
2. The costs fall on organisations, not only individuals: Carers UK's estimate that more than 600 people a day leave work to care is a 2019 polling-based estimate [V-2nd]; unpaid care valued at about £162bn a year in England and Wales [V-2nd].
3. Policy is moving toward it: the Carer's Leave Act 2023 gives employees a right to a week of unpaid carer's leave from 6 April 2024 [V-2nd], and many carers say they cannot afford to take it [V-2nd]. Employers need to understand take-up and need. Councils have statutory duties to assess carers [V-2nd].
4. It lets us tell one story to three buyers: carers (value), employers (retention, absence), councils and NHS (crisis avoidance).
5. The shared technical core (private data, aggregation with guarantees, measurement) is the hard, defensible part.

## 3. One-sentence positioning

> *"We give every carer a private co-pilot that catches burnout early and finds the support they are owed, and we give the organisations around them anonymised, statistically sound insight into where support is failing, without ever exposing an individual."*

## 4. Product architecture at a glance (detail in later docs)

```
Carer (private)  ──►  Carewell app  ──►  Private data vault (per user, consented)
                                              │
                                              ▼
                                  Aggregation & privacy engine
                       (min group size, suppression, differential privacy)
                                              │
              ┌───────────────────────────────┼─────────────────────────────┐
              ▼                               ▼                             ▼
      Council / NHS view            Employer / HR view             Research & policy
   (area-level carer strain,     (workforce carer-load,            (population models,
    service-gap analysis)          team-level burnout load)          causal evaluation)
```

See [Carewell architecture](../03-carewell/architecture.md) and [Burnout architecture](../04-burnout/architecture.md).

## 5. Scoring the options

| Criterion (weight) | A | B | C |
|---|---|---|---|
| Impact and measurability (25%) | 4 | 4 | 5 |
| Technical depth (25%) | 4 | 4 | 5 |
| Usability and demo reliability (20%) | 5 | 3 | 4 |
| Business viability (20%) | 4 | 4 | 5 |
| Originality (10%) | 4 | 3 | 5 |
| **Weighted** | **4.15** | **3.70** | **4.80** |
| Scope risk (not weighted; flag) | Low | Medium | **High** |

Scores are judgement [A]. The outcome is sensitive to scope risk: if the team is two people or fewer, choose A and show the employer view as a mocked slide.

## 6. Decision record (fill in)

| Item | Decision | Date | By |
|---|---|---|---|
| Option chosen | **C: Unified, Carewell-led** (Carewell golden path first; thin employer aggregate view on shared privacy core) | 2026-11-10 | User |
| Team size | _TBD_ | | |
| Product name | _TBD_ (working names: Carewell, Burnout Radar) | | |
| Fallback idea if sponsors point elsewhere | Circadian shift-work engine (see [long-list](idea-longlist.md)) | | |

## 7. What would change this decision

- A sponsor offering a wearable or sleep API with prizes: consider a Body/Mind pivot.
- Official judging criteria weighting technical novelty heavily: lean into the statistical and privacy layer.
- Interviews in the prep window showing that employers will not touch carer-related data: drop the employer view, keep council view.
