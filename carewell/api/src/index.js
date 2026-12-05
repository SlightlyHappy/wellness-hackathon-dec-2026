import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { db, initDb } from './db.js'

const PORT = Number(process.env.PORT ?? 3100)
const HOST = process.env.HOST ?? '127.0.0.1'
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

initDb()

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
    allowHeaders: ['content-type', 'x-demo-key'],
    maxAge: 600,
  }),
)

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
    version: '0.1.0',
    syntheticOnly: true,
    docs: ['/healthz', '/api/ping'],
  }),
)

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
