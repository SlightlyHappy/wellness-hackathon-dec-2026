import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSignals, inferDate, mergeSignals } from '../pwa/extract.mjs';
import { demoDiary } from '../pwa/demo-seed.mjs';
import { createConversationHandler } from '../pwa/api/conversation.mjs';

test('reads sleep, work, help and incident signals from the sample rough-night note', () => {
  const { factors, safetyFlags } = extractSignals("Mum fell overnight and I barely slept. I had to leave work early and I don't know if the council can help.");
  for (const factor of ['sleep_disrupted', 'unplanned_work_impact', 'help_request', 'recipient_incident']) assert.ok(factors.includes(factor), factor);
  assert.deepEqual(safetyFlags, []);
});

test('an ordinary day raises no strain factors', () => {
  const { factors, safetyFlags } = extractSignals('A quiet day. Mum had a good morning and we went for a short walk.');
  assert.deepEqual(factors, []);
  assert.deepEqual(safetyFlags, []);
});

test('flags crisis language and medical questions', () => {
  assert.ok(extractSignals("I can't go on like this").safetyFlags.includes('carer_crisis'));
  assert.equal(extractSignals('What dose should I give?').medicalRequest, true);
});

test('infers the date only when the note says it', () => {
  assert.equal(inferDate('Mum fell last night', '2026-12-05'), '2026-12-04');
  assert.equal(inferDate('Went to the shops today', '2026-12-05'), '2026-12-05');
  assert.equal(inferDate('On Tuesday she refused her tablets', '2026-12-05'), '2026-12-01');
  assert.equal(inferDate('Mum was tired', '2026-12-05'), '');
});

test('merging keeps the on-device reader authoritative and holds model-only findings back as hints', () => {
  const local = extractSignals('I barely slept');
  assert.deepEqual(mergeSignals(local, null).factors, local.factors);
  const merged = mergeSignals(local, { topic: 'money', medicalRequest: false, factors: ['financial_pressure', 'sleep_disrupted'], safetyFlags: ['carer_crisis'] });
  assert.deepEqual(merged.factors, ['sleep_disrupted']);
  assert.deepEqual(merged.maybeFactors, ['financial_pressure']);
  assert.deepEqual(merged.safetyFlags, []);
  assert.deepEqual(merged.maybeSafetyFlags, ['carer_crisis']);
  assert.equal(merged.topic, 'money');
});
test('the seeded demo diary is dated this week and shows strain, not Steady', () => {
  const logs = demoDiary('2026-12-05');
  assert.equal(logs.length, 5);
  assert.ok(logs.every((log) => log.demo && log.occurredOn <= '2026-12-05'));
  assert.ok(logs.some((log) => log.tier.code === 'yellow2'));
});

test('OpenRouter handler: disabled without a key, bounded and validated with one', async () => {
  const request = (origin, body) => new Request('https://carewell.example/api/conversation', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const off = createConversationHandler({});
  assert.deepEqual(await (await off(new Request('https://carewell.example/api/conversation'))).json(), { enabled: false });
  assert.equal((await off(request('https://carewell.example', { messages: [{ role: 'user', content: 'hi' }] }))).status, 503);

  let upstream;
  const on = createConversationHandler({
    apiKey: 'k', model: 'test/model',
    fetcher: async (url, options) => {
      upstream = { url, body: JSON.parse(options.body), auth: options.headers.authorization };
      return Response.json({ choices: [{ message: { content: JSON.stringify({ topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted', 'sleep_disrupted'], safetyFlags: [] }) } }] });
    },
  });
  const ok = await on(request('https://carewell.example', { messages: [{ role: 'user', content: 'I barely slept' }], history: [] }));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [] });
  assert.match(upstream.url, /openrouter\.ai/);
  assert.equal(upstream.auth, 'Bearer k');
  assert.equal((await on(request('https://evil.example', { messages: [{ role: 'user', content: 'x' }] }))).status, 403);
  assert.equal((await on(request('https://carewell.example', { messages: [{ role: 'user', content: 'x'.repeat(1501) }] }))).status, 400);

  const bad = createConversationHandler({ apiKey: 'k', fetcher: async () => Response.json({ choices: [{ message: { content: '{"topic":"nope"}' } }] }) });
  assert.equal((await bad(request('https://carewell.example', { messages: [{ role: 'user', content: 'x' }] }))).status, 502);
});
