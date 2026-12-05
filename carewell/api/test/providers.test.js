import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mockDaily,
  normaliseOura,
  normaliseWhoop,
  normaliseWithings,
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
