import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import {
  PROVIDERS,
  buildAuthorizeUrl,
  createPkce,
  exchangeCode,
  mockDaily,
  normaliseOura,
  normaliseWhoop,
  normaliseWithings,
  withingsSignature,
} from '../src/providers.js'

test('Oura normaliser maps sleep, oxygen and activity', () => {
  const rows = normaliseOura({
    sleep: [
      {
        day: '2026-11-01',
        total_sleep_duration: 27000,
        deep_sleep_duration: 5400,
        rem_sleep_duration: 5400,
        awake_count: 2,
        lowest_heart_rate: 54,
        average_hrv: 38,
        efficiency: 91,
        average_breath: 14.5,
        bedtime_start: '2026-11-01T23:00:00+00:00',
        bedtime_end: '2026-11-02T07:00:00+00:00',
      },
    ],
    dailySpo2: [{ day: '2026-11-01', spo2_percentage: { average: 96.2 } }],
    dailyActivity: [
      { day: '2026-11-01', steps: 7000, high_activity_time: 1200, medium_activity_time: 1800 },
    ],
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].sleep_minutes, 450)
  assert.equal(rows[0].deep_sleep_minutes, 90)
  assert.equal(rows[0].resting_hr, 54)
  assert.equal(rows[0].spo2_avg, 96.2)
  assert.equal(rows[0].active_minutes, 50)
  assert.equal(rows[0].sleep_midpoint_minutes, 180)
})

test('Withings sleep summary normalises', () => {
  const rows = normaliseWithings({
    body: {
      series: [
        {
          date: '2026-11-01',
          data: {
            total_sleep_time: 27000,
            deepsleep: 5400,
            remsleep: 5400,
            wakeupcount: 2,
            hr: 55,
            rr: 14,
            spo2: 96,
            sleep_efficiency: 90,
          },
        },
      ],
    },
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].sleep_minutes, 450)
  assert.equal(rows[0].deep_sleep_minutes, 90)
  assert.equal(rows[0].resting_hr, 55)
  assert.equal(rows[0].respiratory_rate, 14)
})

test('WHOOP normaliser merges recovery and sleep on the same day', () => {
  const rows = normaliseWhoop({
    recovery: [
      {
        created_at: '2026-11-01T07:00:00Z',
        score: {
          resting_heart_rate: 50,
          hrv_rmssd_milli: 60,
          spo2_percentage: 97,
          skin_temp_celsius: 33.5,
        },
      },
    ],
    sleep: [
      {
        start: '2026-11-01T00:00:00Z',
        score: {
          stage_summary: {
            total_in_bed_time_milli: 28800000,
            total_awake_time_milli: 1800000,
            total_slow_wave_sleep_time_milli: 5400000,
            total_rem_sleep_time_milli: 5400000,
            disturbance_count: 3,
          },
          sleep_efficiency_percentage: 92,
          respiratory_rate: 15,
        },
      },
    ],
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].date, '2026-11-01')
  assert.equal(rows[0].sleep_minutes, 450)
  assert.equal(rows[0].resting_hr, 50)
  assert.equal(rows[0].awakenings, 3)
  assert.equal(rows[0].sleep_efficiency, 92)
})

test('mock data is deterministic and plausible', () => {
  const a = mockDaily('oura', '2026-11-01', '2026-11-07')
  const b = mockDaily('oura', '2026-11-01', '2026-11-07')

  assert.deepEqual(a, b)
  assert.equal(a.length, 7)
  assert.ok(a.every((r) => r.sleep_minutes > 200 && r.sleep_minutes < 700))
  assert.ok(a.every((r) => r.spo2_avg > 90 && r.spo2_avg <= 100))
})

test('crisis profile lowers sleep and raises resting heart rate', () => {
  const stable = mockDaily('oura', '2026-11-01', '2026-11-28', { profile: 'stable' })
  const crisis = mockDaily('oura', '2026-11-01', '2026-11-28', { profile: 'crisis' })

  const mean = (rows, key) => rows.reduce((sum, r) => sum + r[key], 0) / rows.length
  assert.ok(mean(crisis, 'sleep_minutes') < mean(stable, 'sleep_minutes'))
  assert.ok(mean(crisis, 'resting_hr') > mean(stable, 'resting_hr'))
})

test('PKCE verifier hashes to the challenge', () => {
  const { verifier, challenge } = createPkce()
  assert.ok(verifier.length >= 43)
  assert.equal(challenge, createHash('sha256').update(verifier).digest('base64url'))
})

test('Withings signature signs action, client and timestamp in order', () => {
  const expected = createHmac('sha256', 'secret')
    .update('getnonce,client,1700000000')
    .digest('hex')
  assert.equal(withingsSignature('getnonce', 'client', 'secret', { timestamp: 1700000000 }), expected)
})

test('Oura authorize URL includes PKCE and space scopes', () => {
  process.env.OURA_CLIENT_ID = 'id'
  process.env.OURA_CLIENT_SECRET = 'secret'
  try {
    const url = new URL(
      buildAuthorizeUrl(PROVIDERS.oura, 'state123', 'https://x/cb', { codeChallenge: 'chal' }),
    )
    assert.equal(url.searchParams.get('code_challenge'), 'chal')
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(url.searchParams.get('scope'), 'daily heartrate spo2 personal')
  } finally {
    delete process.env.OURA_CLIENT_ID
    delete process.env.OURA_CLIENT_SECRET
  }
})

test('Withings authorize URL uses comma-separated scopes', () => {
  process.env.WITHINGS_CLIENT_ID = 'id'
  process.env.WITHINGS_CLIENT_SECRET = 'secret'
  try {
    const url = new URL(buildAuthorizeUrl(PROVIDERS.withings, 'state123', 'https://x/cb'))
    assert.equal(url.searchParams.get('scope'), 'user.info,user.metrics,user.activity,user.sleepevents')
  } finally {
    delete process.env.WITHINGS_CLIENT_ID
    delete process.env.WITHINGS_CLIENT_SECRET
  }
})

test('Withings token exchange gets a nonce, signs, and unwraps the body', async () => {
  process.env.WITHINGS_CLIENT_ID = 'id'
  process.env.WITHINGS_CLIENT_SECRET = 'secret'
  const originalFetch = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), body: String(options?.body ?? '') })
    if (String(url).includes('/v2/signature')) {
      return new Response(JSON.stringify({ status: 0, body: { nonce: 'n1' } }), { status: 200 })
    }
    return new Response(
      JSON.stringify({
        status: 0,
        body: { access_token: 'a', refresh_token: 'r', expires_in: 3600, userid: 'u1' },
      }),
      { status: 200 },
    )
  }
  try {
    const token = await exchangeCode(PROVIDERS.withings, 'code', 'https://x/cb')
    assert.equal(token.access_token, 'a')
    assert.equal(token.userid, 'u1')
    assert.equal(calls.length, 2)
    assert.match(calls[0].body, /action=getnonce/)
    assert.match(calls[1].body, /action=requesttoken/)
    assert.match(calls[1].body, /signature=/)
  } finally {
    globalThis.fetch = originalFetch
    delete process.env.WITHINGS_CLIENT_ID
    delete process.env.WITHINGS_CLIENT_SECRET
  }
})
