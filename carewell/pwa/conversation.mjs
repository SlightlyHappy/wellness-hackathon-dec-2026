import { evaluateTier, factors as factorCatalog, localDay, safetyFlags as flagCatalog, weeklyFactors } from './tier.mjs';

const topics = [
  [/\b(sleep|nights?|tired|exhausted)\b/i, 'That sounds like a lot to carry. How has it affected your sleep this week?'],
  [/\b(work|shift|job)\b/i, 'How did fitting care around work affect you today?'],
  [/\b(appointment|hospital|transport)\b/i, 'What was hardest about getting everything organised?'],
];

const medicalRequest = /\b(dosage|dose|diagnose|diagnosis|prescribe|side effects)\b|\b(should|can) (i|we|they) (take|stop|start|give|change)\b/i;
const lowSignal = new Set([
  'about', 'after', 'again', 'and', 'are', 'been', 'before', 'but', 'can', 'could',
  'did', 'difficult', 'does', 'everything', 'for', 'from', 'had', 'has', 'have',
  'helped', 'here', 'how', 'into', 'just', 'more', 'our', 'out', 'really', 'said',
  'she', 'some', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'today', 'very', 'was', 'were', 'what', 'when', 'which', 'who',
  'will', 'with', 'would', 'you', 'your',
]);

export function relevantLogs(note, logs) {
  const tokens = new Set(words(note).filter((word) => word.length >= 3 && !lowSignal.has(word)));
  return logs.filter(({ care, context }) => words(`${care} ${context}`).some((word) => tokens.has(word))).slice(0, 2);
}

function words(text) {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}

export function advance(turns, logs) {
  const [care, ...context] = turns;
  const latest = turns.at(-1);
  if (medicalRequest.test(latest)) {
    return {
      reply: 'I can help record what happened and how it affected you. Please ask a qualified health professional about medical decisions. What would you like to record about your caring day?',
      draft: null,
      recordTurn: false,
    };
  }
  if (turns.length === 1) {
    const [related] = relevantLogs(care, logs);
    const question = topics.find(([pattern]) => pattern.test(care))?.[1]
      ?? topics.find(([pattern]) => related && pattern.test(related.care))?.[1]
      ?? 'Thanks for sharing that. What part of today took the most out of you?';
    return { reply: related ? `You’ve logged something similar before. ${question}` : question, draft: null, related };
  }
  return {
    reply: 'I’ve put that into a draft. You can check what I captured and choose what to save.',
    draft: { care, context: context.join('\n'), occurredOn: '' },
  };
}

export function createLog({ care, context, occurredOn, factors = [], safetyFlags = [] }, previousLogs = []) {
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
  const { current, previous } = weeklyFactors([...previousLogs, log], capturedOn);
  return { ...log, tier: evaluateTier(current, previous, log.safetyFlags) };
}
