import { createHash, createHmac, randomBytes } from 'node:crypto'

const DAY_MS = 86_400_000

export function createPkce() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

function num(value) {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function secsToMin(value) {
  const n = num(value)
  return n == null ? null : Math.round(n / 60)
}

function msToMin(value) {
  const n = num(value)
  return n == null ? null : Math.round(n / 60_000)
}

/**
 * Minutes since midnight of the sleep midpoint. UTC, not the user's local day:
 * good enough for a relative regularity signal, not for display.
 */
function midpointMinutes(start, end) {
  const a = Date.parse(start)
  const b = Date.parse(end)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  const m = new Date((a + b) / 2)
  return m.getUTCHours() * 60 + m.getUTCMinutes()
}

function hashSeed(input) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dateRange(from, to) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return []
  const days = []
  for (let t = start; t <= end; t += DAY_MS) days.push(new Date(t).toISOString().slice(0, 10))
  return days
}

/**
 * Deterministic, plausible daily data so every provider has a demo mode.
 * `profile` bends the last week (strain) or fortnight (crisis).
 */
export function mockDaily(providerId, from, to, options = {}) {
  const profile = options.profile ?? 'stable'
  const end = Date.parse(`${to}T00:00:00Z`)
  const rows = []
  for (const date of dateRange(from, to)) {
    const t = Date.parse(`${date}T00:00:00Z`)
    const rnd = mulberry32(hashSeed(`${providerId}|${date}`))
    const weekday = new Date(t).getUTCDay()
    const weekend = weekday === 0 || weekday === 6
    const ageDays = (end - t) / DAY_MS

    let sleep = 390 + rnd() * 120 + (weekend ? 25 : 0)
    let awakenings = Math.round(rnd() * 4)
    let rhr = 56 + rnd() * 12
    let hrv = 30 + rnd() * 35
    let steps = 3500 + rnd() * 7000
    let active = 15 + rnd() * 50
    let spo2 = 95 + rnd() * 3.5
    let resp = 12 + rnd() * 4
    let skin = 33 + rnd() * 1.5

    if (profile === 'strain' && ageDays < 7) {
      sleep *= 0.7
      hrv *= 0.8
      rhr += 6
      awakenings += 2
      steps *= 0.6
    }
    if (profile === 'crisis' && ageDays < 14) {
      sleep *= 0.55
      hrv *= 0.7
      rhr += 10
      awakenings += 3
      steps *= 0.5
      spo2 -= 1
    }

    rows.push({
      date,
      sleep_minutes: Math.round(sleep),
      awakenings,
      resting_hr: Math.round(rhr),
      hrv_ms: Math.round(hrv * 10) / 10,
      steps: Math.round(steps),
      active_minutes: Math.round(active),
      spo2_avg: Math.round(spo2 * 10) / 10,
      respiratory_rate: Math.round(resp * 10) / 10,
      skin_temp_c: Math.round(skin * 10) / 10,
      sleep_efficiency: Math.round((82 + rnd() * 13) * 10) / 10,
      deep_sleep_minutes: Math.round(55 + rnd() * 70),
      rem_sleep_minutes: Math.round(55 + rnd() * 70),
      sleep_midpoint_minutes: Math.round(180 + rnd() * 90),
    })
  }
  return rows
}

