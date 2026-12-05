import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

function loadSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET
  const file = resolve(process.cwd(), 'data/session.secret')
  try {
    return readFileSync(file, 'utf8').trim()
  } catch {
    const secret = randomBytes(32).toString('hex')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, secret, { mode: 0o600 })
    return secret
  }
}

const secret = loadSecret()

function sign(payload) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function issueToken(userId) {
  const payload = Buffer.from(userId, 'utf8').toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyToken(token) {
  const [payload, signature] = String(token ?? '').split('.')
  if (!payload || !signature) return null
  const expected = sign(payload)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return Buffer.from(payload, 'base64url').toString('utf8')
}

export async function requireUser(c, next) {
  const header = c.req.header('authorization') ?? ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : null
  const userId = token ? verifyToken(token) : null
  if (!userId) return c.json({ error: 'unauthorized' }, 401)
  c.set('userId', userId)
  await next()
}
