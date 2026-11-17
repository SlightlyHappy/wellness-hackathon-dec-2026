# Burnout Radar: Design Language

Status: design (planning). Values are a **proposal**. Contrast ratios were computed from the hex values with the WCAG relative-luminance formula; re-check after any change.

## 1. Who we design for

Three audiences with different needs:
- **Employees:** busy, sceptical about monitoring, want something useful and private.
- **HR, occupational health, managers:** want clear decisions, not dashboards full of noise.
- **Staff representatives:** want to verify what is collected and who looked.

The interface must feel **sober, honest and transparent**. Trust is the product.

## 2. Principles

1. **Trust is visible.** What we read, what we never read and who has looked are always one click away.
2. **Show uncertainty.** Every number has an interval; small groups say "not enough data" instead of showing something unreliable.
3. **No surveillance cues.** No names, no rankings of people, no heat maps of individuals, no countdowns.
4. **Explain the method.** Estimates say what they assume; evaluations show the DAG.
5. **Work design, not blame.** Language targets workload, control and support, not personal resilience.
6. **One decision per screen.** HR sees ranked levers with evidence and cost, not endless filters.
7. **Plain English.** Technical terms are explained inline.

## 3. Voice and tone

| Audience | Do | Do not |
|---|---|---|
| Employee | "Your meeting load is 38% above your usual. Two evenings had late events." | "You are at risk of burnout." |
| Employee consent | "Only you see this. Your team sees only groups of 10 or more." | "We value your privacy." |
| HR | "Teams in Finance report lower control. Evidence suggests protecting 2-hour focus blocks." | "Finance is your worst team." |
| Evaluation | "Consistent with the stated assumptions, the change was about 0.3 points (interval 0.1 to 0.5)." | "No-meeting Wednesday works!" |
| Empty or hidden | "Not enough data to show this group safely." | "No results." |

Rules: calm, specific, no hype, no exclamation marks, no moral language about people, no diagnosis words.

## 4. Colour (proposed)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `bg` | #F6F7F9 | Page background | n/a |
| `surface` | #FFFFFF | Cards and panels | n/a |
| `ink` | #14181F | Body text | 16.60 : 1 on bg |
| `ink-muted` | #4B5563 | Secondary text | 7.05 : 1 on bg |
| `primary` | #2F3E9E | Actions, links (indigo) | 8.50 : 1 on bg; white on it 9.12 : 1 |
| `focus` | #1D4ED8 | Focus ring | 6.25 : 1 on bg |

Semantic tokens (always with an icon and a word):

| Meaning | Foreground | Background | Contrast |
|---|---|---|---|
| Privacy protected (governance) | #064E3F | #DDF2EC | 8.29 : 1 |
| Caution (assumption, low confidence) | #7A4A00 | #FFF0CC | 6.62 : 1 |
| Blocked or warning (guard rail) | #8E1B14 | #FCE1DE | 7.32 : 1 |

Data colours: at most five categorical hues chosen for colour-vision differences, plus a neutral grey for suppressed or insufficient data. Selection is validated with a contrast and colour-blind simulation before use [U].

## 5. Typography

| Role | Choice |
|---|---|
| Family | A neutral, highly readable sans such as Inter [M, verify licence], with a system fallback |
| Body | 16 px, line height 1.55 |
| Headings | 20 / 24 / 30 px, weight 600, sentence case |
| Data | Tabular figures; units always shown |
| Rules | No light weights; left aligned; short lines in reading text |

## 6. Layout, spacing, shape

- Base unit 4 px; scale 4, 8, 12, 16, 24, 32, 48.
- Desktop first for HR (information-dense but calm), mobile friendly for employees.
- Radius 8 px; thin borders; very light shadows.
- Touch targets at least 44 by 44 px; keyboard focus always visible.
- Persistent **governance bar** on every HR screen: group-size policy, privacy budget used, link to the query log.

## 7. Core components

| Component | Behaviour |
|---|---|
| **Digest card** | Plain sentence, small chart against the person's own baseline, one suggestion, a "why" expander |
| **Pulse** | Three items, large buttons, one question at a time, 30 seconds total |
| **Suppression tile** | Grey tile with a lock icon and the reason ("fewer than 10 people") |
| **Estimate with interval** | Point estimate, interval bar, plain-English sentence, evidence label (describe, predict or causal) |
| **Lever card** | Action, evidence summary, expected effect with interval, cost note, link to start an evaluation |
| **DAG canvas** | Observed variables as squares, latent variables as circles, time running left to right; confounders, colliders and mediators highlighted with icons and words; adjustment set panel |
| **PICOT form** | Five labelled fields that assemble the estimand sentence live |
| **Guard-rail banner** | Warning with the reason and the path involved (for example adjusting for a mediator) and the safe alternative |
| **Report checklist table** | Items marked found, unclear or missing with a quote and location |
| **Governance page** | Collected, never collected, group-size policy, privacy budget, last 10 organisational queries |

## 8. Motion

Minimal and functional; respect reduced-motion; no animated rankings; transitions under 200 ms.

## 9. Imagery and iconography

Abstract and respectful; no stock photos of stressed people; no faces implying emotion detection; simple outline icons with labels.

## 10. Accessibility checklist

| Area | Requirement |
|---|---|
| Standard | WCAG 2.2 AA minimum |
| Colour | No meaning by colour alone; every chart has a data table |
| Keyboard and screen reader | DAG canvas operable by keyboard with a list view alternative; charts have text summaries |
| Language | Explain statistical terms inline |
| Cognitive load | Defaults chosen; advanced options collapsed |
| Privacy cues | Same wording everywhere for group-size and suppression messages |

## 11. Data visualisation rules

- Intervals on every estimate; no bar charts without them.
- Direct labels where possible; at most five categories.
- Suppressed values are visible as suppressed, not as zero.
- Label synthetic data clearly in every chart and screenshot.

## 12. Tokens

Primitive tokens (spacing, radius, type scale, motion, tier semantics) come from the shared `design-tokens` module ([shared core](../../shared-core/docs/shared-core-spec.md)); this product supplies its own colour and type theme, compiled to CSS custom properties. Sharing the primitives keeps the two products recognisably one platform for the Propel story.

## 13. Open design questions

1. Final typeface and licence [U].
2. Data colour palette validated for colour-vision differences [U].
3. How much of the DAG editor can be simplified for non-technical HR users [U, test with users].
4. Wording for suppression messages, tested with staff representatives [U].