export function normaliseOura(payload = {}) {
  const days = new Map()
  const touch = (day) => {
    if (!days.has(day)) days.set(day, { date: day })
    return days.get(day)
  }

  // One main sleep per day: keep the longest period.
  const sleeps = [...(payload.sleep ?? [])]
    .filter((s) => s?.day)
    .sort((a, b) => (b.total_sleep_duration ?? 0) - (a.total_sleep_duration ?? 0))
  const seen = new Set()
  for (const s of sleeps) {
    if (seen.has(s.day)) continue
    seen.add(s.day)
    const row = touch(s.day)
    row.sleep_minutes = secsToMin(s.total_sleep_duration)
    row.deep_sleep_minutes = secsToMin(s.deep_sleep_duration)
    row.rem_sleep_minutes = secsToMin(s.rem_sleep_duration)
    row.awakenings =
      num(s.awake_count) ??
      (num(s.awake_time) != null ? Math.round(num(s.awake_time) / 300) : null)
    row.resting_hr = num(s.lowest_heart_rate) ?? num(s.average_heart_rate)
    row.hrv_ms = num(s.average_hrv)
    row.sleep_efficiency = num(s.efficiency)
    row.respiratory_rate = num(s.average_breath)
    row.sleep_midpoint_minutes = midpointMinutes(s.bedtime_start, s.bedtime_end)
  }

  for (const s of payload.dailySpo2 ?? []) {
    const avg = s?.spo2_percentage?.average ?? s?.spo2_percentage
    if (s?.day && num(avg) != null) touch(s.day).spo2_avg = num(avg)
  }

  for (const a of payload.dailyActivity ?? []) {
    if (!a?.day) continue
    const row = touch(a.day)
    row.steps = num(a.steps)
    const active =
      (num(a.high_activity_time) ?? 0) + (num(a.medium_activity_time) ?? 0)
    row.active_minutes = active ? Math.round(active / 60) : null
  }

  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function normaliseWithings(payload = {}) {
  const series = payload?.body?.series ?? payload?.series ?? []
  const days = new Map()
  for (const s of series) {
    const day = s?.date ?? s?.day
    if (!day) continue
    const d = s.data ?? s
    const row = days.get(day) ?? { date: day }
    const total = num(d.total_sleep_time) ?? num(d.totalsleep)
    if (total != null) row.sleep_minutes = Math.round(total / 60)
    const deep = num(d.deepsleep)
    if (deep != null) row.deep_sleep_minutes = Math.round(deep / 60)
    const rem = num(d.remsleep)
    if (rem != null) row.rem_sleep_minutes = Math.round(rem / 60)
    row.awakenings = num(d.wakeupcount) ?? row.awakenings ?? null
    row.resting_hr = num(d.hr) ?? num(d.heart_rate) ?? row.resting_hr ?? null
    row.hrv_ms = num(d.hrv) ?? row.hrv_ms ?? null
    row.respiratory_rate = num(d.rr) ?? row.respiratory_rate ?? null
    row.spo2_avg = num(d.spo2) ?? row.spo2_avg ?? null
    row.sleep_efficiency = num(d.sleep_efficiency) ?? num(d.efficiency) ?? row.sleep_efficiency ?? null
    days.set(day, row)
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function normaliseWhoop(payload = {}) {
  const days = new Map()
  const touch = (day) => {
    if (!days.has(day)) days.set(day, { date: day })
    return days.get(day)
  }

  for (const r of payload.recovery ?? []) {
    const day = String(r?.created_at ?? '').slice(0, 10)
    if (!day) continue
    const row = touch(day)
    row.resting_hr = num(r.score?.resting_heart_rate)
    row.hrv_ms = num(r.score?.hrv_rmssd_milli)
    row.spo2_avg = num(r.score?.spo2_percentage)
    row.skin_temp_c = num(r.score?.skin_temp_celsius)
  }

  for (const s of payload.sleep ?? []) {
    const day = String(s?.start ?? '').slice(0, 10)
    if (!day) continue
    const row = touch(day)
    const stage = s.score?.stage_summary ?? {}
    const inBed = num(stage.total_in_bed_time_milli) ?? 0
    const awake = num(stage.total_awake_time_milli) ?? 0
    if (inBed) row.sleep_minutes = Math.round((inBed - awake) / 60_000)
    row.deep_sleep_minutes = msToMin(stage.total_slow_wave_sleep_time_milli)
    row.rem_sleep_minutes = msToMin(stage.total_rem_sleep_time_milli)
    row.awakenings = num(stage.disturbance_count)
    row.sleep_efficiency = num(s.score?.sleep_efficiency_percentage)
    row.respiratory_rate = num(s.score?.respiratory_rate)
  }

  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function normaliseUnified(rows = []) {
  return rows
    .filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? ''))
    .map((r) => ({ ...r }))
}

async function fetchOura(connection, from, to) {
  const base = process.env.OURA_API_BASE || 'https://api.ouraring.com/v2'
  // Oura rejects requests without a non-empty User-Agent.
  const headers = {
    Authorization: `Bearer ${connection.access_token}`,
    'User-Agent': process.env.API_USER_AGENT || 'CarewellHackathon/0.2',
  }
  const qs = new URLSearchParams({ start_date: from, end_date: to }).toString()

  // shortcut: first page only; Oura pages at 100+ records in a real pilot.
  const get = async (path) => {
    const res = await fetch(`${base}${path}?${qs}`, { headers })
    if (!res.ok) throw new Error(`oura ${path} failed: ${res.status}`)
    return res.json()
  }

  const [sleep, spo2, activity] = await Promise.all([
    get('/usercollection/sleep'),
    get('/usercollection/daily_spo2'),
    get('/usercollection/daily_activity'),
  ])

  return normaliseOura({
    sleep: sleep.data ?? [],
    dailySpo2: spo2.data ?? [],
    dailyActivity: activity.data ?? [],
  })
}

async function fetchWithings(connection, from, to) {
  const body = new URLSearchParams({
    action: 'getsummary',
    startdateymd: from,
    enddateymd: to,
  })
  const res = await fetch('https://wbsapi.withings.net/v2/sleep', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${connection.access_token}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body,
  })
  if (!res.ok) throw new Error(`withings sleep failed: ${res.status}`)
  const json = await res.json()
  if (json.status !== 0) throw new Error(`withings sleep error: ${json.status}`)
  return normaliseWithings(json)
}

async function fetchWhoop(connection, from, to) {
  const base = process.env.WHOOP_API_BASE || 'https://api.prod.whoop.com/developer'
  const headers = { Authorization: `Bearer ${connection.access_token}` }
  const start = `${from}T00:00:00.000Z`
  const end = `${to}T23:59:59.999Z`

  // shortcut: up to 20 pages per collection; a pilot needs a real cursor job.
  const pull = async (path, key) => {
    const records = []
    let nextToken = null
    for (let page = 0; page < 20; page++) {
      const qs = new URLSearchParams({ limit: '25', start, end })
      if (nextToken) qs.set('nextToken', nextToken)
      const res = await fetch(`${base}${path}?${qs}`, { headers })
      if (!res.ok) throw new Error(`whoop ${path} failed: ${res.status}`)
      const json = await res.json()
      records.push(...(json[key] ?? []))
      nextToken = json.next_token
      if (!nextToken) break
    }
    return records
  }

  const [recovery, sleep] = await Promise.all([
    pull('/v2/recovery', 'records'),
    pull('/v2/activity/sleep', 'records'),
  ])
  return normaliseWhoop({ recovery, sleep })
}

const mock = (id) => (from, to, options) => mockDaily(id, from, to, options)

export const PROVIDERS = {
  mock: {
    id: 'mock',
    name: 'Demo device',
    kind: 'demo',
    status: 'demo',
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps', 'respiratory_rate'],
    mockDaily: mock('mock'),
  },
  oura: {
    id: 'oura',
    name: 'Oura Ring',
    kind: 'ring',
    status: 'mock-only',
    live: true,
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps', 'respiratory_rate'],
    auth: {
      authorizeUrl: 'https://cloud.ouraring.com/oauth/authorize',
      tokenUrl: 'https://api.ouraring.com/oauth/token',
      scopes: ['daily', 'heartrate', 'spo2', 'personal'],
      clientIdEnv: 'OURA_CLIENT_ID',
      clientSecretEnv: 'OURA_CLIENT_SECRET',
      pkce: true,
      style: 'form',
    },
    normalise: normaliseOura,
    fetchDaily: fetchOura,
    mockDaily: mock('oura'),
  },
  withings: {
    id: 'withings',
    name: 'Withings',
    kind: 'medical',
    status: 'mock-only',
    live: true,
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'blood_pressure', 'temperature'],
    auth: {
      authorizeUrl: 'https://account.withings.com/oauth2_user/authorize2',
      tokenUrl: 'https://wbsapi.withings.net/v2/oauth2',
      scopes: ['user.info', 'user.metrics', 'user.activity', 'user.sleepevents'],
      scopeSeparator: ',',
      clientIdEnv: 'WITHINGS_CLIENT_ID',
      clientSecretEnv: 'WITHINGS_CLIENT_SECRET',
      style: 'withings',
    },
    normalise: normaliseWithings,
    fetchDaily: fetchWithings,
    mockDaily: mock('withings'),
  },
  whoop: {
    id: 'whoop',
    name: 'WHOOP',
    kind: 'strap',
    status: 'mock-only',
    live: true,
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'temperature'],
    auth: {
      authorizeUrl: 'https://api.prod.whoop.com/oauth/oauth2/auth',
      tokenUrl: 'https://api.prod.whoop.com/oauth/oauth2/token',
      scopes: ['offline', 'read:recovery', 'read:cycles', 'read:sleep', 'read:profile'],
      clientIdEnv: 'WHOOP_CLIENT_ID',
      clientSecretEnv: 'WHOOP_CLIENT_SECRET',
      // WHOOP needs client_secret_post plus form encoding.
      style: 'form',
    },
    normalise: normaliseWhoop,
    fetchDaily: fetchWhoop,
    mockDaily: mock('whoop'),
  },
  'google-health': {
    id: 'google-health',
    name: 'Google Health (Fitbit / Pixel)',
    kind: 'wearable',
    status: 'mock-only',
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps', 'respiratory_rate'],
    mockDaily: mock('google-health'),
    note: 'Replaces the Fitbit Web API, turned off 2 Nov 2026.',
  },
  garmin: {
    id: 'garmin',
    name: 'Garmin',
    kind: 'watch',
    status: 'partner',
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps', 'respiratory_rate'],
    mockDaily: mock('garmin'),
    note: 'Health API needs partner approval; demo data only.',
  },
  dexcom: {
    id: 'dexcom',
    name: 'Dexcom CGM',
    kind: 'medical',
    status: 'partner',
    capabilities: ['glucose'],
    note: 'CGM API has a 1–3 hour delay. Glucose is not ingested yet.',
  },
  'apple-health': {
    id: 'apple-health',
    name: 'Apple Health / Watch',
    kind: 'on-device',
    status: 'on-device',
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps', 'fall'],
    note: 'HealthKit is on-device only. Needs a native app or an export.',
  },
  'health-connect': {
    id: 'health-connect',
    name: 'Android Health Connect',
    kind: 'on-device',
    status: 'on-device',
    capabilities: ['sleep', 'hrv', 'resting_hr', 'spo2', 'steps'],
    note: 'On-device only. Needs a native app or a companion.',
  },
  'samsung-health': {
    id: 'samsung-health',
    name: 'Samsung Health',
    kind: 'on-device',
    status: 'on-device',
    capabilities: ['sleep', 'resting_hr', 'spo2', 'steps'],
    note: 'No open cloud API; data reaches Health Connect.',
  },
  'fitbit-legacy': {
    id: 'fitbit-legacy',
    name: 'Fitbit (legacy Web API)',
    kind: 'legacy',
    status: 'legacy',
    capabilities: [],
    note: 'Turned off 2 Nov 2026. Use Google Health.',
  },
}

