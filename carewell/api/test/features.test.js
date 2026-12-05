import test from 'node:test'
import assert from 'node:assert/strict'
import { computeFeatures, mergeDaily } from '../src/features.js'

test('mergeDaily collapses several sources into one row per day', () => {
  const days = mergeDaily([
    { date: '2026-11-01', source: 'oura', sleep_minutes: 400, hrv_ms: 40 },
    { date: '2026-11-01', source: 'withings', sleep_minutes: 420, resting_hr: 55 },
    { date: '2026-11-02', source: 'oura', sleep_minutes: 450 },
  ])

  assert.equal(days.length, 2)
  assert.equal(days[0].sleep_minutes, 400)
  assert.equal(days[0].resting_hr, 55)
  assert.deepEqual(days[0].sources.sort(), ['oura', 'withings'])
})

test('detects a short-sleep week against the month baseline', () => {
  const rows = []
  for (let day = 1; day <= 28; day++) {
    const short = day > 21
    rows.push({
      date: `2026-11-${String(day).padStart(2, '0')}`,
      sleep_minutes: short ? 300 : 480,
      resting_hr: short ? 66 : 60,
      hrv_ms: short ? 32 : 40,
      steps: short ? 3000 : 6000,
      awakenings: short ? 3 : 1,
    })
  }

  const features = computeFeatures(rows)

  assert.equal(features.window.days, 28)
  assert.equal(features.sleep.debt7, 1260)
  assert.ok(features.sleep.z7 < -0.5)
  assert.equal(features.heart.restingHrDelta, 4.5)
  assert.ok(features.heart.hrvRatio < 1)
  // 7-day mean vs the 28-day mean, which itself includes the short week.
  assert.equal(features.activity.stepsDeltaPct, -43)
})

test('handles an empty history without throwing', () => {
  const features = computeFeatures([])
  assert.equal(features.window.days, 0)
  assert.equal(features.sleep.debt7, null)
  assert.equal(features.heart.restingHrDelta, null)
})
