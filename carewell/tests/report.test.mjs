import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReportHandler, openAICompatibleGrouper } from '../pwa/api/report.mjs';
import { evidenceFor, formatDeviceSignals, reportRecords } from '../pwa/report-core.mjs';

const origin = 'https://carewell.example';
const evidence = [{
  ref: 'E1', care: 'Helped Dad dress for 30 minutes.', context: '', occurredOn: null, capturedOn: '2026-12-04',
}];

function request(payload, from = origin) {
  return new Request(`${origin}/api/report`, {
    method: 'POST',
    headers: { Origin: from, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

test('older entries keep their date of care unknown and evidence omits internal fields', () => {
  const older = { id: 'org-private-id', savedAt: '2026-12-04T15:00:00Z', care: evidence[0].care, factors: ['sleep_disrupted'] };
  assert.deepEqual(evidenceFor(reportRecords([older])), evidence);
});

test('report handler sends only allowed fields to the provider and accepts grounded selections', async () => {
  const grouping = { activities: ['E1.care'], timings: ['E1.care'] };
  const handler = createReportHandler({
    groupEvidence: async ({ evidence: sent }) => {
      assert.deepEqual(sent, evidence);
      return grouping;
    },
  });
  const response = await handler(request({ version: 1, route: 'allowance', evidence: [{ ...evidence[0], id: 'internal' }] }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), { version: 1, grouping });
});

test('report handler rejects cross-origin and oversize input before inference and rejects invented model content', async () => {
  let calls = 0;
  const handler = createReportHandler({
    groupEvidence: async () => {
      calls += 1;
      return { activities: ['E2.care'], timings: ['35 hours'] };
    },
  });
  const payload = { version: 1, route: 'allowance', evidence };
  assert.equal((await handler(request(payload, 'https://another.example'))).status, 403);
  assert.equal((await handler(request({ ...payload, excess: 'x'.repeat(180_000) }))).status, 413);
  assert.equal(calls, 0);
  assert.equal((await handler(request(payload))).status, 502);
  assert.equal(calls, 1);
});

test('OpenAI-compatible adapter works with a local API prefix and forwards the cancellation signal', async () => {
  const signal = new AbortController().signal;
  const group = openAICompatibleGrouper({
    baseURL: 'http://127.0.0.1:11434/v1/',
    model: 'demo-model',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:11434/v1/chat/completions');
      assert.equal(JSON.parse(options.body).model, 'demo-model');
      assert.equal(options.signal, signal);
      return Response.json({ choices: [{ message: { content: '{"timings":["E1.care"]}' } }] });
    },
  });
  assert.deepEqual(await group({ route: {}, evidence, signal }), { timings: ['E1.care'] });
});

test('formats synthetic device signals with plain-English rows and a non-clinical caveat', () => {
  assert.equal(formatDeviceSignals(null), null);
  assert.equal(formatDeviceSignals({ features: {} }), null);
  const summary = formatDeviceSignals({
    sources: ['oura'],
    features: { sleep: { debt7: 1081 }, heart: { restingHrDelta: 4.3, hrvRatio: 0.78 }, activity: { stepsDeltaPct: -18 } },
  });
  assert.equal(summary.title, 'Device signals (synthetic demo data)');
  assert.deepEqual(summary.rows, [
    ['Sleep debt, last 7 days', '18h 01m below target'],
    ['Resting heart rate', '+4.3 bpm vs your month'],
    ['HRV', '78% of your usual'],
    ['Activity', '-18% steps vs your month'],
  ]);
  assert.match(summary.source, /oura.*28 days/i);
  assert.match(summary.caveat, /not a clinical measurement/i);
});