export function providerConfigured(provider) {
  if (!provider?.auth) return false
  return Boolean(
    process.env[provider.auth.clientIdEnv] && process.env[provider.auth.clientSecretEnv],
  )
}

export function listProviders() {
  return Object.values(PROVIDERS).map((p) => {
    const live = Boolean(p.live && providerConfigured(p))
    return {
      id: p.id,
      name: p.name,
      kind: p.kind,
      status: live ? 'ready' : p.status,
      mode: live ? 'live' : p.mockDaily ? 'mock' : 'none',
      capabilities: p.capabilities ?? [],
      note: p.note ?? null,
    }
  })
}

export function buildAuthorizeUrl(provider, state, redirectUri, options = {}) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env[provider.auth.clientIdEnv],
    redirect_uri: redirectUri,
    scope: provider.auth.scopes.join(provider.auth.scopeSeparator ?? ' '),
    state,
    ...(provider.auth.extraAuthParams ?? {}),
  })

  if (provider.auth.pkce && options.codeChallenge) {
    params.set('code_challenge', options.codeChallenge)
    params.set('code_challenge_method', 'S256')
  }

  // Withings can auto-login a demo user, useful before anyone owns a device.
  if (provider.id === 'withings' && process.env.WITHINGS_DEMO === 'true') {
    params.set('mode', 'demo')
  }

  return `${provider.auth.authorizeUrl}?${params.toString()}`
}

