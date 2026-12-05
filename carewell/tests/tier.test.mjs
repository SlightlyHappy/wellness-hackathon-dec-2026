import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateTier, weeklyFactors } from '../pwa/tier.mjs';

test('tier rules run in order, with safety first', () => {
  assert.equal(evaluateTier(['unplanned_work_impact'], [], ['safeguarding']).rule, 'R1');
  assert.equal(evaluateTier(['unplanned_work_impact', 'isolation', 'help_request'], [], []).rule, 'R2');
  assert.equal(evaluateTier(['isolation', 'help_request', 'no_recent_break'], ['sleep_disrupted', 'financial_pressure'], []).rule, 'R3');
  assert.equal(evaluateTier(['isolation', 'help_request'], ['sleep_disrupted', 'financial_pressure'], []).rule, 'R4');
  assert.equal(evaluateTier(['isolation'], [], []).rule, 'R5');
  assert.equal(evaluateTier([], [], []).rule, 'R6');
});

test('an existing work impact does not trigger R2 and repeated factors count once', () => {
  assert.equal(evaluateTier(['unplanned_work_impact'], ['unplanned_work_impact'], []).rule, 'R5');
  assert.equal(evaluateTier(['sleep_disrupted', 'sleep_disrupted', 'sleep_disrupted'], [], []).rule, 'R5');
});

test('weekly factors use Monday boundaries and separate the event from save time', () => {
  const logs = [
    { occurredOn: '2026-11-29', savedAt: '2026-12-05T12:00:00Z', factors: ['sleep_disrupted'] },
    { occurredOn: '2026-11-30', savedAt: '2026-12-05T12:00:00Z', factors: ['isolation'] },
    { occurredOn: '2026-12-01', savedAt: '2026-12-05T12:00:00Z', factors: ['isolation', 'help_request'] },
    { occurredOn: null, savedAt: '2026-12-05T12:00:00Z', factors: ['no_recent_break'] },
    { occurredOn: '2026-12-06', savedAt: '2026-12-05T12:00:00Z', factors: ['financial_pressure'] },
  ];
  assert.deepEqual(weeklyFactors(logs, '2026-12-05'), {
    current: ['isolation', 'help_request', 'no_recent_break'],
    previous: ['sleep_disrupted'],
  });
});

test('an older high-load week cannot replace a missing immediately preceding week', () => {
  const logs = [
    { occurredOn: '2026-11-22', factors: ['unplanned_work_impact', 'isolation'] },
    { occurredOn: '2026-12-02', factors: ['unplanned_work_impact', 'sleep_disrupted'] },
  ];
  const { current, previous } = weeklyFactors(logs, '2026-12-05');
  assert.deepEqual(previous, []);
  assert.equal(evaluateTier(current, previous, []).rule, 'R2');
  assert.equal(evaluateTier(current, previous, ['carer_crisis']).rule, 'R1');
  assert.equal(evaluateTier(['sleep_disrupted', 'help_request'], previous, []).rule, 'R5');
});
