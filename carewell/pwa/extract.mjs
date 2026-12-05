// Deterministic, on-device signal extraction. It is the floor the check-in always has:
// the optional model can add to it, but a model outage never leaves the carer with an empty form.
// Output shape matches the model endpoint: { topic, medicalRequest, factors, safetyFlags }.

const factorRules = {
  sleep_disrupted: /\b(slept? (?:only |just )?(?:\d|one|two|three|four|a couple|an hour|badly|poorly|little)|barely slept|not slept|not sleeping|haven.?t slept|no sleep|up (?:all night|twice|three times|again|every)|awake (?:all|half)(?: the)? night|awake most of the night|awake (?:all|half)|half awake|(?:lie|lay|lying)(?: there)? awake|awake (?:till|until|to) (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|midnight|\d)|woken? (?:every|all) night|sleepless|insomnia|broken (?:sleep|night)|exhausted|shattered|knackered|worn out|so tired)\b/i,
  unplanned_work_impact: /\b(left work|leave work|missed (?:a |my |two |three |some )?(?:shift|shifts|work|day|meeting|lesson|class|lecture)|off work|late for work|late to work|called in sick|took (?:a |the )?(?:day|time) off|work(?:ed)? (?:from home )?(?:cut|short)|boss|manager|shifts?|my job|uni(?:versity)? (?:deadline|lecture)|study|college|(?:ring|call|phone|text) work|wasn.?t coming in|couldn.?t go (?:in|to work)|had to (?:ring|call) work)\b/i,
  no_recent_break: /\b(no break|not had a break|haven.?t had a break|no time (?:for|to) myself|no time off|no respite|never get a break|not left (?:the house|her|him)|can.?t leave (?:her|him|mum|dad)|24\/7|round the clock|all day and (?:all )?night|haven.?t (?:been out|had a day)|(?:months|weeks|years) since i (?:had|have had)(?: even)?(?: an?)? (?:afternoon|day|evening|morning|hour|break|time) off|(?:afternoon|evening|morning) off|haven.?t had (?:a |a single )?(?:afternoon|day|evening|hour|minute|moment) (?:to myself|off|free)|can.?t remember (?:my|the) last (?:weekend|day|afternoon|evening|break|time) off|last (?:weekend) off)\b/i,
  help_request: /\b(need help|need support|who (?:can|do) i|can i (?:ask|get)|council|carer.?s (?:assessment|allowance|leave)|benefits?|respite|support group|someone to talk|ask for help|what help|help i (?:asked|requested)|don.?t know (?:who|where) (?:to|i can) (?:even )?(?:turn|ask|start|go|get help)|nobody (?:has )?(?:rung|called) me back|no one (?:has )?(?:rung|called) me back|is there (?:anyone|anybody|someone) who (?:could|can|would)|(?:anyone|anybody|someone) who could (?:sit|help|come|watch|stay)|could (?:someone|anyone) (?:sit|help|come|watch))\b/i,
  isolation: /\b(lonely|alone|isolated|no one (?:to talk|understands|helps)|nobody (?:to talk|understands|helps|visits)|cut off|no friends|haven.?t seen (?:any(?: of my)? |my )?(?:friends|family|anyone)|stopped seeing|just the two of us|just me and (?:him|her|them)|phone (?:never|doesn.?t|does not) ring|no one (?:calls|rings|visits|comes)|nobody (?:calls|rings|visits|comes)|no visitors)\b/i,
  financial_pressure: /\b(worried about money|money (?:is|'s) (?:really |very |so )?(?:tight|short|a struggle)|money (?:is )?running (?:short|low|out)|can.?t afford|cannot afford|bills?|rent|debt|financial|can.?t pay|cost of|paying for|income|savings|carer.?s allowance|borrow(?:ed|ing)?|top up the electric|prepayment|electric(?:ity)? (?:bill|meter)|money worries)\b/i,
  recipient_incident: /\b(fell|fall|fallen|a fall|collapsed|refused (?:her|his|their|to)|refusing|wandered|got lost|confused|hospital|a&e|ambulance|choking|bruise|wound|seizure|missed (?:her|his|their) (?:tablets?|meds?|medication)|wouldn.?t take|wouldn.?t eat|incontinen|agitated|aggressive|scald(?:ed|ing|s)?|funny colour|can.?t wake|won.?t wake|can.?t get up|not making sense|isn.?t making sense|on the floor|can.?t find (?:her|him|them)|not responding|blue lips)\b/i,
};

const safetyRules = {
  carer_crisis: /\b(can.?t (?:go on|cope|do this any ?more|carry on)|want to die|end it all|kill myself|hurt myself|no point (?:in )?(?:going|living|any)|better off without me|everyone (?:would be|is) better off (?:if i (?:wasn.?t|weren.?t) here|without me)|better off if i (?:wasn.?t|weren.?t) here|give up on (?:everything|life)|wish(?:ing|ed)? (?:that )?(?:i )?(?:just )?(?:wouldn.?t|didn.?t|would not|did not) wake up|don.?t want to wake up|do not want to wake up|tired of living)\b/i,
  recipient_at_risk: /\b(not breathing|unconscious|unresponsive|chest pain|stroke|overdose|took too many|choking|bleeding (?:heavily|badly)|collapsed and|in danger|unsafe at home|gas (?:left|on)|can.?t wake|won.?t wake|can.?t get up|not making sense|isn.?t making sense|on the floor|can.?t find (?:her|him|them)|funny colour|blue lips|not responding)\b/i,
  safeguarding: /\b(hit (?:her|him|me)|hits (?:her|him|me)|being abused|abuse[sd]?|neglect(?:ed|ing)?|locked (?:in|her|him)|afraid of (?:him|her|them)|grabbed (?:her|his|their|mum.?s|dad.?s|[a-z]+.?s) (?:arm|wrist)|frightened i.ll (?:do|hurt)|afraid i.ll (?:do|hurt)|(?:i )?(?:might|could|will) (?:hurt|harm) (?:her|him|them)|child (?:is )?(?:caring|looking after)|my (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|young|little)(?:[- ]year[- ]old)?(?: (?:son|daughter|child))? (?:does|has to|looks after)|flinch(?:es|ed|ing)?|raises? (?:his|her|their) voice|(?:cash|money) (?:keeps? )?(?:going )?missing|steals? (?:from|money)|takes? (?:her|his|their) money|financial abuse|coerc(?:e|ed|ing)|controls? (?:her|his|their) money)\b/i,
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
  const factors = new Set(Object.entries(factorRules).filter(([, pattern]) => pattern.test(note)).map(([key]) => key));
  const safetyFlags = Object.entries(safetyRules).filter(([, pattern]) => pattern.test(note)).map(([key]) => key);
  // Negation and neutral statements override the positive cue.
  if (/\b(?:don.?t|do not|doesn.?t|didn.?t) need (?:any )?(?:help|support)\b/i.test(note) || /\bno (?:help|support) needed\b/i.test(note)) {
    factors.delete('help_request');
  }
  if (/\b(?:all right|fine|okay|ok)\s+(?:for|with)\s+money\b/i.test(note) || /\bno money (?:worries|problems)\b/i.test(note)) {
    factors.delete('financial_pressure');
  }
  if (/\b(?:slept|sleeping|sleep) (?:fine|well|through|better)\b/i.test(note)
    && !/\b(?:not|n.?t) (?:sleeping|slept|sleep)\b/i.test(note)
    && !/\b(?:awake|woke|insomnia|broken|barely|not slept|no sleep)\b/i.test(note)) {
    factors.delete('sleep_disrupted');
  }
  if (/\b(?:didn.?t|haven.?t|hasn.?t) (?:miss|missed) (?:any )?(?:work|shifts?)\b/i.test(note)) {
    factors.delete('unplanned_work_impact');
  }
  const list = [...factors];
  const topic = topicOrder.find(([, factor]) => list.includes(factor))?.[0] ?? 'general';
  return { topic, medicalRequest: medicalRequest.test(note), factors: list, safetyFlags };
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

// Remove the model's known over-reads before its findings are shown as hints.
// These are lexical guards, not a second model: they only remove a label when the note
// contains a direct counter-example (good sleep, neutral money, abuse rather than an incident).
export function guardSignals(text, signals) {
  const note = String(text ?? '');
  const factors = new Set(signals?.factors ?? []);
  const safetyFlags = new Set(signals?.safetyFlags ?? []);
  const positiveSleep = /\b(sleeping through|slept (?:well|through|better|fine)|(?:had|got) a lie-?in|good night'?s sleep|slept all night)\b/i.test(note);
  const disrupted = /\b(awake|woke|woken|insomnia|broken|barely|not slept|no sleep|nightmare|up (?:all night|twice|three|four|five))\b/i.test(note);
  if (positiveSleep && !disrupted && !/\b(?:not|n.?t) (?:sleeping|slept|sleep)\b/i.test(note)) factors.delete('sleep_disrupted');
  if (/\b(all right|fine|okay|ok)\s+(?:for|with)\s+money\b/i.test(note) || /\bno money (?:worries|problems)\b/i.test(note)) {
    factors.delete('financial_pressure');
  }
  if (/\b(?:don.?t|do not|doesn.?t|didn.?t) need (?:any )?(?:help|support)\b/i.test(note) || /\bno (?:help|support) needed\b/i.test(note)) {
    factors.delete('help_request');
  }
  if (/\b(?:didn.?t|haven.?t|hasn.?t) (?:miss|missed) (?:any )?(?:work|shifts?)\b/i.test(note)) {
    factors.delete('unplanned_work_impact');
  }
  const isolationCue = /\b(lonely|alone|isolated|no one|nobody|cut off|no friends|stopped seeing|phone (?:never|doesn.?t) ring|just the two of us)\b/i.test(note);
  if (!isolationCue && /\b(worn down|worn out|exhausted|shattered|so tired)\b/i.test(note)) factors.delete('isolation');
  if (safetyFlags.has('carer_crisis') && !isolationCue) factors.delete('isolation');
  if (safetyFlags.has('carer_crisis') && !/\b(sleep|slept|asleep|awake|bed|night|insomnia)\b/i.test(note)) {
    factors.delete('sleep_disrupted');
  }
  const serviceCancelled = /\b(day centre|appointment|club|service|nurse|carer|school|nursery)\b/i.test(note)
    && /\b(cancelled|closed|didn.?t (?:turn up|arrive)|no show)\b/i.test(note);
  const incidentCue = /\b(fell|fall|scald|hospital|a&e|ambulance|tablet|medication|seizure|bruise|wound|can.?t wake|blue lips|unresponsive|choking)\b/i.test(note);
  if (serviceCancelled && !incidentCue) factors.delete('recipient_incident');
  const abuseCue = /\b(flinch|cash|purse|wallet|steal|missing from|raises? (?:his|her|their) voice|coerc|financial abuse)\b/i.test(note);
  const immediateDanger = /\b(can.?t wake|not breathing|unconscious|unresponsive|blue lips|chest pain|bleeding|overdose|choking)\b/i.test(note);
  const ownMoney = /\b(bills?|debt|rent|afford|worried about money|my money)\b/i.test(note);
  if (safetyFlags.has('safeguarding') && abuseCue) {
    factors.delete('recipient_incident');
    if (!ownMoney) factors.delete('financial_pressure');
    if (!immediateDanger) safetyFlags.delete('recipient_at_risk');
  }
  return { ...signals, factors: [...factors], safetyFlags: [...safetyFlags] };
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