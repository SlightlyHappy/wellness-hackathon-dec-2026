import { pathToFileURL } from 'node:url'
import { db, initDb, upsertBiometricRows } from './db.js'
import { mockDaily } from './providers.js'

const PERSONAS = [
  { id: 'carer-1', nation: 'england', la_code: 'E09000001', age_band: '45-54', employment_band: 'full_time', profile: 'strain' },
  { id: 'carer-2', nation: 'england', la_code: 'E09000002', age_band: '55-64', employment_band: 'part_time', profile: 'stable' },
  { id: 'carer-3', nation: 'wales', la_code: 'W06000001', age_band: '65-74', employment_band: 'retired', profile: 'crisis' },
]

const PROFILE_FOR = Object.fromEntries(PERSONAS.map((p) => [p.id, p.profile]))

function today() {
  return new Date().toISOString().slice(0, 10)
}

function daysAgo(n) {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
}

export function seedUser(userId, profile = 'stable', days = 60) {
  const meta = PERSONAS.find((p) => p.id === userId) ?? {
    id: userId,
    nation: 'england',
    la_code: null,
    age_band: null,
    employment_band: null,
  }

  db.prepare(`
    INSERT INTO users (id, nation, la_code, age_band, employment_band)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `).run(meta.id, meta.nation, meta.la_code, meta.age_band, meta.employment_band)

  const rows = mockDaily('oura', daysAgo(days - 1), today(), { profile })
  return upsertBiometricRows(userId, 'oura', rows)
}

export function ensureSeeded(userId) {
  const row = db
    .prepare('SELECT COUNT(*) AS n FROM biometric_daily WHERE user_id = ?')
    .get(userId)
  if (row.n > 0) return 0
  return seedUser(userId, PROFILE_FOR[userId] ?? 'stable')
}

export function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS n FROM users').get()
  if (row.n > 0) return 0
  let written = 0
  for (const persona of PERSONAS) {
    written += seedUser(persona.id, persona.profile)
  }
  return written
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  initDb()
  const written = seedIfEmpty()
  console.log(written ? `seeded ${written} biometric rows` : 'database already seeded')
}
