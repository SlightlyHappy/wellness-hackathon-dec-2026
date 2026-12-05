# carewell-api

Backend for the hackathon build. Runs on `slightly-computer`, exposed publicly through the
existing Cloudflare Tunnel, consumed by the Vercel PWA.

- Node 22+, plain ESM JavaScript, Hono, built-in `node:sqlite`
- Binds `127.0.0.1:3100`; Cloudflare Tunnel and Tailscale reach it locally
- Synthetic data only
- OAuth tokens and provider secrets live here, never in the browser

## Current state (5 Dec, 12:25 UTC)

**Done:** session auth, 11-provider catalog, live OAuth for Oura / Withings / WHOOP, mock sync,
7/28-day features, JSON import, care-log mirror for the PWA, Open Wearables bridge key.

**Not built:** notes/extract, server-side tier engine (the PWA currently runs the tier rules),
support finder, council aggregate, PWA deploy. Do not assume the API surface covers them yet.

Tests: `npm test` — 16 passing. Live: `https://carewell-api.bearsystems.co.uk/healthz`.

## Architecture

```
PWA (Vercel) ──Bearer──► carewell-api ──adapter──► provider cloud
                              │
                              ├── biometric_daily (normalised)
                              ├── features.js (7/28-day baselines)
                              └── oauth_connections (tokens)
```

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/session` | `{persona}` → `{token, userId}` (demo bearer) |
| GET | `/api/me` | user + connected providers |
| GET | `/api/providers` | device catalog with live/mock status |
| POST | `/api/connect/:provider` | connect; mock mode seeds 60 days, live returns an authorize URL |
| GET | `/api/oauth/:provider/callback` | exchange code, store tokens, redirect to `APP_URL` |
| POST | `/api/connections/:provider/revoke` | disconnect + wipe tokens |
| POST | `/api/sync/:provider` | pull/normalise/upsert; body `{from,to,days,mode}` |
| GET | `/api/biometrics?from=&to=` | raw rows, merged daily series, computed features |
| POST | `/api/import` | `{source, rows[]}` — universal CSV/JSON escape hatch |
| POST | `/api/care-logs` | upsert a PWA care log for the session user |
| GET | `/api/care-logs` | list the session user's care logs |
| DELETE | `/api/care-logs/:id` | delete one care log |
| GET | `/api/connections` | provider connections for the session user |
| GET | `/healthz` | liveness + DB check |

All `/api/*` except `/api/session`, `/api/ping`, `/api/providers` need
`Authorization: Bearer <token>`.

## Providers

| Provider | Status | Notes |
|---|---|---|
| `mock` | demo | deterministic data, no credentials |
| `oura` | live-capable | full OAuth + fetch adapter; set `OURA_CLIENT_ID`/`OURA_CLIENT_SECRET` |
| `withings` | live-capable | OAuth + nonce/signature exchange + sleep normaliser |
| `whoop` | live-capable | OAuth + form exchange + recovery/sleep normaliser |
| `google-health` | mock | Fitbit/Pixel; replaces dead Fitbit Web API |
| `garmin` | partner | demo data only; Health API needs approval |
| `dexcom` | partner | glucose not ingested yet |
| `apple-health`, `health-connect`, `samsung-health` | on-device | not reachable from a PWA |
| `fitbit-legacy` | legacy | turned off 2 Nov 2026 |

`POST /api/connect/:provider` with `{"mode":"mock"}` works for every provider that has demo data.
With `{"mode":"live"}` Oura, Withings and WHOOP are accepted once their credentials are set.

### Turning on live OAuth

Create the app in the vendor dashboard, register the exact redirect URI, then add the keys to
`.env` on the server and restart.

| Provider | Redirect URI | Scopes | Notes |
|---|---|---|---|
| Oura | `https://carewell-api.bearsystems.co.uk/api/oauth/oura/callback` | `daily heartrate spo2 personal` | PKCE S256 is generated server-side |
| Withings | `https://carewell-api.bearsystems.co.uk/api/oauth/withings/callback` | `user.info,user.metrics,user.activity,user.sleepevents` | set `WITHINGS_DEMO=true` to auto-login the vendor demo user (no device needed) |
| WHOOP | `https://carewell-api.bearsystems.co.uk/api/oauth/whoop/callback` | `offline read:recovery read:cycles read:sleep read:profile` | `offline` is required for refresh |

```bash
OURA_CLIENT_ID=...
OURA_CLIENT_SECRET=...
WITHINGS_CLIENT_ID=...
WITHINGS_CLIENT_SECRET=...
WITHINGS_DEMO=true
WHOOP_CLIENT_ID=...
WHOOP_CLIENT_SECRET=...
```

`APP_URL` must be the deployed PWA URL, because the callback redirects there after a successful
connection. `PUBLIC_API_URL` must be the public API URL, because it is sent to the vendor as the
redirect base.

## Open Wearables bridge

The phone bridge (Apple Health / Health Connect) is a self-hosted Open Wearables deployment at
`https://ow-api.bearsystems.co.uk`. This API holds its key server-side:

```bash
OPEN_WEARABLES_URL=https://ow-api.bearsystems.co.uk
OPEN_WEARABLES_API_KEY=...
```

The bridge endpoints (`/api/bridge/invite`, `/status`, `/revoke`) are the next slice. The PWA must
never receive `OPEN_WEARABLES_API_KEY`; it gets a single-use invitation code instead. See
[docs/03-carewell/openwearables-bridge.md](../../docs/03-carewell/openwearables-bridge.md).

## Local

```bash
npm install
cp .env.example .env
npm test          # 16 tests, node --test
npm run seed      # 3 personas, 60 days each
npm start         # http://127.0.0.1:3100
```

## Deploy

```powershell
./deploy.ps1
```

Copies `carewell/api` to `~/projects/wellness-hackathon/carewell/api` on the server, installs
deps, runs the tests, installs/restarts the `carewell-api` user service, and prints the health
check. `data/` and `.env` on the server are preserved.

Logs: `journalctl --user -u carewell-api -f`

## Cloudflare (already configured)

Public URL: **https://carewell-api.bearsystems.co.uk**

The `slightly_1` tunnel has an ingress rule `carewell-api.bearsystems.co.uk → http://127.0.0.1:3100`
plus a proxied CNAME to `7a7d9873-af24-4f69-8f5e-be8fa53239b3.cfargotunnel.com`.

## Frontend env (Vercel)

```bash
NEXT_PUBLIC_API_BASE_URL=https://carewell-api.bearsystems.co.uk   # Next.js
VITE_API_BASE_URL=https://carewell-api.bearsystems.co.uk          # Vite
```

## Rules

- No real personal data. Synthetic only until a DPIA exists.
- Wellbeing, not diagnosis. Device data is a load/trend signal, never a clinical output.
- No emotion inference from voice, face, or biometrics.
- Tokens never leave the server; the PWA only ever holds a demo session token.
- `data/` (SQLite, session secret) is gitignored.
