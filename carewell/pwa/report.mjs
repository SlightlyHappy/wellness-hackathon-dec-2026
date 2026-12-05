import { storedBiometrics } from './api.mjs';
import { evidenceFields, evidenceFor, formatDeviceSignals, reportRecords, REPORT_VERSION, routes, validateGrouping } from './report-core.mjs';
import { readLogs, useActiveStore } from './storage.mjs';

const form = document.querySelector('#report-form');
const controls = document.querySelector('#report-controls');
const start = document.querySelector('#report-start');
const end = document.querySelector('#report-end');
const undated = document.querySelector('#include-undated');
const deviceOption = document.querySelector('#device-option');
const includeDevice = document.querySelector('#include-device');
const deviceHelp = document.querySelector('#device-help');
const entryList = document.querySelector('#report-entries');
const build = document.querySelector('#build-report');
const group = document.querySelector('#group-report');
const status = document.querySelector('#report-status');
const actions = document.querySelector('#report-actions');
const preview = document.querySelector('#report-preview');
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const excluded = new Set();
let records = [];
let visible = [];
let deviceSummary = null;

function formatDate(value) {
  return dateFormat.format(new Date(value));
}

function entryDate(entry) {
  if (entry.occurredOn) return formatDate(entry.occurredOn);
  return entry.capturedOn ? `Date of care unknown · Recorded ${formatDate(entry.capturedOn)}` : 'Date of care unknown';
}

function element(tag, text = '') {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}

function clearReport() {
  preview.replaceChildren();
  preview.hidden = true;
  actions.hidden = true;
  status.textContent = '';
}

function updateButtons() {
  build.disabled = !visible.some((record) => !excluded.has(record.id));
  group.disabled = build.disabled;
}

function updateEntries() {
  const invalidRange = start.value && end.value && start.value > end.value;
  end.setCustomValidity(invalidRange ? 'Choose an end date on or after the start date.' : '');
  visible = invalidRange ? [] : records.filter(({ occurredOn }) => {
    if (!occurredOn) return undated.checked;
    return (!start.value || occurredOn >= start.value) && (!end.value || occurredOn <= end.value);
  });
  entryList.replaceChildren();
  if (!visible.length) {
    entryList.textContent = invalidRange ? 'Choose a valid date range.' : 'No entries match this selection.';
  }
  for (const record of visible) {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !excluded.has(record.id);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) excluded.delete(record.id);
      else excluded.add(record.id);
      updateButtons();
    });
    const description = element('span', `${entryDate(record)} · ${record.care}`);
    if (record.context) description.append(element('small', record.context));
    label.append(checkbox, description);
    entryList.append(label);
  }
  updateButtons();
}

