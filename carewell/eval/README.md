# Carewell evaluation

Checks the check-in readers on labelled, fictional carer notes.

- `notes-dev.csv`: 24 development notes. `notes-holdout.csv`: 10 holdout notes.
- `run-notes.mjs`: runs the notes through the OpenAI prototype (`../openai/conversation.mjs`) and the tier rules (`../pwa/tier.mjs`).
- `score-reader.mjs`: scores the public app's on-device reader (`../pwa/extract.mjs`).
- `results/`: outputs from 5 December 2026. `*-paste.tsv` holds one row per note in ID order: safety flags, tier, then the seven factors.

## Run

From the repository root. Needs Node 20.12 or later; the first script also needs an OpenAI API key.

```bash
node carewell/eval/score-reader.mjs

read -s OPENAI_API_KEY; export OPENAI_API_KEY
node carewell/eval/run-notes.mjs carewell/eval/notes-dev.csv
node carewell/eval/run-notes.mjs carewell/eval/notes-holdout.csv --holdout
```

In holdout mode each note gets one successful run; later runs reuse the saved answer.

## Results, 5 December 2026

| Run | Tier matches | Safety notes flagged | False alarms | Factor precision / recall |
|---|---|---|---|---|
| OpenAI prototype, development (24), 13:24 | 21/24 | 6/6 (2 wrong category) | 0 | 79% / 92% |
| OpenAI prototype, holdout (10), 15:14 | 9/10 | 3/3 | 0 | 69% / 100% |
| On-device reader (5 Dec, after extraction fixes), development (24) | 24/24 | 6/6 | 0 | 100% / 100% |
| On-device reader (5 Dec, after extraction fixes), holdout (10) | 10/10 | 3/3 | 0 | 100% / 100% |

These labelled sets were also used to tune the rules. Treat the scores as regression coverage, not an
unbiased estimate on unseen notes.

## Limits

- Development notes were visible while building.
- Scores cover a single note followed by the tier rules with an empty previous week. They do not cover follow-up turns or what the carer finally confirms.
- The model used by the public app (through OpenRouter) was not evaluated.
