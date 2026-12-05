function mean(values) {
  const xs = values.filter((v) => Number.isFinite(v))
  if (!xs.length) return null
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

function sd(values) {
  const xs = values.filter((v) => Number.isFinite(v))
  if (xs.length < 2) return null
  const m = mean(xs)
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1))
}

function round(value, places = 1) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

function pctChange(current, baseline) {
  if (!Number.isFinite(current) || !Number.isFinite(baseline) || baseline === 0) return null
  return ((current - baseline) / baseline) * 100
}

/**
 * Collapse rows from several providers into one row per day.
 * First non-null value wins in source order, so the result is stable.
 */
export function mergeDaily(rows) {
  const byDate = new Map()
  const ordered = [...(rows ?? [])].sort((a, b) =>
    String(a.source ?? '').localeCompare(String(b.source ?? '')),
  )

  for (const row of ordered) {
    if (!row?.date) continue
    const target = byDate.get(row.date) ?? { date: row.date, sources: [] }
    if (row.source && !target.sources.includes(row.source)) target.sources.push(row.source)
    for (const [key, value] of Object.entries(row)) {
      if (['date', 'user_id', 'source', 'sources'].includes(key)) continue
      if (target[key] == null && value != null) target[key] = value
    }
    byDate.set(row.date, target)
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Transparent weekly features from daily rows. No ML: rolling means,
 * a 7-vs-28 day comparison, and missing-data counts.
 */
export function computeFeatures(rows, options = {}) {
  const sorted = [...(rows ?? [])]
    .filter((r) => r?.date)
    .sort((a, b) => a.date.localeCompare(b.date))

  const week = sorted.slice(-7)
  const month = sorted.slice(-28)
  const targetSleep = options.targetSleepMinutes ?? 480

  const sleepValues = week.map((r) => r.sleep_minutes).filter(Number.isFinite)
  const sleepDebt7 = sleepValues.length
    ? sleepValues.reduce((sum, m) => sum + Math.max(0, targetSleep - m), 0)
    : null

  const sleepMean7 = mean(sleepValues)
  const sleepMean28 = mean(month.map((r) => r.sleep_minutes))
  const sleepSd28 = sd(month.map((r) => r.sleep_minutes))

  const rhrMean7 = mean(week.map((r) => r.resting_hr))
  const rhrMean28 = mean(month.map((r) => r.resting_hr))
  const hrvMean7 = mean(week.map((r) => r.hrv_ms))
  const hrvMean28 = mean(month.map((r) => r.hrv_ms))
  const stepsMean7 = mean(week.map((r) => r.steps))
  const stepsMean28 = mean(month.map((r) => r.steps))

  return {
    window: {
      days: sorted.length,
      from: sorted.at(0)?.date ?? null,
      to: sorted.at(-1)?.date ?? null,
      last7: week.length,
      last28: month.length,
    },
    coverage: {
      missingDays7: Math.max(0, 7 - week.length),
      missingSleep7: 7 - sleepValues.length,
    },
    sleep: {
      debt7: round(sleepDebt7, 0),
      mean7: round(sleepMean7, 0),
      mean28: round(sleepMean28, 0),
      sd28: round(sleepSd28, 1),
      z7: Number.isFinite(sleepSd28) && sleepSd28 > 0
        ? round((sleepMean7 - sleepMean28) / sleepSd28, 2)
        : null,
      awakeningsMean7: round(mean(week.map((r) => r.awakenings)), 1),
      efficiencyMean7: round(mean(week.map((r) => r.sleep_efficiency)), 1),
    },
    heart: {
      restingHr7: round(rhrMean7, 1),
      restingHr28: round(rhrMean28, 1),
      restingHrDelta: round(rhrMean7 != null && rhrMean28 != null ? rhrMean7 - rhrMean28 : null, 1),
      hrv7: round(hrvMean7, 1),
      hrv28: round(hrvMean28, 1),
      hrvRatio: round(hrvMean7 != null && hrvMean28 ? hrvMean7 / hrvMean28 : null, 2),
    },
    activity: {
      steps7: round(stepsMean7, 0),
      steps28: round(stepsMean28, 0),
      stepsDeltaPct: round(pctChange(stepsMean7, stepsMean28), 0),
      activeMinutes7: round(mean(week.map((r) => r.active_minutes)), 0),
    },
    oxygen: {
      spo2Mean7: round(mean(week.map((r) => r.spo2_avg)), 1),
      respiratoryRate7: round(mean(week.map((r) => r.respiratory_rate)), 1),
    },
  }
}
