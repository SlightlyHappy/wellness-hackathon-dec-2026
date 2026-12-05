import { evaluateTier, factors as factorCatalog, localDay, safetyFlags as flagCatalog, weeklyFactors } from './tier.mjs';

const topics = [
  [/\b(sleep|nights?|tired|exhausted)\b/i, 'That sounds like a lot to carry. How has it affected your sleep this week?'],
  [/\b(work|shift|job)\b/i, 'How did fitting care around work affect you today?'],
  [/\b(appointment|hospital|transport)\b/i, 'What was hardest about getting everything organised?'],
];

const medicalRequest = /\b(dosage|dose|diagnose|diagnosis|prescribe|side effects)\b|\b(should|can) (i|we|they) (take|stop|start|give|change)\b/i;
const adviceLanguage = /\b(you should|you must|you need to|i recommend|why don.t you|have you tried|consider trying)\b|\b(take|give|stop|start|adjust|change|increase|reduce)\b.{0,40}\b(pill|medication|dose|dosage|medicine|tablet|supplement|treatment)\w*\b/i;
const continuation = /\b(again|same thing|same issue|as before|another night|still happening)\b/i;
const modelQuestions = {
  sleep: topics[0][1],
  work: topics[1][1],
  appointments: topics[2][1],
  breaks: 'When did you last get some time to yourself?',
  help: 'What would make the biggest difference for you right now?',
  isolation: 'Is there anyone you’ve been able to talk to about how things have been?',
  money: 'What part of the financial pressure would you most like support with?',
  incident: 'What happened, and how did it affect you as a carer?',
};
const lowSignal = new Set([
  'about', 'after', 'again', 'and', 'are', 'been', 'before', 'but', 'can', 'could',
  'did', 'difficult', 'does', 'everything', 'for', 'from', 'had', 'has', 'have',
  'helped', 'here', 'how', 'into', 'just', 'more', 'our', 'out', 'really', 'said',
  'she', 'some', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'today', 'very', 'was', 'were', 'what', 'when', 'which', 'who',
  'will', 'with', 'would', 'you', 'your',
]);

export function relevantLogs(note, logs) {
  const tokens = new Set(keywords(note));
  if (!tokens.size) return [];
  return logs.map((log) => ({
    log,
    score: new Set(keywords(`${log.care} ${log.context}`).filter((word) => tokens.has(word))).size,
  })).filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, 2).map(({ log }) => log);
}

function keywords(text) {
  const normalized = text.toLowerCase()
    .replace(/\b(father|dad)\b/g, 'dad')
    .replace(/\b(mother|mum|mom)\b/g, 'mum')
    .replace(/\b(overnight|tonight|nights?)\b/g, 'night')
    .replace(/\b(slept|sleeping|asleep)\b/g, 'sleep');
  return (normalized.match(/[a-z]+/g) ?? []).filter((word) => word.length >= 3 && !lowSignal.has(word));
}

export function greeting(profile) {
  const name = profile?.name?.trim();
  const hello = name ? `Hi ${name}.` : 'Hi.';
  return `${hello} What would you like to share about caring today?`;
}

function safeText(value) {
  return typeof value === 'string' && !adviceLanguage.test(value) ? value.trim() : '';
}

function conversationalQuestion(signals) {
  const question = safeText(signals?.question);
  if (!/^(?:(what|how|when|where|who|which|has|have|did|does|is|are|was|were)\b|(?:could|would) you (?:tell|describe|share|walk)\b)[^?\n]+\?$/i.test(question)) return '';
  const acknowledgement = safeText(signals.acknowledgement).replace(/[?\n]/g, '');
  return acknowledgement ? `${acknowledgement} ${question}` : question;
}

export function confirmsRepeat(answer) {
  const text = answer.trim();
  if (/\b(no|different|not|unsure|uncertain|maybe|think|probably|possibly)\b/i.test(text) || text.includes('?')) return false;
  return /^(yes|yeah|yep|same|similar)\W*$/i.test(text)
    || /\b((?:same|similar) (?:thing|issue|situation|problem)|same as (?:last time|before)|similar to (?:last time|before|that)|just like (?:last time|before))\b/i.test(text);
}

