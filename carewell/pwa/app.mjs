import * as api from './api.mjs';
import { advance, createLog, relevantLogs } from './conversation.mjs';
import { deleteLog, readLogs, saveLog } from './storage.mjs';
import { factors, localDay, safetyFlags } from './tier.mjs';

const messages = document.querySelector('#messages');
const conversation = document.querySelector('#conversation');
const note = document.querySelector('#note');
const draft = document.querySelector('#draft');
const logForm = document.querySelector('#log-form');
const history = document.querySelector('#logs');
const status = document.querySelector('#status');
const send = conversation.querySelector('button');
const safetyMessage = document.querySelector('#safety-message');
const safetyReview = document.querySelector('#safety-review');
const safetyReviewed = safetyReview.querySelector('input');
const suggestions = document.querySelector('#signal-suggestions');
const mode = document.querySelector('#conversation-mode');
const serverStatus = document.querySelector('#server-status');
const signals = document.querySelector('#signals');
const signalList = document.querySelector('#signal-list');
const signalSources = document.querySelector('#signal-sources');
let savedLogs = [];
let turns = [];
let modelMessages = [];
let suggestionsForCheckIn = null;
let live = false;

async function modelSignals(message) {
  const messages = [...modelMessages, { role: 'user', content: message }];
  const history = relevantLogs([...turns, message].join(' '), savedLogs)
    .map(({ care, context }) => `${care} ${context}`.trim().slice(0, 500));
  const response = await fetch('/api/conversation', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(11_000),
    body: JSON.stringify({ messages, history }),
  });
  if (!response.ok) throw new Error('Conversation unavailable');
  const result = await response.json();
  if (!Array.isArray(result.factors) || !Array.isArray(result.safetyFlags)) throw new Error('Signals unavailable');
  return result;
}

if ('speechSynthesis' in window) speechSynthesis.getVoices();

function addChoices(fieldset, name, choices) {
  for (const [value, text] of Object.entries(choices)) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = name;
    input.value = value;
    label.append(input, text);
    fieldset.append(label);
  }
}

const safetyGroup = document.querySelector('#safety-flags');
addChoices(document.querySelector('#factors'), 'factors', factors);
addChoices(safetyGroup, 'safetyFlags', safetyFlags);
function updateSafetyReview() {
  const hasConfirmedFlag = Boolean(safetyGroup.querySelector('input[name="safetyFlags"]:checked'));
  safetyMessage.hidden = !hasConfirmedFlag;
  safetyReview.hidden = hasConfirmedFlag || !suggestionsForCheckIn?.safetyFlags.length;
  safetyReviewed.required = !safetyReview.hidden;
  if (safetyReview.hidden) safetyReviewed.checked = false;
}
safetyGroup.addEventListener('change', updateSafetyReview);

function say(text, role, related) {
  const item = document.createElement('li');
  item.className = role;
  const label = document.createElement('strong');
  label.textContent = role === 'carer' ? 'You' : 'Carewell';
  const body = document.createElement('p');
  body.textContent = text;
  item.append(label, body);

  if (related) {
    const link = document.createElement('a');
    link.href = `#log-${related.id}`;
    link.textContent = 'View related care log';
    item.append(link);
  }

  if (role === 'carewell' && 'speechSynthesis' in window) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Read aloud';
    button.addEventListener('click', () => {
      const voices = speechSynthesis.getVoices().filter((voice) => voice.localService);
      const voice = voices.find((item) => item.lang.toLowerCase() === 'en-gb')
        ?? voices.find((item) => item.lang.toLowerCase().startsWith('en'));
      if (!voice) {
        status.textContent = 'An on-device English voice is unavailable. You can read the reply above.';
        return;
      }
      status.textContent = '';
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onerror = ({ error }) => {
        if (error !== 'interrupted' && error !== 'canceled') {
          status.textContent = 'Playback was unavailable. You can read the reply above.';
        }
      };
      speechSynthesis.speak(utterance);
    });
    item.append(button);
  }
  messages.append(item);
}

