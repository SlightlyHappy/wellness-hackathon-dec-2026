# Idea Long-list

All ideas generated during planning, with a consistent assessment. Two were selected for deep development (Carewell, Burnout Radar). The rest are kept as fall-backs and as feature sources.

Scores 1 to 5 (5 best) are team judgement [A], not measurements.

## 1. Scoring criteria

| Criterion | Question |
|---|---|
| Fit | Does it map cleanly to a track and to "measurably improve"? |
| Wow | Is there a live demo moment that lands in 60 seconds? |
| Build | Can a team of 3 to 4 build the golden path in about 5 hours? |
| Biz | Is there a named buyer with a budget and a reason to pay? |
| Science | Is there a mechanistic or statistical core beyond an LLM wrapper? |
| Risk | Safety, legal and data risk (5 = low risk) |

## 2. Long-list

| # | Idea | Track | Fit | Wow | Build | Biz | Science | Risk | Total /30 | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Carewell**: AI co-pilot for unpaid carers (voice log, strain early-warning, entitlements, council insight) | Care | 5 | 4 | 4 | 5 | 4 | 3 | **25** | **Selected** |
| 2 | **Burnout Radar**: privacy-first workforce burnout analytics and coaching | Mind | 4 | 3 | 4 | 5 | 5 | 3 | **24** | **Selected** |
| 3 | Circadian shift-work engine (NHS rota, light, sleep, caffeine timing via oscillator model) | Mind/Body | 4 | 4 | 3 | 4 | 5 | 4 | 24 | Fallback; strong science |
| 4 | N-of-1 trial platform (randomised self-experiments, Bayesian pooling) | Mind/Body | 4 | 3 | 3 | 4 | 5 | 4 | 23 | Feature source (experiment engine) |
| 5 | Tether: sleep coach with closed-loop experiments | Mind | 4 | 4 | 4 | 3 | 3 | 4 | 22 | Merged into #4 |
| 6 | Camera-based resonance-frequency breathing (rPPG + HRV biofeedback) | Mind | 3 | 5 | 2 | 3 | 5 | 3 | 21 | Wow-factor option; high demo risk |
| 7 | GLP-1 lean-mass protection (protein and resistance training adapted to appetite) | Body | 4 | 3 | 4 | 4 | 3 | 3 | 21 | Fallback |
| 8 | Second Wind: camera pose coach for post-op physio adherence | Body/Care | 4 | 5 | 2 | 4 | 3 | 2 | 20 | Too heavy for 5 hours |
| 9 | Sleep regularity coach (timing consistency, social jetlag) | Mind | 3 | 2 | 5 | 2 | 3 | 5 | 20 | Feature of #3 |
| 10 | Moodprint: journaling that reads patterns back | Mind | 2 | 2 | 5 | 1 | 2 | 3 | 15 | Rejected: crowded |

## 3. Why #1 and #2 were chosen

- **Buyer clarity.** Both sell to institutions with a statutory or financial reason to buy: councils (Care Act duties to assess carers [V-2nd]), employers (legal duty to assess work-related stress risk [V-2nd]).
- **Policy-grade data.** Both generate population-level data that can inform policy and evaluation (see [population analytics methods](../05-research/population-analytics-methods.md)). This is the stated user priority.
- **Overlap.** The same people appear in both: **working carers**. Census 2021 data cited by Carers UK say about 2.8M people juggle work and care [V-2nd]. This creates a single, more defensible story (see [strategy decision](strategy-decision.md)).
- **Reuse.** Shared components: privacy and aggregation engine, measurement framework, statistical layer, evaluation harness.

## 4. Features parked from other ideas (possible stretch goals)

| Source idea | Feature to borrow | Where it could slot in |
|---|---|---|
| #4 N-of-1 | Randomised micro-experiments ("does a 2pm meeting cap improve your next-day energy?") | Burnout Radar personal coach |
| #3 Circadian | Sleep-regularity signal for carers who are up at night | Carewell strain model input (optional wearable import) |
| #9 Sleep regularity | Social-jetlag style regularity metric | As above |
| #6 rPPG | Not recommended: emotion/physiology inference in workplace raises legal risk (see [ethics](../06-governance/ethics-and-responsible-ai.md)) | none |

## 5. Rejected and why

- **Voice or facial "mood detection":** high bias risk, poor validation, legally sensitive in employment, edges toward diagnosis. Excluded by project rule.
- **Meditation/journaling app:** crowded, no moat, no institutional buyer.
- **Pure CGM glucose prediction:** needs hardware and contested science (Zeevi et al. 2015 is influential but debated [M]).
