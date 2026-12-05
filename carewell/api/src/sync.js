import { randomUUID } from 'node:crypto'
import { db, upsertBiometricRows } from './db.js'
import {
  PROVIDERS,
  exchangeCode,
  refreshAccessToken,
} from './providers.js'

function today() {
  return new Date().toISOString().slice(0, 10)
}

function daysAgo(n) {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
}

export function defaultRange(days = 60) {
  return { from: daysAgo(days - 1), to: today() }
}

export function profileForUser(userId) {
  if (userId === 'carer-3') return 'crisis'
  if (userId === 'carer-1') return 'strain'
  return 'stable'
}

export function getConnection(userId, provider) {
  return db
    .prepare(
      'SELECT * FROM oauth_connections WHERE user_id = ? AND provider = ? AND revoked_at IS NULL',
    )
    .get(userId, provider)
}

export function saveMockConnection(userId, provider) {
  db.prepare(`
    INSERT INTO oauth_connections (user_id, provider, mode, connected_at)
    VALUES (?, ?, 'mock', strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(user_id, provider) DO UPDATE SET
      mode = 'mock', access_token = NULL, refresh_token = NULL,
      expires_at = NULL, provider_user_id = NULL, revoked_at = NULL,
      connected_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
  `).run(userId, provider)
}

export function saveLiveConnection(userId, provider, token, scopes) {
  const expiresIn = Number(token.expires_in)
  const expiresAt = Number.isFinite(expiresIn)
    ? new Date(Date.now() + expiresIn * 1000).toISOString()
    : null
  db.prepare(`
    INSERT INTO oauth_connections
      (user_id, provider, mode, access_token, refresh_token, expires_at, scopes,
       provider_user_id, connected_at)
    VALUES (?, ?, 'live', ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(user_id, provider) DO UPDATE SET
      mode = 'live', access_token = excluded.access_token,
      refresh_token = excluded.refresh_token, expires_at = excluded.expires_at,
      scopes = excluded.scopes, provider_user_id = excluded.provider_user_id,
      revoked_at = NULL,
      connected_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
  `).run(
    userId,
    provider,
    token.access_token ?? null,
    token.refresh_token ?? null,
    expiresAt,
    scopes ?? null,
    token.userid ?? token.user_id ?? null,
  )
}

async function usableConnection(userId, providerId) {
  const provider = PROVIDERS[providerId]
  const connection = getConnection(userId, providerId)
  if (!connection || connection.mode !== 'live' || !provider?.fetchDaily) return null

  const expired = connection.expires_at && Date.parse(connection.expires_at) < Date.now() + 60_000
  if (!expired) return connection

  if (!connection.refresh_token || !provider.auth) return null
  const refreshed = await refreshAccessToken(provider, connection)
  saveLiveConnection(userId, providerId, refreshed, connection.scopes)
  return getConnection(userId, providerId)
}

export async function syncProvider(userId, providerId, options = {}) {
  const provider = PROVIDERS[providerId]
  if (!provider) throw new Error(`unknown provider: ${providerId}`)

  const range = options.from && options.to
    ? { from: options.from, to: options.to }
    : defaultRange(options.days ?? 60)

  const connection = getConnection(userId, providerId)
  let mode = 'mock'
  let rows = []

  const wantsLive = options.mode === 'live' || connection?.mode === 'live'
  if (wantsLive) {
    const usable = await usableConnection(userId, providerId)
    if (!usable) throw new Error('not_connected')
    mode = 'live'
    rows = await provider.fetchDaily(usable, range.from, range.to)
  }

  if (mode === 'mock') {
    if (!provider.mockDaily) throw new Error('no_demo_data')
    rows = provider.mockDaily(range.from, range.to, { profile: profileForUser(userId) })
  }

  const written = upsertBiometricRows(userId, providerId, rows)
  return {
    provider: providerId,
    mode,
    from: range.from,
    to: range.to,
    rows: rows.length,
    written,
  }
}

export async function finishLiveConnection(providerId, userId, code, redirectUri, codeVerifier) {
  const provider = PROVIDERS[providerId]
  if (!provider?.auth) throw new Error('provider has no OAuth configuration')
  const token = await exchangeCode(provider, code, redirectUri, codeVerifier)
  saveLiveConnection(userId, providerId, token, provider.auth.scopes.join(' '))
  return token
}

export function createSyncRun(userId, provider) {
  const id = randomUUID()
  db.prepare('INSERT INTO sync_runs (id, user_id, provider) VALUES (?, ?, ?)').run(
    id,
    userId,
    provider,
  )
  return id
}

export function finishSyncRun(id, status, rowsWritten = 0, error = null) {
  db.prepare(`
    UPDATE sync_runs
    SET finished_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
        status = ?, rows_written = ?, error = ?
    WHERE id = ?
  `).run(status, rowsWritten, error, id)
}