function renderReport(route, evidence, statement, grouping, device) {
  const knownDates = evidence.flatMap(({ occurredOn }) => occurredOn ? [occurredOn] : []);
  const first = knownDates.at(0);
  const last = knownDates.at(-1);
  const period = first === last ? (first ? formatDate(first) : 'No dates of care supplied') : `${formatDate(first)} to ${formatDate(last)}`;
  const missingDates = evidence.length - knownDates.length;
  preview.append(
    element('h2', route.title),
    element('p', `Prepared for ${route.recipient}`),
    element('p', `Dates of care covered · ${period}`),
    element('p', `${evidence.length} selected ${evidence.length === 1 ? 'diary entry' : 'diary entries'} · ${missingDates} without a date of care`),
    element('p', 'Supporting evidence from a carer’s own diary. Review and confirm details before sharing.'),
  );
  if (statement) {
    const section = element('section');
    section.append(element('h3', 'Carer’s statement'), element('p', statement));
    preview.append(section);
  }
  if (device) {
    const section = element('section');
    section.className = 'report-device';
    const list = element('dl');
    list.className = 'report-signals';
    for (const [label, value] of device.rows) {
      list.append(element('dt', label), element('dd', value));
    }
    const sourceLine = element('p', device.source);
    sourceLine.className = 'fine';
    const caveatLine = element('p', device.caveat);
    caveatLine.className = 'fine';
    section.append(element('h3', device.title), list, sourceLine, caveatLine);
    preview.append(section);
  }
  if (grouping) {
    const fields = evidenceFields(evidence);
    const section = element('section');
    section.append(element('h3', 'Selected evidence by topic'));
    for (const [key, title] of Object.entries(route.sections)) {
      section.append(element('h4', title));
      if (!grouping[key].length) section.append(element('p', 'No example selected for this topic.'));
      for (const ref of grouping[key]) {
        const { entry, text } = fields.get(ref);
        section.append(element('p', `[${entry.ref}] ${text}`));
      }
    }
    preview.append(section);
  }
  const diary = element('section');
  diary.append(element('h3', 'Source diary'));
  for (const entry of evidence) {
    const item = element('div');
    item.className = 'evidence';
    item.append(element('h4', `[${entry.ref}] ${entryDate(entry)}`), element('p', entry.care));
    if (entry.context) item.append(element('strong', 'Impact or additional context'), element('p', entry.context));
    diary.append(item);
  }
  const review = element('section');
  const source = element('a', route.source[0]);
  source.href = route.source[1];
  review.append(
    element('h3', 'Details to check before sharing'),
    element('p', route.review),
    element('p', 'Check dates and timings against your records. This diary includes selected entries and may cover only part of the care provided.'),
    source,
  );
  preview.append(diary, review);
  preview.hidden = false;
  actions.hidden = false;
  preview.focus();
}

form.addEventListener('input', clearReport);
form.addEventListener('change', (event) => {
  if ([start, end, undated].includes(event.target)) updateEntries();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const evidence = evidenceFor(visible.filter((record) => !excluded.has(record.id)));
  if (!evidence.length || controls.disabled) return;
  clearReport();
  const routeKey = document.querySelector('#report-route').value;
  const route = routes[routeKey];
  const statement = document.querySelector('#report-statement').value.trim();
  let grouping;
  if (event.submitter === group) {
    controls.disabled = true;
    status.textContent = 'Grouping the selected entries…';
    try {
      const response = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: REPORT_VERSION, route: routeKey, evidence }),
        signal: AbortSignal.timeout(23_000),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result.version === REPORT_VERSION) grouping = validateGrouping(route, evidence, result.grouping);
    } catch {
      // The source diary is available when grouping fails.
    } finally {
      controls.disabled = false;
    }
    status.textContent = grouping ? 'Review the AI-selected evidence before sharing.' : 'AI grouping is unavailable. Your report includes the selected source diary.';
  }
  const device = deviceSummary && includeDevice.checked ? deviceSummary : null;
  renderReport(route, evidence, statement, grouping, device);
});

document.querySelector('#print-report').addEventListener('click', () => window.print());

try {
  useActiveStore();
  records = reportRecords(await readLogs());
  if (!records.length) {
    document.querySelector('#report-empty').hidden = false;
  } else {
    undated.checked = records.every(({ occurredOn }) => !occurredOn);
    controls.disabled = false;
    updateEntries();
  }
} catch {
  status.textContent = 'Care history is unavailable in this browser.';
}

storedBiometrics()
  .then((bio) => {
    deviceSummary = formatDeviceSignals(bio);
    if (!deviceSummary) return;
    includeDevice.checked = true;
    deviceOption.hidden = false;
    deviceHelp.hidden = false;
  })
  .catch(() => {});

fetch('/api/report', { cache: 'no-store', signal: AbortSignal.timeout(3_000) })
  .then((response) => response.ok ? response.json() : null)
  .then((result) => {
    if (result?.enabled !== true) return;
    group.hidden = false;
    document.querySelector('#report-model-help').hidden = false;
  })
  .catch(() => {});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
