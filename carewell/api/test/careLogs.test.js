import test from 'node:test'
import assert from 'node:assert/strict'
import { normaliseCareLog, rowToCareLog } from '../src/careLogs.js'

test('normalises a care log and filters unknown ids', () => {
  const log = normaliseCareLog({
    id: 'abc-12345678',
    care: '  Mum refused her tablets  ',
    context: '  I missed two shifts  ',
    factors: ['sleep_disrupted', 'not-a-factor'],
    safetyFlags: ['recipient_at_risk', 'not-a-flag'],
    tier: { code: 'yellow2', label: 'Under strain', rule: 'R3' },
    occurredOn: '2026-12-04',
  })

  assert.equal(log.care, 'Mum refused her tablets')
  assert.equal(log.context, 'I missed two shifts')
  assert.deepEqual(log.factors, ['sleep_disrupted'])
  assert.deepEqual(log.safetyFlags, ['recipient_at_risk'])
  assert.equal(log.tier.code, 'yellow2')
  assert.equal(log.occurredOn, '2026-12-04')
  assert.ok(Number.isFinite(Date.parse(log.savedAt)))
})

test('rejects an empty care note', () => {
  assert.throws(() => normaliseCareLog({ care: '   ' }), /care_required/)
})

test('rowToCareLog restores JSON fields', () => {
  const log = rowToCareLog({
    id: '1',
    care: 'Helped Dad overnight',
    context: '',
    occurred_on: null,
    captured_on: null,
    saved_at: '2026-12-05T00:00:00.000Z',
    factors: '["sleep_disrupted"]',
    safety_flags: '[]',
    tier_code: 'green',
    tier_label: 'Steady',
    tier_rule: 'R6',
  })

  assert.deepEqual(log.factors, ['sleep_disrupted'])
  assert.deepEqual(log.safetyFlags, [])
  assert.equal(log.tier.code, 'green')
})
