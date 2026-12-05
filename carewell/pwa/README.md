# Carewell front end

**Live:** https://carewell-pwa.vercel.app

A Vite app on Vercel. `vercel.json` rewrites `/api/*` to the Carewell API, so the browser only ever
sees the Vercel origin.

## What is here

| Route | What it is |
|---|---|
| `/` (signed out) | Marketing page: the problem, how it works, privacy, statutory support, install |
| `/` (signed in) | The carer app: This week, Check-in, Support, Profile |
| `/report.html` | Care evidence report: choose a route, select diary entries, print (explicitly not statutory) |
| `/council.html` | Synthetic council view with k=10 cell suppression |

The app is a single page with a hash router. The landing page becomes the app after a demo or
account choice, and nothing in the browser talks to the API host directly.

## Accounts and sign-in

- **Demo** — `POST /api/session` with `persona: carer-1`. No email, synthetic data.
- **Account** — name and email only, no password. The email hashes to a stable persona id
  (`u-xxxxxxxx`), the API seeds it, and the session token is kept in `localStorage`.
  Production would send a magic link instead.
- **Local-first** — if the API is unreachable, the demo and account still open on this device.
  Records save to IndexedDB under the account's own database (`carewell-<userId>`).
- **Saved care logs stay on the device.** Diaries live in IndexedDB (`carewell-<userId>`) and are never uploaded to `carewell-api`, so two visitors never see each other's entries even when both try the demo (which seeds five fictional entries once per browser via `demo-seed.mjs`). Sign-out clears the session token while keeping local records for `Continue as <name>`.
- **Check-in & smart reading (`extract.mjs` + `api/conversation.mjs`):** On-device keyword and date rules always run as the authoritative baseline for pre-ticked factors and immediate safety alarms. When `OPENROUTER_API_KEY` is configured on Vercel (`OPENROUTER_MODEL`, default `google/gemini-2.5-flash-lite`), fictional check-in notes are also sent statelessly to `/api/conversation` for grounded follow-up questions, recap summaries (`careSummary` / `impactSummary`) and advisory factor/safety hints (`?local=1` forces on-device only). The check-in supports multi-turn Q&A, `End check-in` with a conversational recap, one-click `Save log` / `Change something`, repeat-occurrence linking (`View earlier care log`), local `About you` carer context, and on-device `Voice settings`.
- Sign-in survives a reload only while a session exists or the demo flag is set. Signing out returns to the landing page.

The API accepts any valid persona id (`^[a-z0-9-]{2,40}$`), which is what makes the passwordless
account flow possible without new backend auth.

## The weekly model

The carer confirms factors and safety flags on the draft. `tier.mjs` uses distinct factors from
Monday-based weeks and applies R1–R6 in order; safety flags always win. A backdated entry is
tiered against the week it describes, while the home card evaluates the current week. The
prototype relies on the carer to flag safety concerns and never treats silence as safety. The
strain reading is a prompt, not a diagnosis.

## Care evidence report

`/report.html` turns selected diary entries into supporting evidence for a specific route: council
carer's assessment, council direct payment, NHS Continuing Healthcare, NHS personal health budget,
or Carer's Allowance. The route copy, official links and review prompts live in
`report-core.mjs`; the underlying research is in `../docs/carer-evidence-reports.md`.

The report is assembled on the device. It is explicit that the council, NHS or DWP makes the
decision, that it may cover only part of the care provided, and that it is not a statutory report.
When a connected device session is present, an opt-in **Include device signals** checkbox adds a
clearly labelled `Device signals (synthetic demo data)` summary (sleep debt, resting heart rate,
HRV and activity) to both screen and print views with a non-clinical caveat; device signals are
never sent to `/api/report`. Printing uses the browser dialog; the app never uploads or emails the
report.

