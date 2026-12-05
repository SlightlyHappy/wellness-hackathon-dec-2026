# Carewell front end

**Live:** https://carewell-pwa.vercel.app

A Vite app on Vercel. `vercel.json` rewrites `/api/*` to the Carewell API, so the browser only ever
sees the Vercel origin.

## What is here

| Route | What it is |
|---|---|
| `/` (signed out) | Marketing page: the problem, how it works, privacy, statutory support, install |
| `/` (signed in) | The carer app: This week, Check-in, Support, Profile |
| `/report.html` | Optional, carer-written care summary (printable, explicitly not statutory) |
| `/council.html` | Synthetic council view with k=10 cell suppression |

The app is a single page with a hash router. The landing page becomes the app after a demo or
account choice, and nothing in the browser talks to the API host directly.

## Accounts and sign-in

- **Demo** — `POST /api/session` with `persona: carer-1`. No email, synthetic data.
- **Account** — name and email only, no password. The email hashes to a stable persona id
  (`u-xxxxxxxx`), the API seeds it, and the session token is kept in `localStorage`.
  Production would send a magic link instead.
- **Local-first** — if the API is unreachable, the demo and account still open on this device.
  Records save to IndexedDB under the account's own database (`carewell-<userId>`). Signing out
  clears the session but keeps the local records for `Continue as <name>`.
- Sign-in survives a reload only while a session exists or the demo flag is set. Signing out
  returns to the landing page.

The API accepts any valid persona id (`^[a-z0-9-]{2,40}$`), which is what makes the passwordless
account flow possible without new backend auth.

## The weekly model

The carer confirms factors and safety flags on the draft. `tier.mjs` uses distinct factors from
Monday-based weeks and applies R1–R6 in order; safety flags always win. The saved tier is a
snapshot, while the home card evaluates the current week. The prototype relies on the carer to
flag safety concerns and never treats silence as safety. The strain reading is a prompt, not a
diagnosis.

## Server connection

On Vercel the app calls same-origin `/api/*`. For a local server, either run `npm run dev` (the Vite
dev server proxies `/api` to the deployed API) or pass `?api=http://127.0.0.1:3100` to a static
server.

The app fetches `/api/biometrics` (28 days plus features), `/api/providers` and `/api/care-logs`.
Profile → Connected signals can connect a provider in demo mode (`POST /api/connect/:provider`).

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
npm.cmd --prefix carewell/tests test       # unit: tier, conversation, OpenAI guard
npm.cmd --prefix carewell/tests run test:e2e
```

The Playwright suite runs at iPhone 13 and Pixel 7 viewports against a static server. It covers the
PWA manifest, the demo, the full check-in → draft → save → reload path (including offline),
safety-flag overrides, the live-suggestion path, and account creation/sign-out.

## Deploy

Push to the branch: Vercel builds `carewell/pwa` with `npm run build` and serves `dist`. Pushing
creates a **preview**; promote it to production with the deployment id (`create_deployment` with
`target: "production"`). Preview URLs are behind Vercel authentication, so test the production
alias.

The service worker uses runtime caching: navigations network-first with a cache fallback, assets
stale-while-revalidate, `/api/*` never cached. Bump the cache name in `sw.js` when the routing
changes.

## Known limits

- Accounts are an email hash, not authentication. Anyone who knows the email can recreate the
  session; there is no server-side user table or magic link yet.
- Biometrics and provider connections are synthetic. No vendor credentials are configured.
- The council view is static demo data; production would read only the aggregate gate.
- Consent toggles are demo preferences, not an auditable consent record.
