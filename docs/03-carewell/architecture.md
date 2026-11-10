# Carewell: Architecture

Two views: **(1) Hackathon build** (what we make in about 5 hours) and **(2) Production target** (what an NHS or council buyer will ask about). Keep them aligned: the hackathon build is a thin slice of the production design, not a throwaway.

## 1. Principles

1. **Private by default; share by explicit consent.** Individual data is visible only to the carer unless they share.
2. **Rules first, LLM second.** Anything with legal or financial consequence (eligibility) is deterministic and testable. The LLM extracts and explains; it does not decide.
3. **Everything explainable.** Every inference stores its inputs, rule ids or retrieved passages, model version and prompt version.
4. **Aggregate through one gate.** All population outputs pass a single privacy engine. No other code path may query individual rows for organisational views.
5. **Region-pinned processing.** Production: UK/EU region, contractual zero data retention with model providers, DPA in place.
6. **Synthetic data only for the hackathon.**

## 2. Logical architecture

```mermaid
flowchart LR
  subgraph Client
    A[Carer app: web / PWA]
  end
  subgraph Edge[API layer]
    B[Auth + consent service]
    C[Capture API: audio/text]
  end
  subgraph Core[Private core]
    D[ASR service]
    E[Extraction service: LLM + schema validation]
    F[Safety flagger: rules + classifier]
    G[Strain engine]
    H[Eligibility rules engine]
    I[KB retrieval: curated UK support KB]
    J[(Primary DB: per-user, RLS)]
    K[(Audit log: append-only)]
  end
  subgraph Agg[Aggregate plane]
    L[Consent filter]
    M[Privacy engine: k-threshold, suppression, DP noise]
    N[(Analytics store: pseudonymised, tenant-scoped)]
    O[Statistical models: multilevel / MRP / ITS]
  end
  subgraph Orgs[Organisation views]
    P[Council / NHS dashboard]
    Q[Employer dashboard]
    R[Research export: approved queries]
  end
  A --> B --> C --> D --> E --> F
  E --> J
  F --> J
  G --> J
  H --> I
  H --> J
  J --> K
  J --> L --> M --> N --> O
  M --> P
  M --> Q
  O --> R
  A --> G
  A --> H
```

Key invariant: arrows from `J` to organisational views must pass through `L` and `M`. No direct connection.

## 3. Components

### 3.1 Client (carer app)
- Progressive web app (installable, works on phones). React-based single-page UI.
- Recording via browser MediaRecorder; upload as short audio segments (<60 s).
- Text input alternative; large type; high contrast; keyboard and screen-reader support.
- Local-only draft until the user taps "Save to log".

### 3.2 Auth and consent
- Hackathon: magic-link or demo login with pre-seeded personas.
- Production: OIDC (e.g., NHS login for health integrations, plus email/passwordless for non-NHS use), step-up for sharing.
- **Consent service** stores purposes (e.g., `share_with_gp`, `contribute_to_area_stats`, `employer_aggregate`) as separate, revocable, versioned records. Purposes are checked at query time.

### 3.3 ASR service
- Hosted Whisper-family model [V: trained on 680,000 hours of labelled audio per the Whisper paper]; accent-specific word-error-rates are not established in sources we found, so we **measure our own** on a diverse test set [U].
- Output: transcript with word timestamps; user can correct before extraction.
- Production: consider on-device or UK-region inference to avoid sending raw audio abroad.

### 3.4 Extraction service
- LLM call with **JSON-schema-constrained output** (see [product spec](product-spec.md) schema); schema validated server-side; one retry on failure; failure surfaces to the user as "I couldn't read that, please edit".
- Prompt versioned in repo; no free-text fields reach downstream rules.
- Spans: each extracted event carries `evidence_span` so the UI can highlight source text (supports trust and error review).
- Guardrails: instruction to not infer beyond text; unknown values stay `unknown`.

