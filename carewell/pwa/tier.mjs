export const factors = {
  sleep_disrupted: 'My sleep has been broken or poor',
  unplanned_work_impact: 'Caring unexpectedly affected my work or study',
  no_recent_break: 'I haven’t had a break from caring recently',
  help_request: 'I’d like help or information',
  isolation: 'I’ve felt lonely or cut off',
  financial_pressure: 'I’ve been worried about money',
  recipient_incident: 'Something went wrong for the person I care for',
};

export const safetyFlags = {
  carer_crisis: 'I may be unable to go on or might hurt myself',
  recipient_at_risk: 'The person I care for may be in danger now',
  safeguarding: 'I’m concerned about possible abuse, neglect, or a child carrying heavy caring duties',
};

export function evaluateTier(current, previous, flags) {
  const thisWeek = new Set(current);
  const lastWeek = new Set(previous);
  if (flags.length) return { code: 'red', label: 'Needs help now', rule: 'R1' };
  if (thisWeek.has('unplanned_work_impact') && !lastWeek.has('unplanned_work_impact')) {
    return { code: 'yellow2', label: 'Under strain', rule: 'R2' };
  }
  if (thisWeek.size >= 3) return { code: 'yellow2', label: 'Under strain', rule: 'R3' };
  if (thisWeek.size >= 2 && lastWeek.size >= 2) return { code: 'yellow2', label: 'Under strain', rule: 'R4' };
  if (thisWeek.size) return { code: 'yellow1', label: 'Stretched', rule: 'R5' };
  return { code: 'green', label: 'Steady', rule: 'R6' };
}

export function localDay(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function weeklyFactors(logs, today) {
  const monday = new Date(`${today}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const currentStart = monday.toISOString().slice(0, 10);
  monday.setUTCDate(monday.getUTCDate() - 7);
  const previousStart = monday.toISOString().slice(0, 10);
  const current = new Set();
  const previous = new Set();
  for (const log of logs) {
    if (!log.factors?.length) continue;
    const day = log.occurredOn ?? log.capturedOn ?? localDay(new Date(log.savedAt));
    if (day < previousStart || day > today) continue;
    const week = day >= currentStart ? current : previous;
    for (const factor of log.factors) week.add(factor);
  }
  return { current: Array.from(current), previous: Array.from(previous) };
}