The optional **Group entries with AI** step posts only the selected `ref`, `care`, `context` and
dates to `/api/report` and validates the response against the same contract in the browser. If the
endpoint, model or validation is unavailable it falls back to the source diary. `api/report.mjs` is
the Vercel function; it uses `CAREWELL_REPORT_*` or falls back automatically to `OPENROUTER_API_KEY`
and `OPENROUTER_MODEL` (live in production).

## Voice check-in (ElevenLabs)

When `ELEVENLABS_API_KEY` is set, the check-in shows a **Talk** button. `MediaRecorder` captures
the note, `/api/voice?kind=stt` sends it to ElevenLabs Scribe, the transcript is submitted through
the normal check-in flow, and replies are spoken back through `/api/voice?kind=tts` (Flash TTS,
default voice Alice). The key stays server-side; `ELEVENLABS_VOICE_ID` overrides the voice.

- **Hands-free** re-arms the mic after each spoken reply. Recording stops after ~1.4 s of silence
  (or 30 s), and **Stop voice** interrupts playback.
- If voice is unavailable or a call fails, the check-in falls back to typing and the existing
  on-device `speechSynthesis`.
- Audio goes to ElevenLabs for transcription/synthesis; neither endpoint stores it. Use fictional
  notes in the demo. A production deployment needs processor terms and a DPIA.
- Free-tier keys have a character budget; a long demo can exhaust TTS. Rotate a key that has been
  shared in chat.

## Server connection

On Vercel the app calls same-origin `/api/*`. For a local server, either run `npm run dev` (the Vite
dev server proxies `/api` to the deployed API) or pass `?api=http://127.0.0.1:3100` to a static
server.

The app fetches `/api/biometrics` (28 days plus features) and `/api/providers` only. Profile →
Connected signals can connect a provider in demo mode (`POST /api/connect/:provider`).

## Run locally

```powershell
cd carewell/pwa
npm install
npm run dev        # http://localhost:5173, /api proxied to carewell-api
npm run build      # dist/ for Vercel
```

The source is also servable by any static file server (`python -m http.server 8000`), which is how
the end-to-end tests run.

## Tests

```powershell
npm.cmd --prefix carewell/tests test       # 53 unit tests: tier, extraction, holdout, conversation, voice, OpenRouter/OpenAI & report guards
npm.cmd --prefix carewell/tests run test:e2e  # 24 Playwright tests across iPhone 13 & Pixel 7 viewports
```

The Playwright suite runs at iPhone 13 and Pixel 7 viewports against a static server (one worker,
because the test server is single-threaded). It covers the PWA manifest, seeded demo diary, sample
chips, conversational recap + edit + repeat-occurrence linking, carer profile & voice settings,
safety-flag overrides, live-suggestion hints, Profile connected device state, account
creation/sign-out, and the evidence report including wearable summary, offline mode and AI grouping
fallback.

## Deploy

Pushes to `main` build `carewell/pwa` (`npm run build`) and deploy directly to Vercel **Production**
(`https://carewell-pwa.vercel.app`), alongside serverless functions `api/conversation.mjs` and
`api/report.mjs` (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`). Feature branches build preview
deployments behind Vercel authentication.

The service worker uses runtime caching: navigations network-first with a cache fallback, assets
stale-while-revalidate, `/api/*` never cached. Bump the cache name in `sw.js` when the routing
changes.

## Known limits

- Accounts are an email hash, not authentication. Anyone who knows the email can recreate the
  session; there is no server-side user table or magic link yet. Care logs are local-only, so the
  session grants device signals, not diary access.
- Biometrics and provider connections are synthetic. No vendor credentials are configured.
- There is no cloud backup: clearing site data removes the diary. The evidence report is
  supporting evidence, not a clinical assessment or a benefit decision.
- The demo photography comes from the Framer project's placeholder imagery. Replace or license it
  before any public production use. Satoshi is served under the Fontshare free licence.
- The council view is static demo data; production would read only the aggregate gate.
- Consent toggles are demo preferences, not an auditable consent record.
