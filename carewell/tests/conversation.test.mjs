import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, confirmsRepeat, createLog, greeting, relevantLogs } from '../pwa/conversation.mjs';

test('uses the previous turn to ask about a disrupted night', () => {
  const first = advance(['I was up twice with Dad last night.'], []);
  assert.match(first.reply, /sleep/i);
  assert.equal(first.draft, null);
  const next = advance(['I was up twice with Dad last night.', 'Three nights this week.'], [], null, { finish: true });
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

test('uses a grounded follow-up after two answers and summarises all four at the cap', () => {
  const turns = ['Dad woke up repeatedly.', 'I slept poorly.', 'It happened twice this week.', 'My sister can help on Saturday.'];
  const past = [{ care: 'Helped Dad overnight.', context: 'Sleep was broken.', occurredOn: '2026-12-04' }];
  const model = { topic: 'sleep', safetyFlags: [], factors: ['sleep_disrupted'], question: 'How often has your sleep been interrupted this week?', historyIndex: 0, ready: false };
  const next = advance(turns.slice(0, 2), past, model, { relatedLogs: past });
  assert.equal(next.reply, model.question);
  assert.equal(next.related, past[0]);
  assert.equal(next.draft, null);
  const final = advance(turns, past, model, { relatedLogs: past, finish: true });
  assert.match(final.draft.context, /twice this week/);
  assert.match(final.draft.context, /my sister can help/i);
});

test('offers an ending once and waits for the carer before showing the recap', () => {
  const turns = ['Dad woke overnight.', 'I helped him back to bed.', 'I managed on my own.'];
  const model = { ready: true, safetyFlags: [], careSummary: 'Helped Dad back to bed.', impactSummary: '' };
  const offer = advance(turns, [], model);
  assert.equal(offer.reply, 'Is there anything else you’d like to add?');
  assert.equal(offer.draft, null);
  assert.equal(offer.offerClose, true);
  const extra = advance([...turns, 'My sister is coming tomorrow.'], [], model, { closeOffered: true });
  assert.equal(extra.draft, null);
  assert.doesNotMatch(extra.reply, /anything else/);
  assert.ok(advance(turns, [], model, { finish: true }).draft);
});

test('uses a neutral opening even when the last check-in covered a difficult topic', () => {
  assert.equal(greeting({ name: 'Sam' }), 'Hi Sam. What would you like to share about caring today?');
  assert.equal(greeting(), 'Hi. What would you like to share about caring today?');
});

test('uses the completed chat to organise the summary and rejects advice-shaped questions', () => {
  const turns = ['Dad woke up repeatedly.', 'I slept poorly.'];
  const model = { topic: 'sleep', safetyFlags: [], factors: [], ready: true, careSummary: 'Helped Dad repeatedly overnight.', impactSummary: 'Sleep was disrupted.' };
  assert.deepEqual(advance(turns, [], model, { finish: true }).draft, {
    care: 'Helped Dad repeatedly overnight.', context: 'Sleep was disrupted.', occurredOn: '',
  });
  const invalid = advance(turns, [], { ...model, ready: false, question: 'Could you take a sleeping pill?' });
  assert.doesNotMatch(invalid.reply, /take a sleeping pill/i);
});

test('does not stop after an impact answer when the model marks the second turn ready', () => {
  const signals = { topic: 'sleep', medicalRequest: false, safetyFlags: [], factors: ['sleep_disrupted'], ready: true, question: '' };
  const result = advance(['My father was up five times last night.', 'I keep falling asleep at work.'], [], signals);
  assert.equal(result.draft, null);
  assert.match(result.reply, /new pattern|happened before/i);
});

test('paraphrases earlier sleep history without quoting the log verbatim', () => {
  const sleepLog = { id: 's1', care: 'Dad was up five times during the night.', context: '', factors: ['sleep_disrupted'] };
  const copied = advance(['I was up again last night.'], [sleepLog], {
    safetyFlags: [], historyIndex: 0, acknowledgement: `You wrote: “${sleepLog.care}”`,
  }, { relatedLogs: [sleepLog] });
  assert.doesNotMatch(copied.reply, /Dad was up five times during the night/i);
  assert.match(copied.reply, /disrupted sleep/i);
  assert.equal(copied.compareWith, sleepLog);
});

test('records a repeat occurrence only after clear confirmation of a specific comparison', () => {
  assert.equal(confirmsRepeat('Yes, same thing. Dad needed help getting up.'), true);
  assert.equal(confirmsRepeat('Same as last time.'), true);
  assert.equal(confirmsRepeat('Similar situation, but Dad needed a bit more help.'), true);
  assert.equal(confirmsRepeat('Yes, but this was a different situation.'), false);
  assert.equal(confirmsRepeat('I’m not sure it was the same thing.'), false);
  const fields = { care: 'Dad woke again.', context: '', repeatedFromLogId: 'earlier' };
  assert.equal(createLog(fields, [{ id: 'earlier' }]).repeatedFromLogId, 'earlier');
  assert.equal(createLog(fields).repeatedFromLogId, undefined);
});
