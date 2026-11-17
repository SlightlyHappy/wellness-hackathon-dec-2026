# Open Questions and To-Do

Owner column to be filled. Dates relative to the event on 2026-12-05. Today is 2026-11-10.

## 1. Decisions needed from the team

| # | Decision | Options | Needed by | Owner | Status |
|---|---|---|---|---|---|
| D1 | Which option: A Carewell only, B Burnout only, C unified | See [strategy](../02-ideas/strategy-decision.md) | 2026-11-14 | User | **Decided 2026-11-10: C, Carewell-led** |
| D2 | Team members and roles | Up to 4 | 2026-11-14 | | Open |
| D3 | Product name and one-line pitch | | 2026-11-21 | | Open |
| D4 | Tech stack lock | Next.js + Postgres + hosted LLM/ASR + Python stats (default) | 2026-11-28 | | Open |
| D5 | Who is the speaker and who drives the demo | | 2026-11-28 | | Open |

## 2. Unknowns to resolve

| # | Question | How | By |
|---|---|---|---|
| U1 | Prizes, sponsors, judges, rubric | Luma page; Encode channels; ask at kick-off | weekly |
| U2 | Is pre-written scaffolding allowed under "start from scratch"? | Email organisers now; ask at kick-off | 2026-11-20 |
| U3 | Submission format and portal | Organisers | by kick-off |
| U4 | Demo slot length | Organisers | by kick-off |
| U5 | Does each teammate need separate approved registration? | Luma/organisers | 2026-11-14 |
| U6 | Zero-retention terms for chosen LLM and ASR providers | Provider docs | 2026-11-28 |
| U7 | Licensing for CBI, WHO-5, ZBI, HSE tool | Read terms; contact owners | 2026-12-31 (post-event OK) |
| U8 | Carer's Allowance taper details | gov.uk; Which? article | 2026-11-20 |
| U9 | Whether DCB0129 applies to non-clinical carer tooling sold to councils | NHS England; clinical safety consultant | post-event |
| U10 | EU AI Act Art. 5 emotion-recognition prohibition scope (if EU staff) | Primary text; counsel | post-event |
| U11 | Unit costs for crisis events (NHS National Cost Collection; PSSRU) | Retrieve | 2026-12-01 |
| U12 | Competitive landscape | Desk research | 2026-11-30 |
| U13 | Fieldwork year for the "57% overwhelmed / 35% poor mental health" figures | Open Carers UK report | 2026-11-20 |

## 3. Preparation tasks (non-code)

| # | Task | Output | By | Owner |
|---|---|---|---|---|
| T1 | Read priority papers (bibliography "reading priority" list) | Notes in `docs/05-research/notes/` | 2026-11-28 | |
| T2 | Interview 2 to 3 people: a carer, an HR/OH lead, a council or carers' centre worker | Interview notes (no identifiable data without consent) in `docs/08-reference/interviews/` | 2026-11-25 | |
| T3 | Write the synthetic persona and data-generation specification | Spec doc (design only; no code before kick-off) | 2026-11-28 | |
| T4 | Draft 30 labelled voice-note transcripts for the eval set | Text file | 2026-11-28 | |
| T5 | Curate 12 to 20 KB entries from primary sources | Updated [KB doc](../03-carewell/uk-support-knowledge-base.md) | 2026-11-28 | |
| T6 | Wireframes (Figma or paper) for carer flow, council view, HR view, governance page | Image exports | 2026-11-28 | |
| T7 | Pitch deck skeleton (10 slides) and 90-second cut | Slide file | 2026-12-01 | |
| T8 | Demo script and fallback video plan | Script doc | 2026-12-01 | |
| T9 | Create accounts and set billing limits for chosen services | Checklist | 2026-12-01 | |
| T10 | Business model spreadsheet (parameters, sensitivity) | Spreadsheet | 2026-12-01 | |
| T11 | Dry-run the 5.5-hour plan on paper | Revised plan | 2026-12-03 | |
| T12 | Logistics: tickets, travel, kit | Checklist done | 2026-12-04 | |
| T13 | Draft triage tier thresholds and add a tier label to each of the 30 evaluation notes (T4) | Threshold table plus labelled set | 2026-11-28 | |
| T14 | Review tier design with a carers' centre worker or clinician; list crisis resources by nation | Review notes | 2026-11-28 | |
| T15 | Draw the two example DAGs (no-meeting Wednesday; carer's leave) with a domain expert; verify dagitty and Python options | DAG diagrams plus adjustment sets | 2026-11-28 | |
| T17 | Choose which project is built first once code is allowed (Carewell or Burnout Radar) | Decision note | 2026-11-21 | |
| T18 | Email Propel (HIYH) to ask the next window, company requirement and what counts as NHS traction | Sent email, reply logged | 2026-11-21 | |
| T19 | Review the three architecture docs and design languages; approve or change the proposed ADRs | ADR status updated | 2026-11-28 | |
| T20 | Check licences: carer outcome instruments, reporting checklists (STROBE, TRIPOD, economic), typefaces | Licence table | 2026-12-15 | |
| T16 | Decide whether L11 (carer-inclusive economic evidence) and L12 (handover pack) enter the pitch | Decision note | 2026-11-30 | |

## 4. Risks watchlist

| Risk | Trigger to act |
|---|---|
| Team under-staffed | Fewer than 3 confirmed by 2026-11-21 → choose Option A |
| Sponsor announces API in a different domain | Reassess at G0 |
| Prep drift (no interviews done) | Reduce claims about buyer need; frame as hypothesis |
| Overbuilding docs, under-preparing demo | By 2026-12-01, switch effort from documents to demo rehearsal |

## 5. Documentation maintenance

- When any [V-2nd] figure is verified at the primary source, update its tag in the [facts register](facts-and-figures.md) and everywhere used.
- Add a dated changelog line below for every substantive change.

### Changelog
- 2026-11-17 (later): Adopted L11 to L14 (F11 to F13, B14, shared-core report-checker). Created project folders carewell/, burnout-radar/, shared-core/ with architecture, development plan and design language (docs only; no code until the hackathon rule question is settled). Added Propel plan doc and tasks T17 to T20.
- 2026-11-17: Added F10 carer triage traffic light and B13 DAG-first impact evaluator (designs, product specs, runbook scope tiers). Added Leeds MSc brainstorm (ideas L1 to L14). New tasks T13 to T16.
- 2026-11-10: D1 decided: Option C, unified and Carewell-led. Fallback rule: if team is under 3 by 2026-11-21, drop to Option A.
- 2026-11-10: Initial documentation set created (event, ideas, Carewell, Burnout Radar, research, governance, business, reference).
