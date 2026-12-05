export const REPORT_VERSION = 1;

export const routes = {
  assessment: {
    title: 'Evidence for a carer’s assessment',
    recipient: 'Adult social care team at your local council in England',
    source: ['NHS guidance on carer’s assessments', 'https://www.nhs.uk/social-care-and-support/support-and-benefits-for-carers/carer-assessments/'],
    sections: {
      responsibilities: 'Caring responsibilities and supervision',
      impact: 'Impact on health, work, relationships and daily life',
      support: 'Support mentioned and breaks from caring',
    },
    review: 'Check what support you would like, what you can continue to do, and the effect caring has on your own life.',
  },
  councilDirectPayment: {
    title: 'Carer evidence for a council direct payment discussion',
    recipient: 'Adult social care team at your local council in England',
    source: ['Care and support statutory guidance on direct payments', 'https://www.gov.uk/government/publications/care-act-2014-supporting-implementation/care-and-support-statutory-guidance#chapter-12-direct-payments'],
    sections: {
      needs: 'Care and support needs described in the diary',
      arrangements: 'Existing help, gaps and backup arrangements',
      outcomes: 'Effects of care and support on daily life',
    },
    review: 'If proposing payment to a close relative in the same household, discuss with the council why the arrangement is necessary to meet assessed care needs and outcomes.',
  },
  continuingHealthcare: {
    title: 'Carer evidence for NHS Continuing Healthcare',
    recipient: 'NHS Continuing Healthcare assessment team in England',
    source: ['NHS Decision Support Tool guidance', 'https://www.gov.uk/government/publications/nhs-continuing-healthcare-decision-support-tool/nhs-continuing-healthcare-decision-support-tool-guidance'],
    sections: {
      nature: 'Nature of care and support needs',
      intensity: 'Frequency, duration and intensity of support',
      complexity: 'Interactions between needs and support required',
      unpredictability: 'Changes in needs and unexpected events',
    },
    review: 'Check that examples cover typical care as well as changes in need, and add the care recipient’s perspective where available. The assessment team completes the formal Decision Support Tool.',
  },
  healthBudget: {
    title: 'Carer evidence for a personal health budget discussion',
    recipient: 'Personal health budget team at your integrated care board in England',
    source: ['NHS England guidance on direct payments for healthcare', 'https://www.england.nhs.uk/long-read/guidance-on-direct-payments-for-healthcare-understanding-the-regulations/'],
    sections: {
      needs: 'Care and support currently provided',
      outcomes: 'Reported outcomes and effects on daily life',
      arrangements: 'Support arrangements, gaps and backup care',
    },
    review: 'If proposing a family member or friend in the same household, discuss with the team why that arrangement is needed to meet the agreed care needs and what backup cover would be available.',
  },
  allowance: {
    title: 'Care diary for a Carer’s Allowance claim',
    recipient: 'Department for Work and Pensions in England and Wales',
    source: ['GOV.UK Carer’s Allowance claim guidance', 'https://www.gov.uk/carers-allowance/how-to-claim'],
    sections: {
      activities: 'Tasks and supervision for the person receiving care',
      timings: 'Frequency and time described in the diary',
    },
    review: 'Verify weekly hours for one person, accounting for overlapping tasks, and use the official claim process. Carer’s Allowance has a 35-hour weekly care requirement and other eligibility criteria.',
  },
};

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

// IndexedDB records are the source of truth. Older records may lack capturedOn.
export function reportRecords(logs) {
  return logs.filter((log) => typeof log.care === 'string' && log.care.trim()).map((log) => {
    const capturedOn = [log.capturedOn, log.savedAt?.slice(0, 10)].find(isDate) ?? null;
    return {
      id: log.id,
      occurredOn: isDate(log.occurredOn) ? log.occurredOn : null,
      capturedOn,
      care: log.care.trim(),
      context: typeof log.context === 'string' ? log.context.trim() : '',
    };
  }).sort((first, second) => {
    const firstDate = first.occurredOn ?? first.capturedOn ?? '';
    const secondDate = second.occurredOn ?? second.capturedOn ?? '';
    return firstDate.localeCompare(secondDate) || String(first.id).localeCompare(String(second.id));
  });
}

export function evidenceFor(records) {
  return records.map(({ id, ...record }, index) => ({ ...record, ref: `E${index + 1}` }));
}

export function evidenceFields(evidence) {
  const fields = new Map();
  for (const entry of evidence) {
    fields.set(`${entry.ref}.care`, { entry, text: entry.care });
    if (entry.context) fields.set(`${entry.ref}.context`, { entry, text: entry.context });
  }
  return fields;
}

export function validateGrouping(route, evidence, grouping) {
  if (!grouping || typeof grouping !== 'object' || Array.isArray(grouping)) return null;
  const fields = evidenceFields(evidence);
  const sections = Object.keys(route.sections);
  if (Object.keys(grouping).length !== sections.length) return null;
  for (const section of sections) {
    const refs = grouping[section];
    if (!Object.hasOwn(grouping, section) || !Array.isArray(refs) || refs.length > 4
      || new Set(refs).size !== refs.length || refs.some((ref) => !fields.has(ref))) return null;
  }
  return grouping;
}

const DEVICE_CAVEAT = 'Context from a connected device. It is not a clinical measurement and is not part of the statutory evidence.';

// Plain-English device rows, phrased the same way as the main app's signal panel.
export function formatDeviceSignals(data) {
  const features = data?.features;
  if (!features || typeof features !== 'object') return null;
  const rows = [];
  if (Number.isFinite(features.sleep?.debt7)) {
    const total = Math.round(features.sleep.debt7);
    rows.push([ 'Sleep debt, last 7 days', `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m below target` ]);
  }
  if (Number.isFinite(features.heart?.restingHrDelta)) {
    rows.push([ 'Resting heart rate', `${features.heart.restingHrDelta > 0 ? '+' : ''}${features.heart.restingHrDelta} bpm vs your month` ]);
  }
  if (Number.isFinite(features.heart?.hrvRatio)) {
    rows.push([ 'HRV', `${Math.round(features.heart.hrvRatio * 100)}% of your usual` ]);
  }
  if (Number.isFinite(features.activity?.stepsDeltaPct)) {
    rows.push([ 'Activity', `${features.activity.stepsDeltaPct}% steps vs your month` ]);
  }
  if (!rows.length) return null;
  const names = Array.isArray(data.sources) ? data.sources.filter((name) => typeof name === 'string' && name) : [];
  return {
    title: 'Device signals (synthetic demo data)',
    rows,
    source: `Source: ${names.join(', ') || 'demo'} · 28 days of synthetic data`,
    caveat: DEVICE_CAVEAT,
  };
}