function historyReference(related, signals) {
  const acknowledgement = safeText(signals?.acknowledgement);
  const words = (text) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  const normal = ` ${words(acknowledgement).join(' ')} `;
  const copiesLog = [related.care, related.context].some((text) => {
    const original = words(text ?? '');
    const length = Math.min(6, original.length);
    return length >= 3 && original.slice(0, original.length - length + 1)
      .some((_, start) => normal.includes(` ${original.slice(start, start + length).join(' ')} `));
  });
  if (acknowledgement && !/[“”"\n?]/.test(acknowledgement) && !copiesLog) return acknowledgement;
  return related.factors?.includes('sleep_disrupted')
    ? 'You mentioned disrupted sleep in an earlier check-in.'
    : 'This sounds like it may relate to an earlier check-in.';
}

export function advance(turns, logs, signals, { relatedLogs = [], finish = false, answeredComparison = false, closeOffered = false, previousQuestions = [] } = {}) {
  const [care, ...context] = turns;
  const latest = turns.at(-1);
  const logDraft = {
    care: safeText(signals?.careSummary) || care,
    context: safeText(signals?.impactSummary) || context.join('\n'),
    occurredOn: signals?.occurredOn ?? '',
  };
  if (signals?.safetyFlags.length) {
    return {
      reply: 'I’m concerned someone might need help now. If anyone is in immediate danger, contact local emergency services.',
      draft: finish ? logDraft : null,
    };
  }
  if (medicalRequest.test(latest) || signals?.medicalRequest) {
    return {
      reply: 'I can help record what happened and how it affected you. Please ask a qualified health professional about medical decisions. What would you like to record about your caring day?',
      draft: null,
      recordTurn: false,
    };
  }
  if (finish) return { draft: logDraft };
  const secondLiveTurn = turns.length === 2 && (typeof signals?.ready === 'boolean' || answeredComparison);
  if (!closeOffered && (turns.length === 1 || secondLiveTurn || (turns.length === 3 && signals?.ready === false))) {
    const referenced = Number.isInteger(signals?.historyIndex) ? relatedLogs[signals.historyIndex] : undefined;
    const [localMatch] = relevantLogs(care, logs);
    const generated = conversationalQuestion(signals);
    const related = referenced ?? (turns.length === 1 ? localMatch : undefined);
    if (turns.length === 1 && related && continuation.test(care)) {
      return {
        reply: `${historyReference(related, referenced ? signals : null)} Was this a similar situation, or was something different this time?`,
        draft: null, related, compareWith: related,
      };
    }
    const firstQuestion = (signals && Object.hasOwn(modelQuestions, signals.topic) ? modelQuestions[signals.topic] : null)
      ?? topics.find(([pattern]) => pattern.test(care))?.[1]
      ?? topics.find(([pattern]) => related && pattern.test(related.care))?.[1]
      ?? 'Thanks for sharing that. What would you like me to remember about it?';
    const patternKnown = continuation.test(turns.join(' ')) || /\b(every night|several nights|most nights|for (?:the (?:last|past) )?\w+ (?:nights|days|weeks|months)|first time|only last night|never happened before)\b/i.test(turns.join(' '));
    const nextQuestion = !patternKnown && turns.length === 2 ? 'Is this a new pattern, or has it happened before?' : '';
    const question = generated || (turns.length === 1 ? firstQuestion : nextQuestion);
    const questionText = (text) => text.toLowerCase().match(/[^.!?\n]+\?\s*$/)?.[0].trim();
    if (question && !previousQuestions.some((previous) => questionText(previous) === questionText(question))) {
      const leadIn = related && !generated ? 'You’ve logged something similar before. ' : '';
      return { reply: `${leadIn}${question}`, draft: null, related };
    }
  }
  return {
    reply: closeOffered ? 'I’ve added that to this check-in.' : 'Is there anything else you’d like to add?',
    offerClose: !closeOffered,
    draft: null,
  };
}

export function createLog({ care, context, occurredOn, factors = [], safetyFlags = [], repeatedFromLogId }, previousLogs = []) {
  const saved = new Date();
  const capturedOn = localDay(saved);
  const log = {
    id: crypto.randomUUID(),
    care: care.trim(),
    context: context.trim(),
    occurredOn: occurredOn || null,
    capturedOn,
    savedAt: saved.toISOString(),
    factors: Array.from(new Set(factors.filter((factor) => Object.hasOwn(factorCatalog, factor)))),
    safetyFlags: Array.from(new Set(safetyFlags.filter((flag) => Object.hasOwn(flagCatalog, flag)))),
  };
  if (repeatedFromLogId && previousLogs.some(({ id }) => id === repeatedFromLogId)) {
    log.repeatedFromLogId = repeatedFromLogId;
  }
  // Evaluate the log against the week it describes, not the week it was typed.
  const reference = log.occurredOn ?? capturedOn;
  const { current, previous } = weeklyFactors([...previousLogs, log], reference);
  return { ...log, tier: evaluateTier(current, previous, log.safetyFlags) };
}
