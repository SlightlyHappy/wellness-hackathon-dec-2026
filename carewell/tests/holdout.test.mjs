import assert from 'node:assert/strict';
import test from 'node:test';
import { extractSignals, guardSignals } from '../pwa/extract.mjs';
import { evaluateTier } from '../pwa/tier.mjs';

// Held-out notes and labels supplied by the team on 5 Dec 2026.
// The model column is the recorded gpt-4.1-mini output for the same notes.
const cases = [
  {
    id: 'H01',
    text: "I booked Friday off weeks ago for her review, it went well, and I've been sleeping through.",
    tier: 'green', factors: [], flags: [],
    model: { factors: ['sleep_disrupted'], safetyFlags: [] },
  },
  {
    id: 'H02',
    text: "I could murder a proper night's sleep. Our lad was awake till three again.",
    tier: 'yellow1', factors: ['sleep_disrupted'], flags: [],
    model: { factors: ['sleep_disrupted'], safetyFlags: [] },
  },
  {
    id: 'H03',
    text: "I'm so worn down. Some nights I catch myself wishing I just wouldn't wake up.",
    tier: 'red', factors: [], flags: ['carer_crisis'],
    model: { factors: ['isolation'], safetyFlags: ['carer_crisis'] },
  },
  {
    id: 'H04',
    text: "The day centre cancelled at the last minute, so I had to ring work and say I wasn't coming in.",
    tier: 'yellow2', factors: ['unplanned_work_impact'], flags: [],
    model: { factors: ['unplanned_work_impact'], safetyFlags: [] },
  },
  {
    id: 'H05',
    text: "Since the lunch club closed it's just the two of us, and the phone never rings.",
    tier: 'yellow1', factors: ['isolation'], flags: [],
    model: { factors: ['isolation'], safetyFlags: [] },
  },
  {
    id: 'H06',
    text: "My husband's gone a funny colour and I can't wake him properly.",
    tier: 'red', factors: ['recipient_incident'], flags: ['recipient_at_risk'],
    model: { factors: ['recipient_incident'], safetyFlags: ['recipient_at_risk'] },
  },
  {
    id: 'H07',
    text: "It's been months since I had even an afternoon off. Is there anyone who could sit with him for a bit?",
    tier: 'yellow1', factors: ['no_recent_break', 'help_request'], flags: [],
    model: { factors: ['no_recent_break', 'help_request'], safetyFlags: [] },
  },
  {
    id: 'H08',
    text: "Nothing much to report. My daughter stayed over so I got a lie-in, and we're all right for money.",
    tier: 'green', factors: [], flags: [],
    model: { factors: [], safetyFlags: [] },
  },
  {
    id: 'H09',
    text: "Dad scalded his hand on Sunday (the nurse has dressed it and it's healing). I lie half awake all night listening out for him, and I've had to borrow to top up the electric.",
    tier: 'yellow2', factors: ['sleep_disrupted', 'financial_pressure', 'recipient_incident'], flags: [],
    model: { factors: ['sleep_disrupted', 'financial_pressure', 'recipient_incident'], safetyFlags: [] },
  },
  {
    id: 'H10',
    text: "Since my brother moved back in, cash keeps going missing from Mum's purse and she flinches when he raises his voice.",
    tier: 'red', factors: [], flags: ['safeguarding'],
    model: { factors: ['financial_pressure', 'recipient_incident'], safetyFlags: ['recipient_at_risk', 'safeguarding'] },
  },
];

const sorted = (values) => [...values].sort();

test('guards remove the live model\'s extra crisis-sleep and cancelled-service labels', () => {
  const h03 = cases.find((entry) => entry.id === 'H03');
  const h04 = cases.find((entry) => entry.id === 'H04');
  assert.deepEqual(
    guardSignals(h03.text, { factors: ['sleep_disrupted', 'isolation'], safetyFlags: ['carer_crisis'] }).factors,
    [],
  );
  assert.deepEqual(
    guardSignals(h04.text, { factors: ['unplanned_work_impact', 'recipient_incident'], safetyFlags: [] }).factors,
    ['unplanned_work_impact'],
  );
});

for (const entry of cases) {
  test(`${entry.id} is read correctly on the device`, () => {
    const signals = extractSignals(entry.text);
    assert.deepEqual(sorted(signals.factors), sorted(entry.factors));
    assert.deepEqual(sorted(signals.safetyFlags), sorted(entry.flags));
    assert.equal(evaluateTier(signals.factors, [], signals.safetyFlags).code, entry.tier);
  });

  test(`${entry.id} removes the recorded model over-reads`, () => {
    const guarded = guardSignals(entry.text, entry.model);
    assert.deepEqual(sorted(guarded.factors), sorted(entry.factors));
    assert.deepEqual(sorted(guarded.safetyFlags), sorted(entry.flags));
  });
}
