# Open Wearables bridge (MVP)

Self-hosted Open Wearables `0.11.0` for the two-app MVP:

- **Carewell PWA** — signup, consent, dashboard.
- **Open Wearables Connect** — reads Apple Health / Health Connect on the phone and syncs to this deployment.

Open Wearables is the collector and store. Carewell reads it server-to-server and never exposes its API key to the browser.

## Status: deployed 2026-12-05

Six containers are up on `slightly-computer` (`ow-app`, `ow-worker`, `ow-beat`, `ow-frontend`, `ow-db`, `ow-redis`). The admin login, a test user, an invitation code and an API key were verified. The API key is stored server-side in `carewell/api/.env` as `OPEN_WEARABLES_API_KEY`; it is not in git.

## Public URLs

| Service | URL | Local bind |
|---|---|---|
| API (phones + Carewell API) | `https://ow-api.bearsystems.co.uk` | `127.0.0.1:8100` |
| Developer portal | `https://ow.bearsystems.co.uk` | `127.0.0.1:3101` |

Both are fronted by the existing `slightly_1` Cloudflare Tunnel. Nothing else is published on the host.

## What runs

| Container | Image | Role |
|---|---|---|
| `ow-app` | `themomentum/open-wearables-backend:0.11.0` | FastAPI + migrations |
| `ow-worker` | same | Celery worker (syncs, imports) |
| `ow-beat` | same | Celery scheduler |
| `ow-frontend` | `themomentum/open-wearables-frontend:0.11.0` | SvelteKit portal |
| `ow-db` | `postgres:18` | unified data model |
| `ow-redis` | `redis:8` | Celery broker/cache |

The stack runs on its own Docker subnet `10.231.3.0/24`. The host's default address pools were
exhausted by the existing containers; this avoids touching any of them.

## Deploy / upgrade

```bash
cd ~/projects/open-wearables
docker compose pull
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:8100/openapi.json >/dev/null && echo API_OK
```

First start applies migrations and creates the admin from `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). The seed only runs while no developer account exists.

Logs: `docker compose logs -f app worker beat`

Backup:

```bash
mkdir -p backups
docker exec ow-db pg_dump -U open-wearables open-wearables | gzip > "backups/ow-$(date +%F).sql.gz"
```

## First login

The admin account is seeded on first start from `.env`:

```bash
grep '^ADMIN_EMAIL=' .env
grep '^ADMIN_PASSWORD=' .env
```

Open `https://ow.bearsystems.co.uk`, sign in, then **Settings → Credentials** for API keys and
**Users → Connect Mobile App** to generate an invitation code for the Connect App.

## Data flow

```
Apple Health / Health Connect
        │  (Connect App, mobile SDK)
        ▼
Open Wearables API  ──►  PostgreSQL (ow-db)
        ▲
        │  API key, server-to-server
Carewell API (slightly-computer)
        ▲
        │  bearer session
Carewell PWA (Vercel)
```

Cloud wearables (Oura, WHOOP, Withings, Garmin) skip the phone app: Open Wearables authorises against the vendor cloud and pulls server-to-server.

## Connect App invitation flow

1. Create a user in Open Wearables (portal, or `POST /api/v1/users`).
2. Generate a single-use code: `POST /api/v1/users/{user_id}/invitation-code`.
3. The PWA shows the API URL and the code (or a QR).
4. The user installs Open Wearables Connect, enters the URL + code, grants Health permissions.
5. The app syncs in the background to this deployment.

The Carewell API should proxy steps 1–2 so the Open Wearables admin/API key never reaches the PWA.

## Limits (MVP)

- Connect App core is free for **5 users**; more needs Enterprise or the white-label add-on.
- The app is **beta** (TestFlight/APK); public store release is pending.
- Free app is branded **Open Wearables**, not Carewell.
- Samsung Health needs Developer Mode; use **Health Connect** on Android instead.
- iOS HealthKit needs a physical device.
- Data residency is wherever this box runs. The current home server is not UK-hosted; move to a UK VPS before real personal data.

## Security

- `.env` holds the DB password, `SECRET_KEY`, admin password and provider secrets. Keep it `chmod 600`, never commit it.
- The portal is public. Use a strong `ADMIN_PASSWORD`; with `ENVIRONMENT=production` the default is refused.
- Postgres and Redis are internal-only (no host ports).
- The Carewell PWA never gets the Open Wearables API key, only a single-use invitation code.
