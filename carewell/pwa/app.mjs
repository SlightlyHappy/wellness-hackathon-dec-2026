import { advance, createLog } from './conversation.mjs';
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
let savedLogs = [];
let turns = [];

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
safetyGroup.addEventListener('change', () => {
  safetyMessage.hidden = !safetyGroup.querySelector('input:checked');
});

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
  draft.hidden = true;
  logForm.reset();
  safetyMessage.hidden = true;
  conversation.hidden = false;
  messages.replaceChildren();
  say('How has caring been for you today?', 'carewell');
  if (focus) note.focus();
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

conversation.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = note.value.trim();
  if (!text) return;
  const newTurns = [...turns, text];
  const result = advance(newTurns, savedLogs);
  if (result.recordTurn !== false) turns = newTurns;
  say(text, 'carer');
  say(result.reply, 'carewell', result.related);
  note.value = '';
  status.textContent = '';
  if (!result.draft) return;

  for (const [name, value] of Object.entries(result.draft)) {
    logForm.elements.namedItem(name).value = value;
  }
  conversation.hidden = true;
  draft.hidden = false;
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

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
