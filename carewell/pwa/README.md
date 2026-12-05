# Carewell PWA

**Live demo:** https://carewell-pwa.vercel.app

The public frontend is Vercel-only. `vercel.json` rewrites `/api/*` to the backend, so the browser
never sees the infrastructure hostname.

The prototype uses a built-in conversational responder. Enter a fictional care note, answer the follow-up, review the draft, and save it. Start a second check-in on the same device and mention the same person or topic to exercise local history.

The carer confirms factors and safety flags on the draft. The rules in `tier.mjs` use distinct factors from Monday-based weeks and apply R1–R6 in order. Safety flags apply to the check-in that recorded them. The saved tier is a snapshot. The prototype relies on the carer to flag safety concerns and never infers that silence means safety.

## Care summary

Open `/report.html` (linked from the header) for a printable carer-written summary: check-ins,
incidents, safety flags and device signals. It is explicitly **not a statutory report**; unpaid
carers have no routine reporting duty, and paid carers should follow their employer’s policy.

## Council view

Open `/council.html` (linked at the bottom of the carer app) for the synthetic council dashboard:
area tier shares, k=10 cell suppression and a drill-down refusal. It is static demo data; the
production view reads only the aggregate gate.

## Server connection

On Vercel the PWA calls same-origin `/api/*`; `vercel.json` proxies it to the backend. For a local
static server, pass `?api=http://127.0.0.1:3100` (or `window.CAREWELL_API_BASE`).

On load it creates a demo session (`carer-1`), fetches `/api/biometrics` and `/api/providers`, and
mirrors saved care logs to `/api/care-logs`. IndexedDB stays the local cache; if the API is
unreachable the PWA stays in local mode and keeps working.

## Run locally

From the repository root:

```powershell
python -m http.server 8000 --directory carewell/pwa
```

Open http://localhost:8000. Use the live HTTPS URL for testing on another device.

Try “I was up twice with Dad last night”, answer “Three nights this week”, then edit and save the draft. Reload and enter “Dad needed help again” to see the link to the saved log.

## Run the tests

From the repository root in a separate terminal:

```powershell
npm.cmd --prefix carewell/tests test
npm.cmd --prefix carewell/tests ci
npm.cmd --prefix carewell/tests run test:e2e
```

The end-to-end suite uses installed Microsoft Edge and starts its own local Python server. Its phone-sized viewports cover the web flow. Check home-screen installation, keyboard dictation, and audible playback on physical phones.

## Preview on Vercel

Set the project Root Directory to `carewell/pwa`, Framework Preset to **Other**, and serve the root directory as static files. Use the same preview URL when testing saved history. A different browser, device, or preview hostname has its own storage.

- On iPhone, open the URL in Safari and use **Share → Add to Home Screen**.
- On Android, open the URL in Chrome and use the browser menu to install.

Check that the app launches from the home screen, keyboard dictation enters editable text, a local English voice reads replies when available, and a saved log remains visible after closing and reopening. The service worker caches app files. Care logs are stored in IndexedDB until deleted or cleared by the browser.

## Test OpenAI locally

Run this from the repository root. Carewell reads `OPENAI_API_KEY` from the existing local `carewell/api/.env`, or from your terminal if the file has no key. Open **http://127.0.0.1:8001** for the live test.

```powershell
node carewell/openai/server.mjs
```

Use fictional notes. OpenAI receives the dialogue and up to two selected 500-character history excerpts, then classifies the follow-up topic and suggests factors and safety flags. Carewell uses support-only reply templates, and the carer confirms signals before the local rules evaluate the tier. The local server only listens on this computer. The static Vercel PWA uses the built-in responder.