### 3.5 Safety flagger
- Two layers: (a) keyword/phrase rules for crisis language and safeguarding signals; (b) LLM classifier as secondary. Recall prioritised over precision.
- Effect is *only*: show crisis resources, suggest talking to a professional, and log the event. No automated escalation to third parties. Escalation pathways are defined with clinical safety input ([doc](../06-governance/regulatory-and-clinical-safety.md)).

### 3.6 Strain engine
- Transparent weighted model over weekly drivers ([product spec](product-spec.md) §6).
- Computes personal baseline (rolling median and MAD over the carer's own history) so that "higher than your usual" is the key output.
- Output includes driver contributions and an uncertainty interval. Calibration is done against validated short-form measures in a pilot.

### 3.7 Eligibility rules engine
- Declarative rules (YAML/JSON) evaluated by a small deterministic engine; unit-tested with golden cases.
- Reads the KB entry for citation text. LLM, if used, only paraphrases the KB text; output is filtered so that every sentence must be traceable to a KB passage (simple citation check).

### 3.8 Primary data store
- Postgres with **row-level security** keyed to user id; separate schemas for `private` and `analytics`.
- Pseudonymous user ids in analytics; mapping held in a restricted vault table (production: separate service and key).

### 3.9 Audit log
- Append-only (hash-chained) record of consent changes, sharing events, organisational queries, model/prompt versions used.

### 3.10 Privacy engine (shared with Burnout Radar)
Full spec in [burnout architecture](../04-burnout/architecture.md) §5. Summary:
- Minimum group size `k` (default 10; configurable per buyer within a floor).
- Cell suppression and complementary suppression to stop differencing.
- Calibrated noise (differential privacy) on counts and means released to organisations; privacy budget tracked per tenant per period.
- Query allow-list, not free SQL.

### 3.11 Statistical models (aggregate plane)
- Hackathon: multilevel (partial pooling) estimate of carer load by area on synthetic data; show shrinkage and credible intervals.
- Production: small-area estimation using poststratification to Census-based strata (MRP), interrupted time series for rollout evaluation, difference-in-differences for staggered rollouts ([methods](../05-research/population-analytics-methods.md)).

## 4. Hackathon technology choices

| Layer | Choice | Reason | Alternative |
|---|---|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind; shadcn components | Fast to build; deploys easily | Vite + React |
| API | Next.js route handlers (or FastAPI service for data-science code) | Single deploy; Python only where stats need it | Hono/Express |
| DB | Managed Postgres + pgvector; RLS on | Relational + embeddings in one | SQLite for local |
| ASR | Hosted Whisper-family API | Quick, robust | Browser SpeechRecognition |
| LLM | One frontier model via an AI gateway using provider/model strings; structured outputs; AI SDK for streaming | Fast iteration; provider swap | Direct provider SDK |
| Stats | Python (statsmodels, PyMC or bambi for multilevel; numpy/pandas) in a small service or notebook-exported JSON | Standard toolkits | R |
| Privacy | Custom TypeScript or Python module with unit tests; DP via a vetted library if time (e.g., OpenDP or Google DP) | Show the guarantee | Simple Laplace noise |
| Charts | Recharts or Observable Plot | Quick | D3 |
| Hosting | Vercel (functions + Postgres via marketplace) or equivalent | One-click deploy | Fly.io/Render |
| Repo and CI | GitHub; lint and tests on push | | |

Check installed package docs at build time for API details (frameworks change quickly). Do not rely on remembered signatures.

## 5. Data model (core tables)

```
users(id, created_at, nation, la_code, age_band, employment_band, consents jsonb)
cared_for(id, user_id, relationship, age_band, primary_need_category)  -- coarse categories only
notes(id, user_id, captured_at, source, transcript_encrypted, extraction jsonb, model_version, prompt_version)
events(id, note_id, type, summary, severity, confidence, evidence_span)
weekly_load(id, user_id, week_start, drivers jsonb, strain numeric, ci_low, ci_high)
eligibility_runs(id, user_id, ran_at, rule_set_version, results jsonb, kb_snapshot_hash)
shares(id, user_id, recipient_type, recipient_id, purpose, granted_at, revoked_at)
audit(id, ts, actor, action, object, hash, prev_hash)
-- analytics schema
a_week_user(pseudo_id, la_code, age_band, emp_band, week_start, strain, care_hours_band, consent_area_stats boolean)
```

Notes:
- `cared_for` stores coarse categories only (no diagnoses beyond a broad need category) to limit sensitive data about a third party.
- Free text (transcripts) is the highest-risk field. Retain by default for the shortest period needed and offer delete-on-extraction.

## 6. Synthetic data generator (hackathon, important)

A generator creating about 2,000 synthetic carers with realistic marginal distributions, a latent strain process, and seeded area effects so that the multilevel model has structure to recover. Document the generating assumptions in the repo and label all charts "synthetic".

- Margins drawn from published Census 2021 summaries where available [V-2nd]; otherwise declared assumptions [A].
- Seeded ground truth (e.g., a rollout effect in 5 of 20 areas) allows demonstration of ITS/DiD recovering a known effect: this is the "measurably" proof.
- Generator also creates 30 labelled voice-note transcripts for the extraction eval set (written by teammates, not scraped).

## 7. Evaluation harness

| Component | Test | Metric |
|---|---|---|
| Extraction | 30 labelled notes; per-field comparison | Precision/recall/F1 per event type; schema-valid rate |
| Safety flagger | Labelled crisis/non-crisis phrases | Recall at fixed precision |
| Eligibility engine | Golden cases at rule boundaries | 100% pass (deterministic) |
| Citation checker | Sentence-level traceability | % sentences supported |
| Privacy engine | Differencing attack simulations | No re-identification by subtraction; noise error vs. group size |
| Stats | Recovery of seeded effects | Bias and coverage of intervals |

## 8. Production architecture notes (for buyer due diligence)

| Concern | Approach |
|---|---|
| Hosting | UK region (London) cloud; separate VPC; private networking to DB |
| Environments | dev, test, staging, prod; no real data outside prod |
| Secrets/keys | Cloud KMS; per-tenant keys for analytics store |
| Identity | OIDC; MFA for staff; SSO for org users |
| Logging | Structured; PII-scrubbed; retained per policy |
| Monitoring | Latency, error rate, LLM output validity, drift on extraction quality |
| Model risk | Version pinning; shadow evaluation before upgrade; rollback plan |
| Backups/DR | Daily encrypted backups; tested restore; RPO/RTO set per contract |
| Certifications | Cyber Essentials Plus, ISO 27001 roadmap, DSPT, DTAC pack, DCB0129 hazard log ([regulatory](../06-governance/regulatory-and-clinical-safety.md)) |
| Interoperability | FHIR resources for exports (e.g., Observation, CarePlan) as roadmap [M] |

## 9. Failure modes and responses

| Failure | Detection | Response |
|---|---|---|
| ASR error changes meaning | Confidence below threshold; user correction rate | Show transcript for edit before extraction |
| LLM returns invalid JSON | Schema validator | Retry once, then manual entry fallback |
| Hallucinated entitlement | Citation checker fails | Remove sentence; show only rule results |
| Privacy engine misconfiguration | Unit tests, canary queries | Fail closed: return suppression |
| Provider outage | Health check | Fallback model; queue; degrade to manual log |
| Consent revoked | Revocation event | Remove from analytics next cycle; tombstone |

## 10. Open design questions

1. On-device vs. server ASR for privacy? Trade-off: accuracy and cost.
2. Do we store transcripts at all? Option: extract and discard audio and text, keeping structured fields only.
3. Separate processors for the council and employer tenants? Likely yes in production.
4. Data controller roles: carer as data subject; Carewell as controller for the app; councils/employers as separate controllers for any shared outputs. Needs legal review ([privacy doc](../06-governance/privacy-and-data-protection.md)).
