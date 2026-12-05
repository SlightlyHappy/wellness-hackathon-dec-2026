import { extractSignals } from './extract.mjs';
import { createLog } from './conversation.mjs';
import { localDay } from './tier.mjs';

// Fictional entries so a visitor's first look at Home and the evidence report shows a real picture.
// Dates are relative to today; everything is built on the device and can be deleted in Profile.
const entries = [
  { back: 6, care: 'Took Mum to her hospital appointment. The wait was four hours and she was confused afterwards.', context: 'I was shattered by the time we got home.' },
  { back: 4, care: 'Dad refused his tablets again and would not eat much.', context: 'I have not had a proper break in days and I do not know who to ask about help.' },
  { back: 3, care: 'Up three times in the night with Mum. I barely slept.', context: 'I had to leave work early to cover her morning care.' },
  { back: 1, care: 'Mum fell in the hallway overnight. She was not badly hurt but I called the out-of-hours GP.', context: 'I am worried about money if I have to cut my hours.' },
  { back: 0, care: 'A calmer day. We managed a short walk together.', context: '' },
];

export function demoDiary(today = localDay()) {
  const logs = [];
  for (const { back, care, context } of entries) {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - back);
    const occurredOn = date.toISOString().slice(0, 10);
    const { factors } = extractSignals(`${care} ${context}`);
    const log = createLog({ care, context, occurredOn, factors, safetyFlags: [] }, logs);
    const saved = new Date(`${occurredOn}T19:30:00`);
    logs.unshift({ ...log, savedAt: saved.toISOString(), capturedOn: occurredOn, demo: true });
  }
  return logs;
}
