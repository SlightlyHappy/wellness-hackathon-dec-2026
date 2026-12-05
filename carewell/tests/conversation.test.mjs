import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, createLog, relevantLogs } from '../pwa/conversation.mjs';

test('uses the previous turn to ask about a disrupted night', () => {
  const first = advance(['I was up twice with Dad last night.'], []);
  assert.match(first.reply, /sleep/i);
  assert.equal(first.draft, null);
  const next = advance(['I was up twice with Dad last night.', 'Three nights this week.'], []);
  assert.equal(next.draft.care, 'I was up twice with Dad last night.');
  assert.equal(next.draft.context, 'Three nights this week.');
});

test('surfaces matching history without inventing a date for the care event', () => {
  const past = [{ care: 'Helped Dad with meals.', context: '' }, { care: 'Picked up groceries for Mum.', context: '' }];
  assert.deepEqual(relevantLogs('Dad had a difficult morning.', past), [past[0]]);
  const entry = createLog({ care: 'Helped Dad.', context: '', occurredOn: '' });
  assert.equal(entry.occurredOn, null);
  assert.ok(Number.isFinite(Date.parse(entry.savedAt)));
});

test('responds to a request for medical advice with a fixed boundary', () => {
  const result = advance(['What dose of medication should I give Dad?'], []);
  assert.match(result.reply, /can help record/i);
  assert.match(result.reply, /qualified health professional/i);
});

test('a backdated log is tiered against the week it describes', () => {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const day = sevenDaysAgo.toISOString().slice(0, 10);
  const entry = createLog({
    care: 'Covered Dad’s care around a missed shift.',
    context: 'Also worried about money and barely slept.',
    occurredOn: day,
    factors: ['unplanned_work_impact', 'sleep_disrupted', 'financial_pressure'],
    safetyFlags: [],
  });
  assert.equal(entry.tier.code, 'yellow2');
  assert.equal(entry.tier.rule, 'R2');
});

test('common words alone do not count as relevant history', () => {
  const past = [{ care: 'I was with Mum at lunch.', context: '' }];
  assert.deepEqual(relevantLogs('I was with Dad at hospital.', past), []);
});