export function withingsSignature(action, clientId, secret, extra = {}) {
  const values = [action, clientId]
  if (extra.timestamp != null) values.push(String(extra.timestamp))
  if (extra.nonce) values.push(extra.nonce)
  return createHmac('sha256', secret).update(values.join(',')).digest('hex')
}

async function withingsNonce() {
  const clientId = process.env.WITHINGS_CLIENT_ID
  const secret = process.env.WITHINGS_CLIENT_SECRET
  const timestamp = Math.floor(Date.now() / 1000)
  const body = new URLSearchParams({
    action: 'getnonce',
    client_id: clientId,
    timestamp: String(timestamp),
    signature: withingsSignature('getnonce', clientId, secret, { timestamp }),
  })
  const res = await fetch('https://wbsapi.withings.net/v2/signature', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) throw new Error(`withings nonce failed: ${res.status}`)
  const json = await res.json()
  if (json.status !== 0 || !json.body?.nonce) throw new Error(`withings nonce error: ${json.status}`)
  return json.body.nonce
}

async function withingsToken(params) {
  const clientId = process.env.WITHINGS_CLIENT_ID
  const secret = process.env.WITHINGS_CLIENT_SECRET
  const nonce = await withingsNonce()
  const body = new URLSearchParams({
    action: 'requesttoken',
    client_id: clientId,
    ...params,
    nonce,
    signature: withingsSignature('requesttoken', clientId, secret, { nonce }),
  })
  const res = await fetch('https://wbsapi.withings.net/v2/oauth2', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) throw new Error(`withings token failed: ${res.status}`)
  const json = await res.json()
  if (json.status !== 0) throw new Error(`withings token error: ${json.status}`)
  return json.body
}

