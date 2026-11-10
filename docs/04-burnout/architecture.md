# Burnout Radar: Architecture

Shares the privacy and analytics core with [Carewell](../03-carewell/architecture.md). This doc specifies the connectors, the two-plane design and the privacy engine in detail.

## 1. Design invariants (non-negotiable)

| # | Invariant | Enforced by |
|---|---|---|
| I1 | No individual-level data, score or flag is ever returned to an employer user | Query allow-list; no code path; contract |
| I2 | Org outputs only for groups with n >= k (k >= 10 default; floor in code) | Privacy engine, fail-closed |
| I3 | Calendar integration reads metadata only: times, durations, attendee count, recurrence | Connector scopes; unit tests |
| I4 | No content analysis (titles, bodies, chat) | Not requested in OAuth scopes |
| I5 | Participation is voluntary, revocable, with deletion | Consent service; deletion job |
| I6 | Outcome measure is self-reported; behaviour is exposure, not diagnosis | Data model |
| I7 | Every organisational query is logged and visible to staff representatives | Audit log + governance dashboard |

## 2. Logical architecture (two planes)

```mermaid
flowchart TB
  subgraph Sources
    CAL[Calendar APIs: metadata scopes only]
    PULSE[Weekly pulse: in-app]
    WEAR[Optional: wearable import]
  end
  subgraph Private[Private plane: per employee]
    ING[Connector workers]
    NORM[Feature builder: meeting load, fragmentation, after-hours]
    BASE[Personal baseline + digest engine]
    EXP[Micro-experiment engine]
    VAULT[(Employee vault: RLS, encrypted)]
  end
  subgraph Gate[Aggregation gate]
    CONS[Consent + purpose filter]
    GRP[Group assignment: coarse group codes]
    PRIV[Privacy engine: k-threshold, suppression, DP]
    BUD[(Privacy budget ledger)]
  end
  subgraph Org[Organisation plane]
    ANA[(Aggregate store)]
    MOD[Models: multilevel, ITS, DiD]
    DASH[HR dashboard + governance dashboard]
    API[Approved query API]
  end
  CAL --> ING --> NORM --> VAULT
  PULSE --> VAULT
  WEAR --> VAULT
  VAULT --> BASE
  VAULT --> EXP
  VAULT --> CONS --> GRP --> PRIV --> ANA --> MOD --> DASH
  PRIV --> BUD
  API --> PRIV
  DASH --> API
```

The org plane has **no database credentials** to the private plane. It receives only the outputs of the gate.

## 3. Connectors

| Source | Scope | Data read | Never read |
|---|---|---|---|
| Google Calendar | read-only, free/busy and event metadata where possible | start, end, duration, number of attendees, recurrence flag, all-day flag | title, description, attendee emails, location, attachments |
| Microsoft Graph Calendar | `Calendars.ReadBasic` or equivalent minimal scope [M, verify] | same | same |
| Wearables (optional) | user-initiated file import or vendor OAuth | daily sleep duration, resting HR | raw sensor streams, location |
| Pulse | in-app | 3 items weekly | n/a |

Connector hardening:
- Tokens stored encrypted; refresh handled server-side; revoke on delete.
- Unit tests assert the HTTP requests contain only allowed fields (`fields=` masks) and responses are stripped before persistence.
- A "data inventory" page is generated from code (single source of truth), so the UI cannot drift from reality.

## 4. Feature builder

Per employee-week features (stored in the vault):

| Feature | Definition |
|---|---|
| `meeting_hours` | Sum of duration of events with attendee_count >= 2 |
| `b2b_blocks` | Count of event sequences with gap < 5 min and length >= 3 |
| `focus_blocks_2h` | Count of >= 2 h windows within working hours with no events |
| `after_hours_events` | Events starting outside the user's declared working hours |
| `fragmentation_index` | 1 - (longest free block / total free time), working hours only |
| `late_events` | Events ending after 20:00 local (configurable) |
| `pulse_exhaustion`, `pulse_control`, `pulse_support` | Self-report items, 1 to 5 |

Working hours are declared by the user (respects part-time and flexible patterns). Defaulting to 9 to 17 would systematically penalise carers, shift workers and part-timers: a fairness failure noted in [ethics](../06-governance/ethics-and-responsible-ai.md).

## 5. Privacy engine (shared service)

### 5.1 Responsibilities

1. **Eligibility:** only users with the relevant purpose consent contribute.
2. **Grouping:** coarse group codes (team, function, site, tenure band). Group membership is HR-supplied but the engine only sees codes, not names.
3. **Minimum group size:** release only when count >= k. `k` is fixed per tenant above a code-level floor.
4. **Complementary suppression:** if suppressing one cell would let a viewer infer it by subtraction from totals, suppress additional cells.
5. **Noise:** add calibrated noise to counts and sums before computing means (Laplace or Gaussian mechanism, following the differential privacy framework [M: Dwork et al. 2006; Dwork and Roth 2014]).
6. **Budget ledger:** track cumulative privacy loss per tenant per period; refuse queries when exhausted.
7. **Query allow-list:** only pre-defined statistics (counts, means, quantiles, regression coefficients) with fixed binning. No free-form SQL, no arbitrary filters, no dashboards that permit unlimited slicing.
8. **Time smoothing:** release rolling windows to prevent single-week differencing.

