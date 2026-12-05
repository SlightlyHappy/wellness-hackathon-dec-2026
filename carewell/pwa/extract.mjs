// Deterministic, on-device signal extraction. It is the floor the check-in always has:
// the optional model can add to it, but a model outage never leaves the carer with an empty form.
// Output shape matches the model endpoint: { topic, medicalRequest, factors, safetyFlags }.

const factorRules = {
  sleep_disrupted: /\b(slept? (?:only |just )?(?:\d|one|two|three|four|a couple|an hour|badly|poorly|little)|barely slept|not slept|haven.?t slept|no sleep|up (?:all night|twice|three times|again|every)|awake (?:all|half)|sleepless|insomnia|broken (?:sleep|night)|exhausted|shattered|knackered|worn out|so tired)\b/i,
  unplanned_work_impact: /\b(left work|leave work|missed (?:a |my |two |three |some )?(?:shift|shifts|work|day|meeting|lesson|class|lecture)|off work|late for work|late to work|called in sick|took (?:a |the )?(?:day|time) off|work(?:ed)? (?:from home )?(?:cut|short)|boss|manager|shifts?|my job|at work|uni(?:versity)? (?:deadline|lecture)|study|college)\b/i,
  no_recent_break: /\b(no break|not had a break|haven.?t had a break|no time (?:for|to) myself|no time off|no respite|never get a break|not left (?:the house|her|him)|can.?t leave (?:her|him|mum|dad)|24\/7|round the clock|all day and (?:all )?night|haven.?t (?:been out|had a day))\b/i,
  help_request: /\b(need help|need support|don.?t know (?:who|where|how|if)|who (?:can|do) i|can i (?:ask|get)|council|carer.?s (?:assessment|allowance|leave)|benefits?|respite|support group|someone to talk|ask for help|what help)\b/i,
  isolation: /\b(lonely|alone|isolated|no one (?:to talk|understands|helps)|nobody (?:to talk|understands|helps|visits)|cut off|no friends|haven.?t seen (?:anyone|friends)|stopped seeing)\b/i,
  financial_pressure: /\b(money|afford|bills?|rent|debt|financial|can.?t pay|cost of|paying for|income|savings|worried about money|carer.?s allowance)\b/i,
  recipient_incident: /\b(fell|fall|fallen|a fall|collapsed|refused (?:her|his|their|to)|refusing|wandered|got lost|confused|hospital|a&e|ambulance|choking|bruise|wound|seizure|missed (?:her|his|their) (?:tablets?|meds?|medication)|wouldn.?t take|wouldn.?t eat|incontinen|agitated|aggressive)\b/i,
};

const safetyRules = {
  carer_crisis: /\b(can.?t (?:go on|cope|do this any ?more|carry on)|want to die|end it all|kill myself|hurt myself|no point (?:in )?(?:going|living|any)|better off without me|give up on (?:everything|life))\b/i,
  recipient_at_risk: /\b(not breathing|unconscious|unresponsive|chest pain|stroke|overdose|took too many|choking|bleeding (?:heavily|badly)|collapsed and|in danger|unsafe at home|gas (?:left|on))\b/i,
  safeguarding: /\b(hit (?:her|him|me)|hits (?:her|him|me)|being abused|abuse[sd]?|neglect(?:ed|ing)?|locked (?:in|her|him)|afraid of (?:him|her|them)|child (?:is )?(?:caring|looking after)|my (?:\d+|young|little) ?(?:year[- ]old)? ?(?:son|daughter|child) (?:does|has to|looks after))\b/i,
};

const topicOrder = [
  ['incident', 'recipient_incident'],
  ['sleep', 'sleep_disrupted'],
  ['work', 'unplanned_work_impact'],
  ['breaks', 'no_recent_break'],
  ['money', 'financial_pressure'],
  ['isolation', 'isolation'],
  ['help', 'help_request'],
];

const medicalRequest = /\b(dosage|dose|diagnose|diagnosis|prescribe|side effects)\b|\b(should|can) (i|we|they) (take|stop|start|give|change)\b/i;

export function extractSignals(text) {
  const note = String(text ?? '');
  const factors = Object.entries(factorRules).filter(([, pattern]) => pattern.test(note)).map(([key]) => key);
  const safetyFlags = Object.entries(safetyRules).filter(([, pattern]) => pattern.test(note)).map(([key]) => key);
  const topic = topicOrder.find(([, factor]) => factors.includes(factor))?.[0] ?? 'general';
  return { topic, medicalRequest: medicalRequest.test(note), factors, safetyFlags };
}

function addDays(day, delta) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Best-effort date of the care event. Returns '' when the note does not say, so the form stays honest.
// `today` is a YYYY-MM-DD local day.
export function inferDate(text, today) {
  const note = String(text ?? '').toLowerCase();
  if (/\b(yesterday|last night)\b/.test(note)) return addDays(today, -1);
  if (/\b(today|this morning|this afternoon|tonight|overnight|just now)\b/.test(note)) return today;
  const named = note.match(/\b(?:on |since |last )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (named) {
    const todayIndex = new Date(`${today}T12:00:00Z`).getUTCDay();
    const back = (todayIndex - weekdays.indexOf(named[1]) + 7) % 7 || 7;
    return addDays(today, -back);
  }
  return '';
}

// Combine the deterministic floor with whatever the model returned.
// The on-device reader is authoritative for what gets pre-ticked and for the safety alarm: small,
// cheap models over-flag. Model-only findings are kept apart as "maybe" hints the carer can accept.
export function mergeSignals(local, model) {
  if (!model) return { ...local, maybeFactors: [], maybeSafetyFlags: [] };
  return {
    ...model,
    topic: model.topic && model.topic !== 'general' ? model.topic : local.topic,
    medicalRequest: Boolean(model.medicalRequest || local.medicalRequest),
    factors: local.factors,
    safetyFlags: local.safetyFlags,
    maybeFactors: (model.factors ?? []).filter((factor) => !local.factors.includes(factor)),
    maybeSafetyFlags: (model.safetyFlags ?? []).filter((flag) => !local.safetyFlags.includes(flag)),
  };
}