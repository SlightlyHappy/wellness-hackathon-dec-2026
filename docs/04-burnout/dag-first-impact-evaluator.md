# DAG-first Impact Evaluator (Burnout Radar feature B13)

Status: design (planning). No code before kick-off. Concepts come from the Leeds MSc module YCHI5085M, Day 1: "Introduction to causal inference and directed acyclic graphs" (Dr Peter Tennant), and Day 2: "Using health datasets in statistical models" (Dr Paula Avello).

## 1. The problem it solves

Most workplace wellbeing vendors show correlations ("teams with fewer meetings report less exhaustion") and let HR read them as effects. Organisations then spend money on the wrong lever. Our evaluation module (B11) estimates the effect of an intervention such as a no-meeting day. **B13 forces the causal assumptions to be written down, checks them, and blocks the common mistakes before any number is shown.**

This is a differentiator: survey vendors do not do it, and a judge or NHS buyer who knows causal inference will notice.

## 2. Concepts the tool encodes (from the lectures)

| Concept | Meaning | What the tool does |
|---|---|---|
| Three tasks of data science | Description, prediction, causal inference are different tasks with different methods (Hernan et al. 2019, CHANCE [V, slides]) | Labels every output as describe, predict or causal, and uses different guard rails for each |
| Causal estimand | State exactly what effect you want | A form based on **PICOT**: population, intervention, comparator, outcome, time |
| DAG | Nodes are variables, arrows are assumed causal effects, no cycles, arrows say nothing about size or shape | A graph editor with observed variables (squares) and latent variables (circles) |
| Open and closed paths | Open paths transmit association; closed paths do not | Highlights open and closed paths between exposure and outcome |
| Confounding path | A common cause of exposure and outcome; open until conditioned on | Lists confounders and suggests the adjustment set |
| Collider path | Two arrows meeting at a variable; closed until you condition on the collider, then it opens | Warns when a chosen adjustment variable is a collider |
| Mediator | On the causal path from exposure to outcome | Warns that conditioning on a mediator closes a true causal path (overadjustment bias) and can also open collider bias |
| Table 2 fallacy | Interpreting coefficients of covariates as if they were causal effects (Westreich and Greenland 2013) | Reports only the coefficient for the exposure; refuses to present covariate coefficients as effects. A scoping review in the slides found 45% of 421 oral-health studies did this |
| Ten steps to draw a DAG | Draw early; state the question; state the context; get help; include all relevant variables, including unmeasured ones; temporal order; assume forward arcs unless confident otherwise; check against data; use it to build the model; share it | Built into the workflow (section 4) |
| Sensitivity analysis | Scrutinise assumptions | Prompts for sensitivity checks on unmeasured confounders |

## 3. Worked example 1: no-meeting Wednesday (Burnout Radar)

Estimand (PICOT): *effect of adopting a no-meeting Wednesday (intervention) versus no change (comparator) on the team-level exhaustion pulse (outcome) over 8 weeks (time) in teams of an organisation in 2027 (population and context).*

Variables (observed unless marked latent):
- **X** exposure: adopted no-meeting Wednesday
- **Y** outcome: team exhaustion pulse (self-report)
- **C1** team workload and seasonal peaks (for example quarter end): causes both adoption and exhaustion, so a **confounder**
- **C2** manager supportiveness: supportive managers adopt more *and* teams are less exhausted, so a **confounder**
- **C3** team size
- **M** after-hours work: X changes it and it changes Y, so a **mediator**
- **U** (latent) team culture: affects adoption and exhaustion; unmeasured, so residual bias is flagged
- **S** stays at the company: if you only analyse people who stayed, you condition on a possible **collider** (survivorship)

What the tool does with it:
- Suggests adjusting for C1, C2, C3.
- **Warns** not to adjust for M (it would remove part of the real effect) and not to restrict to S.
- Flags U as unmeasured confounding and asks for a sensitivity analysis.
- States the design that fits: ITS or DiD with a comparison group (see [methods](../05-research/population-analytics-methods.md)).

## 4. Worked example 2: Carer's Leave (shared with Carewell)

Estimand: effect of taking carer's leave on carer wellbeing at 12 weeks, among working carers in an organisation. Confounders: caring hours, income, employer flexibility. Mediator: unplanned absence. **Collider trap:** being in paid work. Restricting to people in work conditions on a variable caused by both caring intensity and health, which can create a spurious relationship (the "healthy worker" selection problem; compare the movie-star and birthweight examples in the lecture).

## 5. Workflow in the product

1. **State the question** with the PICOT form. The tool writes the estimand sentence.
2. **State the context:** who, where, when.
3. **Draw the DAG** in temporal order, with forward arcs on by default. Mark unmeasured variables as latent. Prompt: "Have you asked someone who knows this team?" (get help).
4. **Check:** the tool lists the confounding, collider and mediator paths and the suggested adjustment set.
5. **Lock the DAG** with a timestamp before the data are analysed. Later edits are versioned and visible. Never silently redrawn to get a result.
6. **Estimate** with the matching design (ITS, DiD, or regression with the stated adjustment set).
7. **Report** one effect, with an interval, an evidence label (describe, predict, causal), the assumptions, and the sensitivity analysis. Share the DAG.

## 6. Guard rails (refusals)

| Attempt | Tool response |
|---|---|
| Show a pre/post difference as an effect with no comparison group | Warn, label as "association only" |
| Adjust for a mediator or a collider | Warn with the reason and the path |
| Present covariate coefficients as effects | Block (Table 2 fallacy) |
| Use a prediction model's coefficients to explain causes | Block |
| Analyse a group below the minimum size | Refuse (privacy engine) |
| Edit the DAG after seeing results without a recorded reason | Flag in the audit log |

## 7. Implementation options (verify before choosing [M])

- A JavaScript port of the **dagitty** library runs in the browser and computes adjustment sets and d-separation. The R package dagitty is described in Textor et al. 2016, Int J Epidemiol (cited on the slides, which note it is from Leeds researchers among others) [V, slides].
- In Python, d-separation checks exist in networkx [M]; the DoWhy library covers identification and refutation [M].
- Hackathon version: a **pre-built DAG** for the no-meeting-day example with automatic adjustment set and warnings, rather than a full drag-and-drop editor.

## 8. Hackathon scope

| Tier | Item |
|---|---|
| P1 (lite) | Pre-built DAG, adjustment set, and the three warnings (mediator, collider, unmeasured confounder) shown in the HR evaluation view; one effect with interval from synthetic data |
| P2 | Editable DAG; PICOT form; locked DAG log |
| Cut first | Everything in P2 if behind at gate G1 |

## 9. Why judges and buyers will care

- It answers "how do you know it worked?" with a method, not a promise.
- It protects the buyer from acting on spurious correlations.
- It differentiates us from survey and dashboard vendors.

## 10. Risks and limits

| Risk | Mitigation |
|---|---|
| A DAG is only as good as its assumptions; a wrong DAG gives wrong adjustment sets | Make assumptions visible; require stated context; sensitivity analysis; involve domain experts |
| Users over-trust a green tick | Wording: "consistent with the stated assumptions", never "proved" |
| Scope creep | Lite version only on the day |
| Complexity for HR users | Plain-English explanations beside each warning; defaults |