function startCheckIn(focus = false) {
  turns = [];
  modelMessages = [];
  suggestionsForCheckIn = null;
  draft.hidden = true;
  logForm.reset();
  updateSafetyReview();
  suggestions.hidden = true;
  conversation.hidden = false;
  messages.replaceChildren();
  say('How has caring been for you today?', 'carewell');
  if (focus) note.focus();
}

function mergeLogs(local, remote) {
  const byId = new Map();
  for (const log of [...local, ...remote]) {
    if (log?.id) byId.set(log.id, log);
  }
  return [...byId.values()].sort((first, second) => String(second.savedAt).localeCompare(String(first.savedAt)));
}

function renderSignals(data) {
  const features = data?.features;
  if (!features) return;
  const rows = [];
  if (Number.isFinite(features.sleep?.debt7)) {
    const total = Math.round(features.sleep.debt7);
    rows.push(['Sleep debt, last 7 days', `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m below target`]);
  }
  if (Number.isFinite(features.heart?.restingHrDelta)) {
    rows.push(['Resting heart rate', `${features.heart.restingHrDelta > 0 ? '+' : ''}${features.heart.restingHrDelta} bpm vs your month`]);
  }
  if (Number.isFinite(features.heart?.hrvRatio)) {
    rows.push(['HRV', `${Math.round(features.heart.hrvRatio * 100)}% of your usual`]);
  }
  if (Number.isFinite(features.activity?.stepsDeltaPct)) {
    rows.push(['Activity', `${features.activity.stepsDeltaPct}% steps vs your month`]);
  }
  signalList.replaceChildren();
  for (const [label, value] of rows) {
    const name = document.createElement('dt');
    name.textContent = label;
    const reading = document.createElement('dd');
    reading.textContent = value;
    signalList.append(name, reading);
  }
  signalSources.textContent = `Source: ${data.sources?.join(', ') || 'demo'} · demo data`;
  signals.hidden = rows.length === 0;
}

async function loadServer() {
  try {
    const [bio, catalogue, remote] = await Promise.all([
      api.biometrics(),
      api.providers(),
      api.careLogs(),
    ]);
    renderSignals(bio);
    const total = catalogue.providers?.length ?? 0;
    const live = catalogue.providers?.filter((provider) => provider.mode === 'live').length ?? 0;
    serverStatus.textContent = `Connected · ${total} device types${live ? ` · ${live} live` : ' · demo'}`;
    serverStatus.dataset.state = 'online';
    const merged = mergeLogs(savedLogs, remote.logs || []);
    if (merged.length !== savedLogs.length) {
      savedLogs = merged;
      await Promise.all(merged.map((log) => saveLog(log).catch(() => {})));
      renderHistory();
    }
  } catch {
    serverStatus.textContent = 'Local mode · server unavailable';
    serverStatus.dataset.state = 'offline';
  }
}

function renderHistory() {
  history.replaceChildren();
  if (!savedLogs.length) {
    history.textContent = 'Your saved care logs will appear here.';
    return;
  }
  for (const log of savedLogs) {
    const entry = document.createElement('article');
    entry.id = `log-${log.id}`;
    const heading = document.createElement('h3');
    heading.textContent = log.occurredOn
      ? new Date(`${log.occurredOn}T00:00:00`).toLocaleDateString('en-GB', { dateStyle: 'long' })
      : 'Care note';
    const saved = document.createElement('time');
    saved.dateTime = log.savedAt;
    saved.textContent = `Saved ${new Date(log.savedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`;
    const care = document.createElement('p');
    care.textContent = log.care;
    const context = document.createElement('p');
    context.textContent = log.context;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'secondary';
    remove.textContent = 'Delete log';
    remove.addEventListener('click', async () => {
      if (!window.confirm('Delete this care log from this device?')) return;
      remove.disabled = true;
      try {
        await deleteLog(log.id);
        api.deleteCareLog(log.id).catch(() => {});
        savedLogs = savedLogs.filter((item) => item.id !== log.id);
        renderHistory();
        status.textContent = 'Care log deleted.';
      } catch {
        remove.disabled = false;
        status.textContent = 'The log could not be deleted. Please try again.';
      }
    });
    entry.append(heading, saved, care);
    if (log.context) entry.append(context);
    if (log.tier) {
      const tier = document.createElement('p');
      tier.textContent = `Check-in: ${log.tier.label}`;
      tier.className = 'tier';
      tier.dataset.tier = log.tier.code;
      entry.append(tier);
    }
    entry.append(remove);
    history.append(entry);
  }
}

