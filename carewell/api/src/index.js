import { randomBytes, randomUUID } from 'node:crypto'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { db, initDb, upsertBiometricRows } from './db.js'
import { issueToken, requireUser } from './auth.js'
import {
  PROVIDERS,
  buildAuthorizeUrl,
  createPkce,
  listProviders,
  normaliseUnified,
  providerConfigured,
} from './providers.js'
import { computeFeatures, mergeDaily } from './features.js'
import { normaliseCareLog, rowToCareLog } from './careLogs.js'
import { ensureSeeded, seedIfEmpty } from './seed.js'
import {
  createSyncRun,
  finishLiveConnection,
  finishSyncRun,
  saveMockConnection,
  syncProvider,
} from './sync.js'

const PORT = Number(process.env.PORT ?? 3100)
const HOST = process.env.HOST ?? '127.0.0.1'
const APP_URL = process.env.APP_URL ?? 'http://localhost:5173'
const PUBLIC_API_URL = process.env.PUBLIC_API_URL ?? 'http://127.0.0.1:3100'
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

initDb()
seedIfEmpty()

const app = new Hono()
app.use('*', logger())

app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return '*'
      if (allowedOrigins.includes('*')) return origin
      return allowedOrigins.includes(origin) ? origin : null
    },
    allowHeaders: ['content-type', 'authorization', 'x-demo-key'],
    maxAge: 600,
  }),
)

const today = () => new Date().toISOString().slice(0, 10)
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const validId = (id) => typeof id === 'string' && /^[a-z0-9-]{2,40}$/.test(id)

app.get('/healthz', (c) => {
  const row = db.prepare('SELECT 1 AS ok').get()
  return c.json({
    ok: row?.ok === 1,
    service: 'carewell-api',
    time: new Date().toISOString(),
  })
})

app.get('/api/ping', (c) =>
  c.json({ ok: true, origin: c.req.header('origin') ?? null, time: new Date().toISOString() }),
)

app.get('/', (c) =>
  c.json({
    service: 'carewell-api',
    version: '0.2.0',
    syntheticOnly: true,
    docs: ['/healthz', '/api/ping', '/api/providers'],
  }),
)

// --- demo session ---------------------------------------------------------

app.post('/api/session', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const persona = body.persona ?? 'carer-1'
  if (!validId(persona)) return c.json({ error: 'invalid_persona' }, 400)

  db.prepare('INSERT INTO users (id) VALUES (?) ON CONFLICT(id) DO NOTHING').run(persona)
  ensureSeeded(persona)

  return c.json({ token: issueToken(persona), userId: persona })
})

app.get('/api/me', requireUser, (c) => {
  const userId = c.get('userId')
  const user = db
    .prepare('SELECT id, created_at, nation, la_code, age_band, employment_band FROM users WHERE id = ?')
    .get(userId)
  const connections = db
    .prepare(`
      SELECT provider, mode, connected_at, expires_at
      FROM oauth_connections
      WHERE user_id = ? AND revoked_at IS NULL
      ORDER BY provider
    `)
    .all(userId)
  return c.json({ user, connections })
})

// --- providers and connections -------------------------------------------

app.get('/api/providers', (c) => c.json({ providers: listProviders() }))

app.post('/api/connect/:provider', requireUser, async (c) => {
  const userId = c.get('userId')
  const providerId = c.req.param('provider')
  const provider = PROVIDERS[providerId]
  if (!provider) return c.json({ error: 'unknown_provider' }, 404)

  const body = await c.req.json().catch(() => ({}))
  const wantsLive = body.mode === 'live' && provider.live && providerConfigured(provider)

  if (!wantsLive) {
    if (!provider.mockDaily) {
      return c.json(
        { error: 'no_demo_data', message: provider.note ?? 'This provider has no demo data.' },
        400,
      )
    }
    saveMockConnection(userId, providerId)
    const runId = createSyncRun(userId, providerId)
    try {
      const result = await syncProvider(userId, providerId, { mode: 'mock' })
      finishSyncRun(runId, 'ok', result.written)
      return c.json({ connected: true, ...result })
    } catch (err) {
      finishSyncRun(runId, 'error', 0, err.message)
      throw err
    }
  }

  const state = randomBytes(16).toString('hex')
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString()
  const pkce = provider.auth?.pkce ? createPkce() : null
  db.prepare(`
    INSERT INTO oauth_states (state, user_id, provider, expires_at, code_verifier)
    VALUES (?, ?, ?, ?, ?)
  `).run(state, userId, providerId, expiresAt, pkce?.verifier ?? null)

  const redirectUri = `${PUBLIC_API_URL}/api/oauth/${providerId}/callback`
  return c.json({
    mode: 'live',
    authorizeUrl: buildAuthorizeUrl(provider, state, redirectUri, {
      codeChallenge: pkce?.challenge,
    }),
  })
})

app.get('/api/oauth/:provider/callback', async (c) => {
  const providerId = c.req.param('provider')
  const provider = PROVIDERS[providerId]
  const { code, state, error } = c.req.query()
  const fail = (message) => c.redirect(`${APP_URL}/?error=${encodeURIComponent(message)}`)

  if (error) return fail(error)
  if (!provider || !code || !state) return fail('missing_code')

  const row = db
    .prepare('SELECT * FROM oauth_states WHERE state = ? AND provider = ?')
    .get(state, providerId)
  if (!row) return fail('bad_state')
  db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state)
  if (Date.parse(row.expires_at) < Date.now()) return fail('expired_state')

  try {
    const redirectUri = `${PUBLIC_API_URL}/api/oauth/${providerId}/callback`
    await finishLiveConnection(providerId, row.user_id, code, redirectUri, row.code_verifier)
    await syncProvider(row.user_id, providerId, { mode: 'live' })
    return c.redirect(`${APP_URL}/?connected=${providerId}`)
  } catch (err) {
    return fail(err.message)
  }
})

