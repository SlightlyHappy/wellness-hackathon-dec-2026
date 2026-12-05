export const FACTOR_IDS = [
  'sleep_disrupted',
  'unplanned_work_impact',
  'no_recent_break',
  'help_request',
  'isolation',
  'financial_pressure',
  'recipient_incident',
]

export const SAFETY_FLAG_IDS = ['carer_crisis', 'recipient_at_risk', 'safeguarding']

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

export function normaliseCareLog(body = {}) {
  const care = typeof body.care === 'string' ? body.care.trim() : ''
  if (!care) throw new Error('care_required')
  if (care.length > 1500) throw new Error('care_too_long')

  const context = typeof body.context === 'string' ? body.context.trim().slice(0, 4500) : ''
  const factors = Array.isArray(body.factors)
    ? [...new Set(body.factors.filter((factor) => FACTOR_IDS.includes(factor)))]
    : []
  const safetyFlags = Array.isArray(body.safetyFlags)
    ? [...new Set(body.safetyFlags.filter((flag) => SAFETY_FLAG_IDS.includes(flag)))]
    : []

  const tier = body.tier && typeof body.tier === 'object'
    ? {
        code: String(body.tier.code ?? '').slice(0, 20),
        label: String(body.tier.label ?? '').slice(0, 40),
        rule: String(body.tier.rule ?? '').slice(0, 20),
      }
    : null

  const id = typeof body.id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(body.id) ? body.id : null
  const savedAt = typeof body.savedAt === 'string' && Number.isFinite(Date.parse(body.savedAt))
    ? new Date(body.savedAt).toISOString()
    : new Date().toISOString()

  return {
    id,
    care,
    context,
    factors,
    safetyFlags,
    tier,
    savedAt,
    occurredOn: isDate(body.occurredOn) ? body.occurredOn : null,
    capturedOn: isDate(body.capturedOn) ? body.capturedOn : null,
  }
}

export function rowToCareLog(row) {
  if (!row) return null
  return {
    id: row.id,
    care: row.care,
    context: row.context,
    factors: JSON.parse(row.factors || '[]'),
    safetyFlags: JSON.parse(row.safety_flags || '[]'),
    occurredOn: row.occurred_on,
    capturedOn: row.captured_on,
    savedAt: row.saved_at,
    tier: row.tier_code
      ? { code: row.tier_code, label: row.tier_label, rule: row.tier_rule }
      : null,
  }
}