async function postToken(provider, payload) {
  const style = provider.auth.style ?? 'form'
  const res = await fetch(provider.auth.tokenUrl, {
    method: 'POST',
    headers: {
      'content-type':
        style === 'json' ? 'application/json' : 'application/x-www-form-urlencoded',
    },
    body: style === 'json' ? JSON.stringify(payload) : new URLSearchParams(payload),
  })
  if (!res.ok) throw new Error(`token request failed: ${res.status}`)
  return res.json()
}

export async function exchangeCode(provider, code, redirectUri, codeVerifier) {
  if (provider.auth.style === 'withings') {
    return withingsToken({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
  }

  const payload = {
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: process.env[provider.auth.clientIdEnv],
    client_secret: process.env[provider.auth.clientSecretEnv],
  }
  if (codeVerifier) payload.code_verifier = codeVerifier
  return postToken(provider, payload)
}

export async function refreshAccessToken(provider, connection) {
  if (provider.auth.style === 'withings') {
    return withingsToken({
      grant_type: 'refresh_token',
      refresh_token: connection.refresh_token,
    })
  }

  const payload = {
    grant_type: 'refresh_token',
    refresh_token: connection.refresh_token,
    client_id: process.env[provider.auth.clientIdEnv],
    client_secret: process.env[provider.auth.clientSecretEnv],
  }
  if (provider.id === 'whoop') payload.scope = 'offline'
  return postToken(provider, payload)
}
