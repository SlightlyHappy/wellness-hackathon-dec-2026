import { advance, confirmsRepeat, createLog, greeting, relevantLogs } from './conversation.mjs';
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
const possibleSafetyConcern = document.querySelector('#possible-safety-concern');
const safetyReview = document.querySelector('#safety-review');
const safetyReviewed = safetyReview.querySelector('input');
const mode = document.querySelector('#conversation-mode');
const recapActions = document.querySelector('#recap-actions');
const saveRecap = document.querySelector('#save-recap');
const changeRecap = document.querySelector('#change-recap');
const voiceSettings = document.querySelector('#voice-settings');
const voiceChoice = document.querySelector('#voice-choice');
const profileForm = document.querySelector('#profile-form');
const finishCheckIn = document.querySelector('#finish-check-in');
const repeatChoice = document.querySelector('#repeat-link-choice');
const repeatCheckbox = logForm.elements.namedItem('repeatOccurrence');
let savedLogs = [];
let turns = [];
let closeOffered = false;
let safetyFlagsThisCheckIn = new Set();
let pendingComparison = null;
let repeatedFromLogId = null;
let modelMessages = [];
let suggestionsForCheckIn = null;
let live = false;
let profile = { name: '', context: '' };
const profileStorageKey = 'carewell-profile';
try {
  const saved = JSON.parse(localStorage.getItem(profileStorageKey));
  if (typeof saved?.name === 'string') profile.name = saved.name.slice(0, 60);
  if (typeof saved?.context === 'string') profile.context = saved.context.slice(0, 400);
} catch {
  // The check-in still works when local profile storage is unavailable.
}
profileForm.elements.namedItem('name').value = profile.name;
profileForm.elements.namedItem('context').value = profile.context;

async function modelSignals(message, relatedLogs) {
  const messages = [...modelMessages, { role: 'user', content: message }];
  const history = relatedLogs.map(({ care, context, occurredOn, capturedOn, savedAt }) => ({
    excerpt: `${care} ${context}`.trim().slice(0, 500),
    occurredOn: occurredOn ?? null,
    loggedOn: capturedOn ?? savedAt?.slice(0, 10) ?? null,
  }));
  const response = await fetch('/api/conversation', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(11_000),
    body: JSON.stringify({
      messages, history, profile, today: localDay(),
      historyStatus: history.length ? 'matched' : savedLogs.length ? 'not_matched' : 'empty',
    }),
  });
  if (!response.ok) throw new Error('Conversation unavailable');
  const result = await response.json();
  if (!Array.isArray(result.factors) || !Array.isArray(result.safetyFlags)) throw new Error('Signals unavailable');
  return result;
}

function localVoices() {
  return speechSynthesis.getVoices().filter(({ localService, lang }) => localService && lang.toLowerCase().startsWith('en'));
}

function preferredVoice(voices) {
  const familiarNames = /\b(female|sonia|susan|hazel|kate|serena|martha|stephanie|samantha|karen|moira|tessa|zira|aria|jenny|libby)\b/i;
  const britishEnglish = (voice) => voice.lang.toLowerCase() === 'en-gb';
  return voices.find((voice) => britishEnglish(voice) && familiarNames.test(voice.name))
    ?? voices.find((voice) => familiarNames.test(voice.name))
    ?? voices.find(britishEnglish)
    ?? voices[0];
}

function refreshVoices() {
  const voices = localVoices();
  const selected = voices.find((voice) => voice.voiceURI === voiceChoice.value) ?? preferredVoice(voices);
  voiceChoice.replaceChildren(...voices.map((voice) => new Option(voice.name, voice.voiceURI)));
  if (selected) voiceChoice.value = selected.voiceURI;
  voiceSettings.hidden = voices.length < 2;
}

if ('speechSynthesis' in window) {
  refreshVoices();
  speechSynthesis.addEventListener('voiceschanged', refreshVoices);
}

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
  const suggestedFlags = Object.entries(safetyFlags)
    .filter(([code]) => suggestionsForCheckIn?.safetyFlags.includes(code))
    .map(([, label]) => label);
  possibleSafetyConcern.hidden = suggestedFlags.length === 0;
  possibleSafetyConcern.textContent = suggestedFlags.length ? `Possible concern to review: ${suggestedFlags.join(' · ')}.` : '';
  safetyReview.hidden = hasConfirmedFlag || !suggestionsForCheckIn?.safetyFlags.length;
  safetyReviewed.required = !safetyReview.hidden;
  if (safetyReview.hidden) safetyReviewed.checked = false;
}
safetyGroup.addEventListener('change', updateSafetyReview);

