# Carewell: Design Language

Status: design (planning). Values are a **proposal**. Contrast ratios below were computed from the hex values with the WCAG relative-luminance formula; fonts and the final palette still need review on real screens.

## 1. Who we design for

Unpaid carers: tired, interrupted, often on a phone, often one-handed, often anxious. Many are older; some have low literacy or limited English. The interface must feel like a calm, competent friend, never a clinical system or a nagging coach.

## 2. Principles

1. **Calm before clever.** Few things on screen; one primary action; no streaks, no guilt, no countdowns.
2. **Voice first, form never.** The main action is a big record button. No forms to start.
3. **Say why.** Every suggestion shows the reason and the source.
4. **Support, not labels.** Never name a clinical state. Talk about load, not illness.
5. **The carer is in charge.** Nothing is shared without a clear, reversible choice. Privacy is visible, not buried.
6. **Safe by default.** Crisis help is always one tap away, never hidden in a menu.
7. **Plain English.** Reading age about 9 to 11; short sentences; no jargon; no acronyms without a gloss.

## 3. Voice and tone

| Situation | Do | Do not |
|---|---|---|
| Greeting | "Hello. Tell me about today." | "Welcome back! You have 3 tasks overdue." |
| Strain is higher | "This week looks heavier than usual. Here is some help." | "You are showing signs of burnout." |
| Suggesting support | "You may be able to get a carer's assessment. Here is why." | "You are entitled to this." (never claim an entitlement) |
| Error | "I could not read that. Please change anything that is wrong." | "Error 422: invalid payload." |
| Consent | "Only you can see this. Share it with your GP?" | "Accept terms to continue." |

Rules: second person, present tense, warm and brief, no exclamation marks, no emoji in critical states, no medical terms, no promises of outcomes.

## 4. Colour (proposed)

Surface and text:

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `paper` | #FBF8F3 | Page background (warm, soft) | n/a |
| `surface` | #FFFFFF | Cards | n/a |
| `ink` | #1F2A2E | Body text on paper | 13.87 : 1 |
| `ink-muted` | #55636A | Secondary text on paper | 5.87 : 1 |
| `primary` | #0F5C6E | Buttons, links (deep teal) | 7.14 : 1 on paper; white text on it 7.56 : 1 |
| `primary-hover` | #0B4756 | Hover and pressed | check when used |
| `focus` | #1D4ED8 | Focus ring (2 px offset) | check against every surface when used |

Tier tokens (always paired with an icon and a word; **colour is never the only signal**):

| Tier | Foreground | Background | Contrast (fg on bg) | Icon shape | Label |
|---|---|---|---|---|---|
| Green | #14532D | #DDF3E4 | 7.82 : 1 | Circle with tick | Steady |
| Amber 1 | #6B4700 | #FFF1C7 | 7.39 : 1 | Triangle | Stretched |
| Amber 2 | #8A3B00 | #FFE0C7 | 6.19 : 1 | Triangle with bar | Under strain |
| Red | #8E1B14 | #FCE1DE | 7.32 : 1 | Octagon with exclamation | Needs help now |
| Red solid | white on #B3261E | | 6.54 : 1 | | Crisis button |

All pairs above meet WCAG 2.2 AA for normal text (4.5 : 1). Verify again whenever a value changes. Do not use red and green as the only difference between two states.

## 5. Typography

| Role | Choice | Note |
|---|---|---|
| Family | A highly legible humanist sans such as Atkinson Hyperlegible [M, verify licence and availability], with a system sans fallback | Designed for low-vision readers |
| Body | 18 px minimum on mobile, line height 1.6 | Larger than typical apps |
| Headings | 24 / 28 / 34 px, weight 600 | Sentence case |
| Numbers | Tabular figures in charts | |
| Rules | Left-aligned; line length 45 to 70 characters; no all caps for sentences; no light weights | |

## 6. Layout, spacing, shape

- Base unit 4 px; scale 4, 8, 12, 16, 24, 32, 48.
- Mobile first; single column; content max width about 640 px on larger screens.
- Radius 12 px on cards, 999 px on pills; soft, low shadows; no heavy borders.
- Touch targets at least **48 by 48 px** (WCAG 2.2 AA minimum is 24 px; we exceed it for tired hands).
- Bottom-anchored primary action on phones; crisis help pinned and reachable.

## 7. Core components

| Component | Behaviour |
|---|---|
| **Record button** | Large circle, one tap to start and stop; clear states (idle, listening, processing); live waveform with a text alternative; "type instead" always visible |
| **Care log card** | Event summary with confidence shown in words, a highlighted source phrase, and an edit control |
| **Tier badge and banner** | Icon, word and colour; "why this tier" expander lists drivers and rule ids; next step as a single button |
| **Load chart** | Weekly line with the carer's own baseline band; text summary beside the chart; table view toggle |
| **Support card** | Title, plain reason written from the real rule that fired (for example "because you told us you care most days"), official link, "I need help applying" action |
| **Consent row** | Purpose in plain words, who sees what, toggle, link to the audit trail |
| **Privacy panel** | "What we read / what we never read" lists generated from code |
| **Crisis help** | Persistent but quiet entry; full-screen on red tier; verified numbers by nation |
| **Council view** | Map and ranked list with suppression tiles that explain why a cell is hidden; "synthetic data" watermark where relevant |

## 8. Motion and feedback

Short (150 to 250 ms), purposeful, and **off** when the user prefers reduced motion. No confetti or celebration; a gentle confirmation is enough. Never time-limit a carer.

## 9. Iconography and imagery

Simple outline icons with consistent stroke; always with a visible label in critical flows. Photography and illustration show real, varied carers and homes; no stock "smiling nurse" imagery; no images of ill people.

## 10. Accessibility checklist

| Area | Requirement |
|---|---|
| Standard | WCAG 2.2 AA minimum |
| Colour | No information by colour alone; contrast per the table |
| Keyboard and screen reader | Full path usable; live region announces tier changes; recording state announced |
| Zoom | Usable at 200% text size and on small phones |
| Language | Reading age about 9 to 11; glossary for terms like carer's assessment |
| Cognitive load | One main action per screen; progress is saved automatically |
| Voice | A text alternative for every voice action |
| Alternatives | Offline-safe draft; clear error recovery |

## 11. Data visualisation rules

- Show uncertainty (intervals) on every estimate, explained in plain words.
- Use at most five categorical colours; direct labels over legends where possible.
- Label synthetic data clearly in every chart and screenshot.
- Provide a data table for every chart.

## 12. Tokens

Primitive tokens (spacing, radius, type scale, motion) come from the shared `design-tokens` module ([shared core](../../shared-core/docs/shared-core-spec.md)). Carewell supplies its own semantic colour and type tokens, compiled to CSS custom properties. Dark mode is a later release; if added, re-check every contrast pair.

## 13. Open design questions

1. Final typeface and licence [U].
2. Whether the tier badge needs a texture or pattern in addition to icon and word for users with colour-vision differences [U, test with users].
3. Wording of crisis resources by nation; verify at primary sources [U].
4. Voice persona: neutral, or selectable [U].
