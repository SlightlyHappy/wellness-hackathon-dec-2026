# carewell-api

Backend for the hackathon build. Runs on `slightly-computer`, exposed publicly through the
existing Cloudflare Tunnel, consumed by the Vercel PWA.

- Node 22, plain ESM JavaScript, Hono, built-in `node:sqlite`
- Binds `127.0.0.1:3100`; Cloudflare Tunnel and Tailscale reach it locally
- Synthetic data only

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/healthz` | liveness + DB check |
| GET | `/api/ping` | connectivity / CORS check |
| GET | `/` | service info |

Product endpoints (`/api/notes`, `/api/weeks/:week`, `/api/support`, `/api/aggregate/council`) land next.

## Local

```bash
npm install
cp .env.example .env
npm start          # http://127.0.0.1:3100
```

## Deploy

```powershell
./deploy.ps1
```

Copies `carewell/api` to `~/projects/wellness-hackathon/carewell/api` on the server, installs
deps, installs/restarts the `carewell-api` user service, and prints the health check.
`data/` and `.env` on the server are preserved.

Logs: `journalctl --user -u carewell-api -f`

## Cloudflare (already configured)

Public URL: **https://carewell-api.bearsystems.co.uk**

The `slightly_1` tunnel (`7a7d9873-af24-4f69-8f5e-be8fa53239b3`) has an ingress rule
`carewell-api.bearsystems.co.uk → http://127.0.0.1:3100`, plus a proxied CNAME to
`7a7d9873-af24-4f69-8f5e-be8fa53239b3.cfargotunnel.com`. No further dashboard work needed.

## Frontend env (Vercel)

```bash
# Next.js
NEXT_PUBLIC_API_BASE_URL=https://carewell-api.bearsystems.co.uk
# Vite
VITE_API_BASE_URL=https://carewell-api.bearsystems.co.uk
```

Add the Vercel production origin to `ALLOWED_ORIGINS` on the server when you want to stop
reflecting every origin. During the hackathon `*` is fine; the data is synthetic and the API
has no auth. Do not let the service worker cache `/api/*`.

## Trust boundary

No real personal data, ever. The DB is a local SQLite file on the server; keep it off git
(`data/` is ignored). The API key for the LLM/ASR providers lives in `.env` on the server only.
