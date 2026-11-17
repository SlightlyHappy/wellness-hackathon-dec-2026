# 03. Day-of Runbook and Preparation Timeline

Today is 2026-11-10. Event is 2026-12-05. That is 25 days.

## 1. Preparation calendar (no application code before kick-off)

| Window | Goal | Output |
|---|---|---|
| T-25 to T-21 (10 to 14 Nov) | Decide scope and team | Strategy decision recorded in [strategy-decision](../02-ideas/strategy-decision.md); teammates confirmed and registered |
| T-20 to T-14 (15 to 21 Nov) | Domain depth | Read the shortlisted papers; interview 2 to 3 real people (a carer, an HR or occupational health lead, a council commissioner or carers' centre worker). Notes in `docs/08-reference/interviews/` |
| T-13 to T-8 (22 to 27 Nov) | Design assets and data | UI wireframes (non-code); synthetic persona and data-generation **specification**; curated UK support knowledge base content in [kb doc](../03-carewell/uk-support-knowledge-base.md); evaluation set **spec** |
| T-7 to T-3 (28 Nov to 2 Dec) | De-risk | Accounts, API keys with spend caps; confirm services' data terms; check Luma for sponsors; rehearse pitch from slides; write demo script |
| T-2 to T-1 | Dry run | Whiteboard run-through of architecture and hour plan; pack bags; sleep |

Note on "start from scratch" ([event brief](01-event-brief.md)): all of the above are non-code. Ask at kick-off before using any pre-written scaffolding.

## 2. Roles (team of 3 to 4; fold roles together for smaller teams)

| Role | Owns | Skills |
|---|---|---|
| **Lead / product-pitch** | Scope control, demo script, deck, judging Q&A, submission | Communication, domain |
| **Backend / AI** | Ingestion, LLM extraction, rules engine, aggregation, API | Python or TypeScript, LLM APIs |
| **Frontend / UX** | Carer app flow, HR dashboard, demo polish, accessibility | React, design |
| **Data / science** | Synthetic data generator, evaluation harness, statistical layer (multilevel model, privacy engine), the "science sheet" | Python, stats |

Solo variant: build Carewell golden path only; use pre-seeded synthetic aggregate data for the council view; one slide for the science.

## 3. Hour-by-hour plan (unified Carewell-led build)

Kick-off 10:30, hacking 11:00, submission 16:30.

| Time | Backend / AI | Frontend | Data / science | Lead |
|---|---|---|---|---|
| 10:00 to 10:30 | Team forming, stand up repo, confirm rules | | | Ask organisers: prior assets? sponsors? rubric? submission format? |
| 10:30 to 11:00 | Listen to briefs; update plan if sponsor API appears | | | Re-scope if needed (decision gate G0) |
| 11:00 to 12:00 | Project skeleton, env, auth stub, DB schema, voice-to-text endpoint | App shell, record button, log view skeleton | Synthetic data generator running; seed DB | Wireframes final; write pitch beats |
| 12:00 to 13:00 | LLM structured extraction (schema + validation) | Care log UI bound to API | Evaluation set (20 to 30 labelled synthetic notes); metrics script | Start deck |
| 13:00 to 13:30 | Lunch (eat, stand up, walk) | | | **Gate G1 (13:30):** golden path works end to end, ugly is fine |
| 13:30 to 14:30 | Strain indicator + eligibility rules engine + KB retrieval | Support panel, pre-filled form view | Aggregation service: cell suppression, noise; multilevel model on synthetic data | Deck: problem + business slides |
| 14:30 to 15:30 | Council/employer aggregate endpoints; privacy guard; audit log | Council/HR dashboard; suppression UX | Run eval; produce 1 chart: extraction accuracy + calibration | Demo script v1; record backup video |
| 15:30 | **Integration freeze.** Only bug fixes | | | **Gate G2:** demo rehearsed twice |
| 15:30 to 16:30 | Bug fixes, seed data final, deploy | Polish, empty/error states | Science one-pager PDF | Submit by 16:15; margin for portal issues |
| 16:30 | Submission closed | | | |
| 16:30 to 17:00 | Rehearse | | | Assign speaker + driver |
| 17:00 | Demo | | | |

**Decision gates**
- **G0 (11:00):** Sponsor/rule changes accepted or ignored.
- **G1 (13:30):** If the golden path does not run end to end, cut scope to Carewell only (drop employer view and model).
- **G2 (15:30):** Freeze. Anything unfinished is cut, not rushed.

## 4. Scope tiers (cut line)

| Tier | Feature | Cut if behind at |
|---|---|---|
| **Must (P0)** | Voice or text note in, structured care log out; strain indicator with explanation; **traffic-light tier from rules (F10)**; support suggestions with reasons; council aggregate view with suppression | never |
| **Should (P1)** | Pre-filled carer's-assessment request; employer aggregate view; privacy proof (drill-down refused); eval chart; tier-over-time chart; **DAG-first evaluation view, lite (B13)** | G1 |
| **Could (P2)** | Multilevel model forecast; policy-lever simulator; multi-language; wearable import; editable DAG; care-setting handover pack (F11) | G1 |
| **Won't (today)** | Real integrations (NHS, DWP, HR systems), authentication hardening, payments | n/a |

## 5. Environment and tooling checklist

| Item | Plan | Fallback |
|---|---|---|
| Hosting | One serverless deployment (UK/EU region where possible); preview URL for demo | Local run + tunnel |
| Database | Managed Postgres with row-level security | SQLite file seeded locally |
| Speech-to-text | Hosted ASR API (e.g. Whisper family [V] model) | Browser speech API; pre-recorded audio |
| LLM | One primary model via API gateway; structured outputs validated with a schema | Second model; cached outputs for the demo path |
| Secrets | Env vars only; never commit | n/a |
| Data | Synthetic only | n/a |
| Network | Phone hotspot ready | Offline demo video |
| Version control | Repo from 11:00; commits every 30 min; main always demoable | n/a |

## 6. Demo-day risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Venue Wi-Fi fails | M | H | Hotspot; cached responses; offline video |
| LLM latency or outage | M | H | Pre-warmed cache for demo inputs; second provider; timeouts with graceful message |
| ASR mishears accent in the demo | M | M | Use a rehearsed script and the same speaker; show text fallback |
| Scope creep | H | H | Gates G0/G1/G2; Lead owns the cut line |
| A teammate drops out | L | H | Solo variant defined; documentation current |
| Unknown rules exclude pre-written boilerplate | M | M | Ask at kick-off; no reliance on private libraries |
| Judges challenge privacy or safety | H | H | Prepared Q&A in [judging strategy](02-judging-and-winning-strategy.md) |
| Time lost on deployment | M | M | Deploy skeleton in first hour and keep deploying |

## 7. After the event

- Within 24 hours: write up what worked; collect judge feedback verbatim.
- Within one week: send thank-yous, follow up with any interested sponsors, judges or organisations.
- Decide whether to continue as a pilot: criteria in [business model](../07-business/business-model.md).