conversation.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = note.value.trim();
  if (!text || send.disabled) return;
  const newTurns = [...turns, text];
  say(text, 'carer');
  note.value = '';
  status.textContent = '';
  send.disabled = true;
  let signals;
  if (live) {
    status.textContent = 'Carewell is checking your note…';
    try {
      signals = await modelSignals(text);
      suggestionsForCheckIn = signals;
      status.textContent = '';
    } catch {
      suggestionsForCheckIn = null;
      status.textContent = 'Live replies are unavailable. Using the built-in check-in for this turn.';
    }
  }
  const result = advance(newTurns, savedLogs, signals);
  if (result.recordTurn !== false) {
    turns = newTurns;
    modelMessages.push({ role: 'user', content: text }, { role: 'assistant', content: result.reply });
  }
  say(result.reply, 'carewell', result.related);
  send.disabled = false;
  if (!result.draft) return;

  for (const [name, value] of Object.entries(result.draft)) {
    logForm.elements.namedItem(name).value = value;
  }
  const suggestedChoices = [
    ...(suggestionsForCheckIn?.factors ?? []).map((value) => Object.hasOwn(factors, value) ? factors[value] : null),
    ...(suggestionsForCheckIn?.safetyFlags ?? []).map((value) => Object.hasOwn(safetyFlags, value) ? safetyFlags[value] : null),
  ].filter(Boolean);
  if (suggestedChoices.length) {
    suggestions.textContent = `Please confirm what applies. Suggested from your check-in: ${suggestedChoices.join(' · ')}.`;
    suggestions.hidden = false;
  }
  conversation.hidden = true;
  draft.hidden = false;
  updateSafetyReview();
  logForm.elements.namedItem('occurredOn').max = localDay();
  logForm.elements.namedItem('care').focus();
});

logForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(logForm);
  const formData = {
    care: data.get('care'),
    context: data.get('context'),
    occurredOn: data.get('occurredOn'),
    factors: data.getAll('factors'),
    safetyFlags: data.getAll('safetyFlags'),
  };
  if (!formData.care.trim()) {
    status.textContent = 'Add a short note about what happened before saving.';
    return;
  }
  const controls = Array.from(logForm.elements);
  controls.forEach((control) => { control.disabled = true; });
  try {
    const log = createLog(formData, savedLogs);
    await saveLog(log);
    savedLogs.unshift(log);
    renderHistory();
    startCheckIn(true);
    status.textContent = 'Care log saved on this device.';
    api.saveCareLog(log)
      .then(() => { status.textContent = 'Care log saved on this device and synced to the server.'; })
      .catch(() => { status.textContent = 'Care log saved on this device. Server sync is unavailable.'; });
  } catch {
    status.textContent = 'This browser could not save the log. Your draft is still here.';
  } finally {
    controls.forEach((control) => { control.disabled = false; });
  }
});

document.querySelector('#discard').addEventListener('click', () => {
  startCheckIn(true);
  status.textContent = 'Draft discarded.';
});

send.disabled = true;
startCheckIn();
try {
  savedLogs = await readLogs();
  renderHistory();
} catch {
  history.textContent = 'Care history is unavailable in this browser.';
} finally {
  send.disabled = false;
}
loadServer();

// The OpenAI server runs on 8001; the static PWA stays on the built-in responder.
if (location.port === '8001' || new URLSearchParams(location.search).has('live')) {
  fetch('/api/conversation', { cache: 'no-store', signal: AbortSignal.timeout(3_000) })
    .then((response) => response.ok ? response.json() : null)
    .then((result) => {
      live = result?.enabled === true;
      if (live) mode.textContent = 'Live demo · Use fictional care notes. Your messages and short, relevant log excerpts are sent to OpenAI.';
    })
    .catch(() => {});
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
