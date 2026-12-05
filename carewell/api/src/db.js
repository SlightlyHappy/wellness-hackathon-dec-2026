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
`

export function initDb() {
  db.exec(SCHEMA)
}