function say(text, role, related, usedOpenAI = false) {
  const item = document.createElement('li');
  item.className = role;
  const label = document.createElement('strong');
  label.textContent = role === 'carer' ? 'You' : 'Carewell';
  const body = document.createElement('p');
  body.textContent = text;
  item.append(label, body);

  if (usedOpenAI) {
    const badge = document.createElement('small');
    badge.className = 'response-source';
    badge.textContent = 'OpenAI used';
    item.append(badge);
  }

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
      const voices = localVoices();
      const voice = voices.find((item) => item.voiceURI === voiceChoice.value) ?? preferredVoice(voices);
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
  closeOffered = false;
  safetyFlagsThisCheckIn = new Set();
  pendingComparison = null;
  repeatedFromLogId = null;
  modelMessages = [];
  suggestionsForCheckIn = null;
  draft.hidden = true;
  logForm.reset();
  updateSafetyReview();
  recapActions.hidden = true;
  finishCheckIn.hidden = true;
  conversation.hidden = false;
  messages.replaceChildren();
  say(greeting(profile), 'carewell');
  if (focus) note.focus();
}

function loadRecap(logDraft, signals) {
  repeatChoice.hidden = !repeatedFromLogId;
  repeatCheckbox.checked = Boolean(repeatedFromLogId);
  for (const [name, value] of Object.entries(logDraft)) {
    logForm.elements.namedItem(name).value = value;
  }
  for (const input of document.querySelectorAll('#factors input')) {
    input.checked = signals?.factors.includes(input.value) ?? false;
  }
  const safetyConcern = Boolean(signals?.safetyFlags.length);
  saveRecap.hidden = safetyConcern;
  changeRecap.textContent = safetyConcern ? 'Review safety concern' : 'Change something';
  recapActions.hidden = false;
  finishCheckIn.hidden = true;
  conversation.hidden = true;
  updateSafetyReview();
  logForm.elements.namedItem('occurredOn').max = localDay();
  (safetyConcern ? changeRecap : saveRecap).focus();
}

function recapText(logDraft, signals) {
  const excerpt = (value) => value.length > 220 ? `${value.slice(0, 219).trimEnd()}…` : value;
  const date = logDraft.occurredOn
    ? `\n\nWhen: ${new Date(`${logDraft.occurredOn}T00:00:00`).toLocaleDateString('en-GB', { dateStyle: 'long' })}`
    : '';
  const impact = logDraft.context ? `\n\nHow it affected you: “${excerpt(logDraft.context)}”` : '';
  const categories = Object.entries(factors)
    .filter(([code]) => signals?.factors.includes(code))
    .map(([, label]) => label);
  const tagged = categories.length ? `\n\nI’ve tagged this with: ${categories.join(' · ')}.` : '';
  const repeat = repeatedFromLogId ? '\n\nI’ll link this as a repeat of the earlier care log.' : '';
  return `Here’s what I heard.\n\nWhat happened: “${excerpt(logDraft.care)}”${date}${impact}${tagged}${repeat}\n\nDoes that sound right, or would you like to change anything?`;
}

changeRecap.addEventListener('click', () => {
  recapActions.hidden = true;
  draft.hidden = false;
  const firstSafetyChoice = safetyGroup.querySelector('input[name="safetyFlags"]');
  (suggestionsForCheckIn?.safetyFlags.length ? firstSafetyChoice : logForm.elements.namedItem('care')).focus();
});

saveRecap.addEventListener('click', () => logForm.requestSubmit());
function finishConversation() {
  if (!turns.length || send.disabled) return;
  if (safetyFlagsThisCheckIn.size) {
    suggestionsForCheckIn = {
      ...suggestionsForCheckIn, factors: suggestionsForCheckIn?.factors ?? [],
      safetyFlags: [...safetyFlagsThisCheckIn],
    };
  }
  const result = advance(turns, savedLogs, suggestionsForCheckIn, { finish: true });
  if (!result.draft) return;
  say(recapText(result.draft, suggestionsForCheckIn), 'carewell');
  loadRecap(result.draft, suggestionsForCheckIn);
}
finishCheckIn.addEventListener('click', finishConversation);

profileForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(profileForm);
  profile = { name: data.get('name').trim(), context: data.get('context').trim() };
  try {
    localStorage.setItem(profileStorageKey, JSON.stringify(profile));
    status.textContent = 'Profile saved on this device.';
  } catch {
    status.textContent = 'This browser could not save your profile. It is available for this visit.';
  }
  if (!turns.length && !send.disabled) startCheckIn();
  document.querySelector('#profile-settings').open = false;
});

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
    if (log.repeatedFromLogId) {
      const repeat = document.createElement('p');
      repeat.textContent = 'Repeat occurrence';
      if (savedLogs.some(({ id }) => id === log.repeatedFromLogId)) {
        const link = document.createElement('a');
        link.href = `#log-${log.repeatedFromLogId}`;
        link.textContent = 'View earlier care log';
        repeat.append(' · ', link);
      }
      entry.append(repeat);
    }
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
  if (closeOffered && /^(?:no(?: thanks| thank you)?|(?:no[, ]+)?that[’']?s (?:all|everything)(?: for now)?|nothing else|i[’']?m done|end check-in)[.! ]*$/i.test(text)) {
    say(text, 'carer');
    note.value = '';
    finishConversation();
    return;
  }
  const newTurns = [...turns, text];
  const comparison = pendingComparison;
  const relatedLogs = relevantLogs(newTurns.join(' '), savedLogs);
  if (comparison && !relatedLogs.includes(comparison)) relatedLogs.unshift(comparison);
  relatedLogs.splice(2);
  say(text, 'carer');
  note.value = '';
  status.textContent = '';
  send.disabled = true;
  finishCheckIn.hidden = true;
  let signals;
  if (live && newTurns.length <= 4) {
    status.textContent = 'Carewell is checking your note…';
    try {
      signals = await modelSignals(text, relatedLogs);
      status.textContent = '';
    } catch {
      status.textContent = 'Live replies are unavailable. Using the built-in check-in for this turn.';
    }
  }
  const result = advance(newTurns, savedLogs, signals, {
    relatedLogs, answeredComparison: Boolean(comparison), closeOffered,
    previousQuestions: modelMessages.filter(({ role }) => role === 'assistant').map(({ content }) => content),
  });
  if (result.recordTurn !== false) {
    if (comparison && confirmsRepeat(text)) repeatedFromLogId = comparison.id;
    pendingComparison = result.compareWith ?? null;
    closeOffered ||= Boolean(result.offerClose);
    if (signals) {
      suggestionsForCheckIn = signals;
      signals.safetyFlags.forEach((flag) => safetyFlagsThisCheckIn.add(flag));
    } else if (suggestionsForCheckIn) {
      const { careSummary, impactSummary, ...known } = suggestionsForCheckIn;
      suggestionsForCheckIn = known;
    }
    turns = newTurns;
    modelMessages.push({ role: 'user', content: text }, { role: 'assistant', content: result.reply });
  }
  say(result.reply, 'carewell', result.related, Boolean(signals));
  send.disabled = false;
  finishCheckIn.hidden = !turns.length;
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
    repeatedFromLogId: data.has('repeatOccurrence') ? repeatedFromLogId : null,
  };
  if (!formData.care.trim()) {
    status.textContent = 'Add a short note about what happened before saving.';
    return;
  }
  const controls = [...logForm.elements, saveRecap, changeRecap];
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
  startCheckIn();
} catch {
  history.textContent = 'Care history is unavailable in this browser.';
} finally {
  send.disabled = false;
}

fetch('/api/conversation', { cache: 'no-store', signal: AbortSignal.timeout(3_000) })
  .then((response) => response.ok ? response.json() : null)
  .then((result) => {
    live = result?.enabled === true;
    if (live) mode.textContent = 'Live demo · Use fictional details. Your messages, optional profile and relevant log excerpts are sent to OpenAI.';
  })
  .catch(() => {});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