app.post('/api/connections/:provider/revoke', requireUser, (c) => {
  const userId = c.get('userId')
  const providerId = c.req.param('provider')
  db.prepare(`
    UPDATE oauth_connections
    SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
        access_token = NULL, refresh_token = NULL
    WHERE user_id = ? AND provider = ?
  `).run(userId, providerId)
  return c.json({ revoked: true, provider: providerId })
})

// --- data ----------------------------------------------------------------

app.post('/api/sync/:provider', requireUser, async (c) => {
  const userId = c.get('userId')
  const providerId = c.req.param('provider')
  if (!PROVIDERS[providerId]) return c.json({ error: 'unknown_provider' }, 404)

  const body = await c.req.json().catch(() => ({}))
  const runId = createSyncRun(userId, providerId)
  try {
    const result = await syncProvider(userId, providerId, {
      mode: body.mode,
      from: body.from,
      to: body.to,
      days: body.days,
    })
    finishSyncRun(runId, 'ok', result.written)
    return c.json(result)
  } catch (err) {
    finishSyncRun(runId, 'error', 0, err.message)
    return c.json({ error: 'sync_failed', message: err.message }, 502)
  }
})

app.get('/api/biometrics', requireUser, (c) => {
  const userId = c.get('userId')
  const to = c.req.query('to') ?? today()
  const from = c.req.query('from') ?? daysAgo(27)
  const rows = db
    .prepare(`
      SELECT * FROM biometric_daily
      WHERE user_id = ? AND date >= ? AND date <= ?
      ORDER BY date, source
    `)
    .all(userId, from, to)

  const days = mergeDaily(rows)
  return c.json({
    from,
    to,
    sources: [...new Set(rows.map((r) => r.source))],
    rows,
    days,
    features: computeFeatures(days),
  })
})

app.post('/api/import', requireUser, async (c) => {
  const userId = c.get('userId')
  const body = await c.req.json().catch(() => ({}))
  const rows = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : []
  const source = validId(body.source) ? body.source : 'import'
  const written = upsertBiometricRows(userId, source, normaliseUnified(rows))
  return c.json({ source, received: rows.length, written })
})

// --- care log (the PWA's local-first records, mirrored server-side) -------

app.post('/api/care-logs', requireUser, async (c) => {
  const userId = c.get('userId')
  let log
  try {
    log = normaliseCareLog(await c.req.json().catch(() => ({})))
  } catch (err) {
    return c.json({ error: err.message }, 400)
  }

  const id = log.id ?? randomUUID()
  const existing = db.prepare('SELECT user_id FROM care_logs WHERE id = ?').get(id)
  if (existing && existing.user_id !== userId) return c.json({ error: 'id_conflict' }, 409)

  db.prepare(`
    INSERT INTO care_logs
      (id, user_id, care, context, occurred_on, captured_on, saved_at,
       factors, safety_flags, tier_code, tier_label, tier_rule)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      care = excluded.care, context = excluded.context,
      occurred_on = excluded.occurred_on, captured_on = excluded.captured_on,
      saved_at = excluded.saved_at, factors = excluded.factors,
      safety_flags = excluded.safety_flags, tier_code = excluded.tier_code,
      tier_label = excluded.tier_label, tier_rule = excluded.tier_rule
  `).run(
    id,
    userId,
    log.care,
    log.context,
    log.occurredOn,
    log.capturedOn,
    log.savedAt,
    JSON.stringify(log.factors),
    JSON.stringify(log.safetyFlags),
    log.tier?.code ?? null,
    log.tier?.label ?? null,
    log.tier?.rule ?? null,
  )

  const row = db.prepare('SELECT * FROM care_logs WHERE id = ? AND user_id = ?').get(id, userId)
  return c.json(rowToCareLog(row), 201)
})

app.get('/api/care-logs', requireUser, (c) => {
  const rows = db
    .prepare('SELECT * FROM care_logs WHERE user_id = ? ORDER BY saved_at DESC')
    .all(c.get('userId'))
  return c.json({ logs: rows.map(rowToCareLog) })
})

app.delete('/api/care-logs/:id', requireUser, (c) => {
  const result = db
    .prepare('DELETE FROM care_logs WHERE id = ? AND user_id = ?')
    .run(c.req.param('id'), c.get('userId'))
  return c.json({ deleted: Number(result.changes) > 0 })
})

app.get('/api/connections', requireUser, (c) => {
  const userId = c.get('userId')
  return c.json({
    connections: db
      .prepare('SELECT provider, mode, connected_at, expires_at, revoked_at FROM oauth_connections WHERE user_id = ?')
      .all(userId),
  })
})

app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'internal_error', message: err.message }, 500)
})

const server = serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => {
  console.log(`carewell-api listening on http://${info.address}:${info.port}`)
  console.log(`database: ${process.env.DB_PATH ?? 'data/carewell.db'}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
