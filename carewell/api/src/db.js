import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const dbPath = process.env.DB_PATH ?? resolve(process.cwd(), 'data/carewell.db')
mkdirSync(dirname(dbPath), { recursive: true })

export const db = new DatabaseSync(dbPath)
db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')

const now = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  created_at      TEXT NOT NULL DEFAULT (${now}),
  nation          TEXT NOT NULL DEFAULT 'england',
  la_code         TEXT,
  age_band        TEXT,
  employment_band TEXT,
  consents        TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS notes (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  captured_at    TEXT NOT NULL DEFAULT (${now}),
  source         TEXT NOT NULL CHECK (source IN ('voice','text')),
  transcript     TEXT,
  extraction     TEXT,
  model_version  TEXT,
  prompt_version TEXT
);
CREATE INDEX IF NOT EXISTS idx_notes_user_time ON notes(user_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS events (
  id             TEXT PRIMARY KEY,
  note_id        TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  type           TEXT NOT NULL,
  summary        TEXT NOT NULL,
  severity       TEXT NOT NULL DEFAULT 'unknown',
  confidence     REAL,
  evidence_start INTEGER,
  evidence_end   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_events_note ON events(note_id);

CREATE TABLE IF NOT EXISTS care_logs (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  care         TEXT NOT NULL,
  context      TEXT NOT NULL DEFAULT '',
  occurred_on  TEXT,
  captured_on  TEXT,
  saved_at     TEXT NOT NULL,
  factors      TEXT NOT NULL DEFAULT '[]',
  safety_flags TEXT NOT NULL DEFAULT '[]',
  tier_code    TEXT,
  tier_label   TEXT,
  tier_rule    TEXT,
  created_at   TEXT NOT NULL DEFAULT (${now})
);
CREATE INDEX IF NOT EXISTS idx_care_logs_user_saved ON care_logs(user_id, saved_at DESC);

CREATE TABLE IF NOT EXISTS biometric_daily (
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date           TEXT NOT NULL,
  source         TEXT NOT NULL DEFAULT 'synthetic',
  sleep_minutes  INTEGER,
  awakenings     INTEGER,
  resting_hr     INTEGER,
  hrv_ms         REAL,
  steps          INTEGER,
  active_minutes INTEGER,
  PRIMARY KEY (user_id, date, source)
);

CREATE TABLE IF NOT EXISTS weekly_load (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start    TEXT NOT NULL,
  drivers       TEXT NOT NULL DEFAULT '{}',
  strain        REAL,
  ci_low        REAL,
  ci_high       REAL,
  tier          TEXT,
  reasons       TEXT NOT NULL DEFAULT '[]',
  rule_ids      TEXT NOT NULL DEFAULT '[]',
  rule_version  TEXT,
  previous_tier TEXT,
  PRIMARY KEY (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS shares (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_type TEXT NOT NULL,
  recipient_id   TEXT,
  purpose        TEXT NOT NULL,
  granted_at     TEXT NOT NULL DEFAULT (${now}),
  revoked_at     TEXT
);

CREATE TABLE IF NOT EXISTS audit (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ts        TEXT NOT NULL DEFAULT (${now}),
  actor     TEXT,
  action    TEXT NOT NULL,
  object    TEXT,
  hash      TEXT,
  prev_hash TEXT
);

CREATE TABLE IF NOT EXISTS oauth_connections (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider      TEXT NOT NULL,
  mode          TEXT NOT NULL DEFAULT 'mock',
  access_token  TEXT,
  refresh_token TEXT,
  expires_at    TEXT,
  scopes        TEXT,
  connected_at  TEXT NOT NULL DEFAULT (${now}),
  revoked_at    TEXT,
  PRIMARY KEY (user_id, provider)
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${now}),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  provider     TEXT NOT NULL,
  started_at   TEXT NOT NULL DEFAULT (${now}),
  finished_at  TEXT,
  status       TEXT NOT NULL DEFAULT 'running',
  rows_written INTEGER NOT NULL DEFAULT 0,
  error        TEXT
);
`

// Columns added after the first release of the schema.
const EXTRA_COLUMNS = [
  ['oauth_states', 'code_verifier', 'TEXT'],
  ['oauth_connections', 'provider_user_id', 'TEXT'],
  ['biometric_daily', 'spo2_avg', 'REAL'],
  ['biometric_daily', 'respiratory_rate', 'REAL'],
  ['biometric_daily', 'skin_temp_c', 'REAL'],
  ['biometric_daily', 'sleep_efficiency', 'REAL'],
  ['biometric_daily', 'deep_sleep_minutes', 'INTEGER'],
  ['biometric_daily', 'rem_sleep_minutes', 'INTEGER'],
  ['biometric_daily', 'sleep_midpoint_minutes', 'INTEGER'],
]

function ensureColumn(table, column, declaration) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${declaration}`)
  }
}

export function initDb() {
  db.exec(SCHEMA)
  for (const [table, column, declaration] of EXTRA_COLUMNS) {
    ensureColumn(table, column, declaration)
  }
}

export const BIOMETRIC_FIELDS = [
  'sleep_minutes',
  'awakenings',
  'resting_hr',
  'hrv_ms',
  'steps',
  'active_minutes',
  'spo2_avg',
  'respiratory_rate',
  'skin_temp_c',
  'sleep_efficiency',
  'deep_sleep_minutes',
  'rem_sleep_minutes',
  'sleep_midpoint_minutes',
]

const NUMERIC = new Set([
  'sleep_minutes',
  'awakenings',
  'resting_hr',
  'hrv_ms',
  'steps',
  'active_minutes',
  'spo2_avg',
  'respiratory_rate',
  'skin_temp_c',
  'sleep_efficiency',
  'deep_sleep_minutes',
  'rem_sleep_minutes',
  'sleep_midpoint_minutes',
])

function clean(value) {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function upsertBiometricRows(userId, source, rows) {
  const stmt = db.prepare(`
    INSERT INTO biometric_daily (user_id, date, source, ${BIOMETRIC_FIELDS.join(', ')})
    VALUES (?, ?, ?, ${BIOMETRIC_FIELDS.map(() => '?').join(', ')})
    ON CONFLICT(user_id, date, source) DO UPDATE SET
      ${BIOMETRIC_FIELDS.map((f) => `${f} = COALESCE(excluded.${f}, biometric_daily.${f})`).join(',\n      ')}
  `)
  let written = 0
  for (const row of rows) {
    if (!row?.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue
    const values = BIOMETRIC_FIELDS.map((f) => (NUMERIC.has(f) ? clean(row[f]) : row[f] ?? null))
    if (values.every((v) => v === null)) continue
    stmt.run(userId, row.date, source, ...values)
    written += 1
  }
  return written
}