### 5.2 Why not rely only on k-anonymity?

k-anonymity and similar syntactic methods can fail to give strong guarantees in particular cases, and differential privacy provides a formal bound on information leakage [V-2nd: summaries of Li et al. and Domingo-Ferrer and Sanchez]. We use both: k as a policy floor everyone understands, DP as the mathematical guarantee.

### 5.3 Parameters (starting points [A], tune with a privacy specialist)

| Parameter | Default | Rationale |
|---|---|---|
| `k_min` | 10 | Common practice floor; HR-configurable upward only |
| epsilon per release | 0.5 to 1 per statistic [A] | Utility vs. protection |
| Budget per tenant per quarter | e.g. epsilon_total = 8 [A] | Bounded cumulative loss |
| Smoothing | 4-week rolling | Reduces week-to-week differencing |
| Winsorisation | 1st and 99th percentile before sums | Bounded sensitivity |

### 5.4 Threat model

| Threat | Example | Control |
|---|---|---|
| Small-team inference | HR filters to a team of 4 | k floor, suppression |
| Differencing | Query team A and org minus A | Complementary suppression, budget |
| Composition over time | Repeated queries average out noise | Budget ledger, smoothing |
| Insider access | Admin reads DB | Plane separation, RLS, audit, key separation |
| Manager coercion to share | "Show me your digest" | Contractual prohibition; no export of individual digest to third parties without friction; employee education |
| Linkage with HR data | HR combines dashboard with rosters | Group codes only; DPIA; contractual; DP noise limits |
| Re-identification via outliers | One person with extreme load | Winsorisation; quantile bins |

## 6. Statistical layer

| Task | Method | Output |
|---|---|---|
| Group aggregation validity | ICC(1) and ICC(2), within-group agreement [M: Bliese 2000; LeBreton and Senter 2008] | Flag whether group means are meaningful |
| Exposure to outcome | Multilevel regression: exhaustion ~ meeting load + control + support + covariates + (1 | group) [M: Gelman and Hill 2007] | Effect sizes with intervals |
| Small-group estimates | Partial pooling to stabilise estimates | Shrunk group means |
| Intervention evaluation | Interrupted time series [V-2nd: Bernal, Cummins, Gasparrini 2017] for single rollouts; staggered DiD [V-2nd: Callaway and Sant'Anna] for phased rollouts | Effect with CI, pre-trend diagnostics |
| Measurement invariance | Multi-group CFA across groups (e.g., part-time vs. full-time) [M] | Whether comparisons are fair |

Details in [population analytics methods](../05-research/population-analytics-methods.md).

## 7. Micro-experiment engine (stretch)

- Within-person randomised blocks (e.g., two weeks with a no-meeting morning vs. two without), randomised order, washout.
- Bayesian estimate for the individual with credible interval; conclusion states "not enough evidence yet" when appropriate.
- Pooled (consented) results update priors for everyone (partial pooling), enabling "what works for people like you" without revealing individuals.
- Links to the JITAI framework (distal outcome, proximal outcomes, decision points, tailoring variables, decision rules) [V-2nd: Nahum-Shani et al. 2018].

## 8. Hackathon slice

| Production | Hackathon version |
|---|---|
| OAuth calendar connectors | A synthetic calendar generator that emits the same metadata schema; one real connector only if time permits (team member consenting) |
| Full privacy engine with DP budget | Implemented core: k-threshold, suppression, Laplace noise on counts and means, budget counter, differencing test |
| Multilevel model | PyMC/bambi or statsmodels mixed model on synthetic data; show shrinkage plot |
| ITS/DiD | Run on synthetic data with a seeded effect; show recovery |
| Governance dashboard | One page listing what is collected, group-size policy, last 10 org queries |

## 9. Technology notes

Same stack as Carewell ([§4](../03-carewell/architecture.md)). Additional libraries:

- Python: `statsmodels`, `pymc` or `bambi`, `numpy`, `pandas`, `scipy`. Differential privacy: a vetted library (e.g. OpenDP) if time; otherwise a clearly documented Laplace mechanism with unit tests.
- Calendar: official Google/Microsoft client libraries.
- Job scheduling: lightweight queue (cron + worker) for weekly feature building.

## 10. Production hardening backlog

1. Independent security review of plane separation and key management.
2. Formal DP accounting by a specialist; publish a privacy whitepaper.
3. Third-party DPIA and works-council consultation templates.
4. Accessibility audit.
5. SOC 2 / ISO 27001 roadmap.
6. Anti-gaming monitoring (e.g., sudden calendar changes tied to dashboards).
