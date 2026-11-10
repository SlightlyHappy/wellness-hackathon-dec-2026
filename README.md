# Wellness Hackathon Dec 2026: Project Documentation

**Event:** Wellness Hackathon: Build AI That Makes People Feel Better (Encode Club)
**Date:** Saturday 5 December 2026, 10:00 to 19:00 GMT
**Venue:** Encode Hub, 41 Pitfield Street, London N1 6DA
**Status:** Planning. No code yet. Documentation last updated 2026-11-10.

This folder is the single source of truth for the hackathon: what the event is, what we are building, how it works, why it is credible scientifically, how it makes money, and how we keep it lawful and safe.

---

## 1. Where we are

Two product directions were chosen for deep development:

| Code name | One-line pitch | Buyer | Hackathon track |
|---|---|---|---|
| **Carewell** | AI co-pilot that turns an unpaid carer's messy daily reality into a structured care log, a burnout early-warning, and the right UK support, pre-filled. | Local authorities, NHS trusts, carers' organisations, employers | Care |
| **Burnout Radar** (working title) | Privacy-first workforce burnout platform. Private coaching for individuals, anonymised aggregate organisational signals for HR, mapped to legal stress-risk duties. | Employers (HR, occupational health, health and safety) | Mind |

The recommended hackathon framing is to **unify them around working carers** (people who juggle paid work and unpaid care). See [02-ideas/strategy-decision.md](docs/02-ideas/strategy-decision.md). This is a recommendation, not a decision. It needs the team's call.

## 2. How to read this folder

| Folder | Contents | Read if you are |
|---|---|---|
| [docs/01-hackathon](docs/01-hackathon) | Event brief, judging strategy, day-of runbook | Everyone, first |
| [docs/02-ideas](docs/02-ideas) | Full idea long-list, scoring, focus decision | Deciding what to build |
| [docs/03-carewell](docs/03-carewell) | Carewell spec, architecture, UK support knowledge base | Building or pitching Carewell |
| [docs/04-burnout](docs/04-burnout) | Burnout Radar spec, architecture, measurement framework | Building or pitching Burnout Radar |
| [docs/05-research](docs/05-research) | Population analytics methods, validation plan, annotated bibliography | Anyone making scientific or policy claims |
| [docs/06-governance](docs/06-governance) | Data protection, regulation and clinical safety, responsible AI | Anyone touching data, or answering "is this legal?" |
| [docs/07-business](docs/07-business) | Business model, pricing logic, go-to-market | Pitching |
| [docs/08-reference](docs/08-reference) | Verified facts register, glossary, open questions | Everyone, constantly |

## 3. Evidence conventions (important)

Every factual claim in these docs carries one of these tags. Do not put an untagged number in a pitch deck.

| Tag | Meaning |
|---|---|
| **[V]** | Verified against a source found during research on 2026-11-10. URL given in the [facts register](docs/08-reference/facts-and-figures.md). |
| **[V-2nd]** | Seen only in secondary coverage (news, law-firm blog, vendor guide). Plausible, check the primary source before citing. |
| **[M]** | Written from the author's background knowledge, not re-checked this session. Treat as a lead. Confirm authors, year, DOI and exact finding before citing. |
| **[A]** | Assumption or hypothesis (pricing, adoption, effect sizes). Never present as fact. |
| **[U]** | Unknown, to be found out. Tracked in [open questions](docs/08-reference/open-questions-and-todo.md). |

One correction to an earlier chat message: it said there are about 5.7M unpaid carers in the UK. The verified Census 2021 figure is about **5.0M in England and Wales** (4.7M England plus about 310k Wales) [V]. Use that.

## 4. Hard rules for the project

1. **Synthetic or consenting-team data only** in the hackathon build. No real third-party personal data, ever.
2. **Wellbeing, not diagnosis.** No product output may diagnose, score a clinical condition, or tell someone to change medication. See [regulatory doc](docs/06-governance/regulatory-and-clinical-safety.md).
3. **No individual-level data to employers.** Employers only ever see aggregates above a minimum group size. This is a design invariant, not a setting.
4. **No emotion inference from face or voice in the employment context.** Voice is used for transcription of what a carer *says*, not for inferring how they *feel* from acoustics.
5. **Every number in the pitch traces to the facts register.**

## 5. Immediate next actions

See [open questions and to-do](docs/08-reference/open-questions-and-todo.md). Top three:

1. Team decides: Carewell-led unified pitch, or Carewell only, or Burnout only.
2. Confirm team size and skills (drives scope in the [runbook](docs/01-hackathon/03-day-of-runbook.md)).
3. Re-check the Luma event page weekly for sponsors, prizes and judges. If a sponsor offers an API or credits, adapt the stack.
