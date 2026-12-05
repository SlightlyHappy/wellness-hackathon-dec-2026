import * as api from './api.mjs';
import { advance, confirmsRepeat, createLog, greeting, relevantLogs } from './conversation.mjs';
import { extractSignals, inferDate, mergeSignals } from './extract.mjs';
import { demoDiary } from './demo-seed.mjs';
import { useStore, deleteLog, readLogs, saveLog } from './storage.mjs';
import { evaluateTier, factors, localDay, safetyFlags, weeklyFactors } from './tier.mjs';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const messages = $('#messages');
const conversation = $('#conversation');
const note = $('#note');
const draft = $('#draft');
const logForm = $('#log-form');
const logList = $('#logs');
const status = $('#status');
const send = conversation.querySelector('button[type="submit"]');
const finishCheckIn = $('#finish-check-in');
const recapActions = $('#recap-actions');
const saveRecap = $('#save-recap');
const changeRecap = $('#change-recap');
const repeatChoice = $('#repeat-link-choice');
const repeatCheckbox = logForm.elements.namedItem('repeatOccurrence');
const possibleSafetyConcern = $('#possible-safety-concern');
const safetyMessage = $('#safety-message');
const safetyReview = $('#safety-review');
const safetyReviewed = safetyReview.querySelector('input');
const suggestions = $('#signal-suggestions');
const mode = $('#conversation-mode');
const voiceSettings = $('#voice-settings');
const voiceChoice = $('#voice-choice');
const voiceBar = $('#voice-bar');
const voiceMic = $('#voice-mic');
const voiceMicLabel = $('#voice-mic-label');
const voiceState = $('#voice-state');
const voiceStop = $('#voice-stop');
const voiceRepliesBox = $('#voice-replies');
const handsFreeBox = $('#voice-hands-free');
const profileForm = $('#profile-form');
const serverStatus = $('#server-status');
const signals = $('#signals');
const signalList = $('#signal-list');
const signalSources = $('#signal-sources');
const signalBadge = $('#signal-badge');

const accountKey = 'carewell.account';
const consentKey = 'carewell.consent';
const demoKey = 'carewell.demo';
const profileStorageKey = 'carewell.carerProfile';

let savedLogs = [];
let turns = [];
let closeOffered = false;
let safetyFlagsThisCheckIn = new Set();
let maybeSafetyThisCheckIn = new Set();
let pendingComparison = null;
let repeatedFromLogId = null;
let modelMessages = [];
let suggestionsForCheckIn = null;
let live = false;
let account = readJson(accountKey);
let profile = { name: '', context: '' };
const savedProfile = readJson(profileStorageKey);
if (typeof savedProfile?.name === 'string') profile.name = savedProfile.name.slice(0, 60);
if (typeof savedProfile?.context === 'string') profile.context = savedProfile.context.slice(0, 400);
let biometrics = null;
let providers = [];
let installPrompt = null;
let toastTimer;
let voiceReady = false;
let voiceReplies = false;
let handsFree = false;
let recorder = null;
let recordStream = null;
let recordChunks = [];
let recording = false;
let silenceTimer = null;
let silenceContext = null;
let audioContext = null;
let voiceSource = null;

/* ---------- small helpers ---------- */

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

function writeJson(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch { /* storage unavailable */ }
}

function initial(name) {
  return (name || 'C').trim().charAt(0).toUpperCase() || 'C';
}

function firstName() {
  return account?.name?.trim().split(/\s+/)[0] || 'carer';
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 3200);
}

/* ---------- account ---------- */

// Deterministic, non-reversible-in-practice persona id for an email.
// shortcut: email hash, not a real identity system, swap for a magic link + server user table.
function personaFor(email) {
  let hash = 2166136261 >>> 0;
  const text = email.trim().toLowerCase();
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `u-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function renderGreeting() {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  $('#greeting').textContent = account ? `${part}, ${firstName()}` : part;
}

function updateAccountUi() {
  renderGreeting();
  const returning = $('#returning');
  returning.hidden = !account;
  if (account) $('#returning-name').textContent = firstName();
  const existing = $('#auth-existing');
  existing.hidden = !account;
  if (account) $('#auth-existing-name').textContent = firstName();
  $('#auth-choice').hidden = Boolean(account);
  $('#profile-initial').textContent = initial(account?.name);
  $('#profile-name').textContent = account?.name || 'Demo carer';
  $('#profile-email').textContent = account?.email || 'demo@carewell.local';
  $('#profile-mode').textContent = account ? 'Account' : 'Demo';
  $('#account-note').textContent = account
    ? 'Passwordless prototype account. Your records are tied to this browser and this email.'
    : 'This is a local demo account. It is not production authentication.';
}

function openAuth({ create = false } = {}) {
  const dialog = $('#auth');
  $('#auth-create').hidden = !create || Boolean(account);
  $('#auth-choice').hidden = Boolean(account) || create;
  $('#auth-show-create').setAttribute('aria-expanded', String(create && !account));
  if (!dialog.open) dialog.showModal();
  if (create) setTimeout(() => $('#auth-name').focus(), 40);
}

/* ---------- app lifecycle ---------- */

async function seedDemo(userId) {
  // Only the shared demo persona, only once per browser, only when the diary is empty.
  const key = `carewell.seeded.${userId}`;
  try {
    if (account || savedLogs.length || localStorage.getItem(key) || !localStorage.getItem(demoKey)) return;
    localStorage.setItem(key, '1');
  } catch { return; }
  const seeded = demoDiary();
  for (const log of seeded) await saveLog(log);
  savedLogs = await readLogs();
}
async function enterApp() {
  const userId = api.currentUserId() || account?.persona || 'carer-1';
  api.usePersona(userId);
  useStore(userId);
  try { localStorage.setItem('carewell.store', userId); } catch { /* ignore */ }
  $('#site').hidden = true;
  $('#app').hidden = false;
  document.body.classList.add('in-app');
  updateAccountUi();
  if (!turns.length) startCheckIn();
  $('#auth').close();
  renderHistoryPlaceholder();
  try {
    savedLogs = await readLogs();
    await seedDemo(userId);
    renderHistory();
    renderTier();
  } catch {
    logList.textContent = 'Care history is unavailable in this browser.';
  }
  navigate(location.hash.replace(/^#\/?/, '') || 'home');
  loadServer();
  renderDevices();
  loadConsent();
}

function showSite() {
  $('#app').hidden = true;
  $('#site').hidden = false;
  document.body.classList.remove('in-app');
  window.history.replaceState(null, '', location.pathname + location.search);
  updateAccountUi();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function startDemo() {
  let synced = true;
  try {
    await api.start('carer-1');
  } catch {
    synced = false;
  }
  account = null;
  writeJson(accountKey, null);
  try { localStorage.setItem(demoKey, '1'); } catch { /* ignore */ }
  await enterApp();
  toast(synced
    ? 'Demo account ready. Everything here is synthetic.'
    : 'Demo running locally. Device signals are unavailable; your notes still save here.');
}

async function startAccount(event) {
  event.preventDefault();
  const name = $('#auth-name').value.trim();
  const email = $('#auth-email').value.trim().toLowerCase();
  const consent = $('#auth-consent').checked;
  const statusNode = $('#auth-status');
  if (!name || !email) { statusNode.textContent = 'Add your name and email to continue.'; return; }
  if (!consent) { statusNode.textContent = 'Please confirm what Carewell is before continuing.'; return; }
  statusNode.textContent = 'Creating your space…';
  const persona = personaFor(email);
  let synced = true;
  try {
    await api.start(persona);
  } catch {
    synced = false;
  }
  account = { name, email, persona, createdAt: new Date().toISOString() };
  writeJson(accountKey, account);
  try { localStorage.removeItem(demoKey); } catch { /* ignore */ }
  statusNode.textContent = '';
  await enterApp();
  toast(synced
    ? `Welcome, ${name.split(/\s+/)[0]}. Your records stay on this device.`
    : 'Account created on this device. Device signals are unavailable right now.');
}

async function continueAccount() {
  try {
    await api.start(account.persona);
  } catch {
    // Local-first: the account and its logs live on this device, sync is optional.
  }
  await enterApp();
}

function signOut() {
  api.signOut();
  try {
    localStorage.removeItem(demoKey);
    localStorage.removeItem('carewell.store');
  } catch { /* ignore */ }
  turns = [];
  modelMessages = [];
  savedLogs = [];
  logList.replaceChildren();
  showSite();
  toast('Signed out. Your records stay on this device.');
}

/* ---------- router ---------- */

const screens = ['home', 'checkin', 'support', 'profile'];

function navigate(name) {
  const screen = screens.includes(name) ? name : 'home';
  window.history.replaceState(null, '', `#/${screen}`);
  $$('.screen').forEach((node) => { node.hidden = node.dataset.screen !== screen; });
  $$('[data-nav]').forEach((link) => {
    if (link.dataset.nav === screen) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (screen === 'checkin' && conversation.hidden && recapActions.hidden && draft.hidden) startCheckIn();
  if (screen === 'profile') renderDevices();
  if (screen === 'home') loadServer();
}

window.addEventListener('hashchange', () => {
  if ($('#app').hidden) return;
  if (location.hash.startsWith('#log-')) {
    const targetId = location.hash;
    navigate('home');
    document.querySelector(targetId)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  navigate(location.hash.replace(/^#\/?/, ''));
});

/* ---------- tiers and history ---------- */

const factorCopy = {
  sleep_disrupted: 'broken sleep',
  unplanned_work_impact: 'care interrupting work',
  no_recent_break: 'no recent break',
  help_request: 'asking for help',
  isolation: 'feeling isolated',
  financial_pressure: 'money pressure',
  recipient_incident: 'an incident for the person you care for',
};

const flagCopy = {
  carer_crisis: 'you said you may not be able to go on',
  recipient_at_risk: 'the person you care for may be at risk',
  safeguarding: 'a safeguarding concern',
};

function weekStart(day) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

function weeklyView() {
  const today = localDay();
  const monday = weekStart(today);
  const logs = savedLogs.filter((log) => {
    const day = log.occurredOn ?? log.capturedOn ?? localDay(new Date(log.savedAt));
    return day >= monday && day <= today;
  });
  const { current, previous } = weeklyFactors(savedLogs, today);
  const flags = Array.from(new Set(logs.flatMap((log) => log.safetyFlags ?? [])));
  return { today, logs, current, previous, flags, tier: evaluateTier(current, previous, flags) };
}

function renderTier() {
  const card = $('#tier-card');
  const badge = $('#tier-badge');
  const label = $('#tier-label');
  const copy = $('#tier-reasons');
  const view = weeklyView();
  if (!savedLogs.length) {
    card.dataset.tier = 'none';
    badge.dataset.tier = 'none';
    label.textContent = 'No check-in yet';
    copy.textContent = 'Save a check-in to see how your week is going.';
    return;
  }
  card.dataset.tier = view.tier.code;
  badge.dataset.tier = view.tier.code;
  label.textContent = view.tier.label;
  if (!view.logs.length) {
    copy.textContent = 'No check-ins this week yet. A short one keeps the picture honest.';
    return;
  }
  if (view.tier.code === 'red') {
    const reason = view.flags.map((flag) => flagCopy[flag]).filter(Boolean)[0];
    copy.textContent = `You flagged a safety concern${reason ? ` — ${reason}` : ''}. If anyone is in immediate danger, call 999. Carers UK can talk it through with you.`;
    return;
  }
  const reasons = view.current.map((factor) => factorCopy[factor]).filter(Boolean);
  if (view.tier.code === 'green' || !reasons.length) {
    copy.textContent = 'Nothing in this week reads as strain. Keep noting the ordinary days — they make the pattern visible.';
    return;
  }
  const list = reasons.slice(0, 3);
  const text = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
  copy.textContent = `This week: ${text}. ${view.tier.code === 'yellow2' ? 'Two or more signals are stacking up — worth a conversation, not a crisis.' : 'One signal so far. Worth watching rather than worrying.'}`;
}

function renderHistoryPlaceholder() {
  if (savedLogs.length) return;
  logList.textContent = 'Your saved care logs will appear here.';
}

function renderHistory() {
  logList.replaceChildren();
  if (!savedLogs.length) {
    renderHistoryPlaceholder();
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
        renderTier();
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
      repeat.className = 'repeat-note';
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
    logList.append(entry);
  }
}

function renderSignals(data) {
  const features = data?.features;
  biometrics = data;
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
  signalSources.textContent = `Source: ${data.sources?.join(', ') || 'demo'} · 28 days of synthetic data`;
  const source = data.sources?.[0];
  signalBadge.textContent = source === 'oura' ? 'Oura demo' : 'Demo device';
  signals.hidden = rows.length === 0;
}

async function loadServer() {
  try {
    // Only synthetic device signals and the provider catalog come from the API.
    // Care logs never leave this browser.
    const [bio, catalogue] = await Promise.all([
      api.biometrics(),
      api.providers(),
    ]);
    renderSignals(bio);
    providers = catalogue.providers ?? [];
    const total = providers.length;
    const liveCount = providers.filter((provider) => provider.mode === 'live').length;
    serverStatus.textContent = 'Signals ready';
    serverStatus.title = `${total} device types${liveCount ? `, ${liveCount} live` : ', demo data'}. Synthetic device data only; your care logs stay on this device.`;
    serverStatus.dataset.state = 'online';
    renderDevices();
  } catch {
    serverStatus.textContent = 'Local only';
    serverStatus.title = 'Device signals are unavailable. Your care logs still save on this device.';
    serverStatus.dataset.state = 'offline';
  }
}

/* ---------- devices ---------- */

const deviceInitials = {
  mock: 'D', oura: 'O', withings: 'W', whoop: 'W', 'google-health': 'G',
  garmin: 'G', dexcom: 'D', 'apple-health': 'A', 'health-connect': 'H',
  'samsung-health': 'S', 'fitbit-legacy': 'F',
};

const deviceBlurb = {
  mock: 'A deterministic demo device. Good for a tour.',
  oura: 'Sleep, readiness and heart rate.',
  withings: 'Sleep and body metrics.',
  whoop: 'Strain, recovery and sleep.',
  'google-health': 'Fitbit and Pixel data.',
  garmin: 'Activity and sleep.',
  dexcom: 'Glucose (not ingested yet).',
  'apple-health': 'On-device only — needs the export.',
  'health-connect': 'On-device only — needs a companion app.',
  'samsung-health': 'On-device only — reaches Health Connect.',
  'fitbit-legacy': 'Retired API. Use Google Health.',
};

function renderDevices() {
  const node = $('#devices');
  if (!node) return;
  if (!providers.length) {
    node.textContent = 'Connect to the demo server to see device options.';
    return;
  }
  const connected = new Set(biometrics?.sources ?? []);
  const order = ['mock', 'oura', 'withings', 'whoop', 'google-health', 'garmin', 'apple-health', 'health-connect'];
  const list = [...providers].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const shown = list.filter((provider) => order.includes(provider.id));
  const readyCount = providers.filter((provider) => provider.mode !== 'none').length;
  $('#devices-count').textContent = connected.size ? `${connected.size} connected · ${readyCount} ready` : `${readyCount} ready`;
  node.replaceChildren();
  for (const provider of shown) {
    const isConnected = connected.has(provider.id);
    const row = document.createElement('div');
    row.className = 'device';
    row.dataset.provider = provider.id;
    const icon = document.createElement('span');
    icon.className = 'device-icon';
    icon.textContent = deviceInitials[provider.id] ?? provider.name.charAt(0);
    const text = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = provider.name;
    const blurb = document.createElement('small');
    blurb.textContent = isConnected
      ? '28 days of synthetic demo data active.'
      : (provider.note || deviceBlurb[provider.id] || '');
    text.append(name, blurb);
    const badge = document.createElement('span');
    badge.className = isConnected ? 'pill' : 'pill pill-soft';
    badge.textContent = isConnected ? 'Connected' : provider.mode === 'live' ? 'Needs keys' : provider.mode === 'mock' ? 'Demo' : 'Unavailable';
    row.append(icon, text, badge);
    if (provider.mode === 'mock' && !isConnected) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-secondary';
      button.textContent = 'Connect';
      button.addEventListener('click', async () => {
        button.disabled = true;
        $('#devices-status').textContent = `Importing 28 days of synthetic ${provider.name} data…`;
        try {
          await api.connectProvider(provider.id);
          await loadServer();
          $('#devices-status').textContent = `${provider.name} demo connected. The weekly picture is updated.`;
          toast(`${provider.name} demo data connected.`);
        } catch {
          $('#devices-status').textContent = 'That connection is unavailable right now.';
        } finally {
          button.disabled = false;
        }
      });
      row.append(button);
    }
    node.append(row);
  }
}

/* ---------- conversation ---------- */

function activeProfile() {
  return { name: profile.name || (account ? firstName() : ''), context: profile.context };
}

profileForm.elements.namedItem('name').value = profile.name;
profileForm.elements.namedItem('context').value = profile.context;

async function modelSignals(message, relatedLogs) {
  const chat = [...modelMessages, { role: 'user', content: message }];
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
      messages: chat,
      history,
      profile: activeProfile(),
      today: localDay(),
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

/* ---------- voice (ElevenLabs via /api/voice) ---------- */

function setVoiceState(state, message = '') {
  if (!voiceState) return;
  const labels = {
    idle: '',
    listening: 'Listening… tap Talk to stop.',
    transcribing: 'Hearing that…',
    thinking: 'Thinking…',
    speaking: 'Speaking… tap Stop voice to interrupt.',
  };
  voiceState.textContent = message || labels[state] || '';
  voiceMic?.setAttribute('aria-pressed', String(state === 'listening'));
  if (voiceMicLabel) voiceMicLabel.textContent = state === 'listening' ? 'Stop' : 'Talk';
  if (voiceMic) voiceMic.disabled = state === 'thinking' || state === 'transcribing';
  if (voiceStop) voiceStop.hidden = !['listening', 'speaking'].includes(state);
  if (voiceBar) voiceBar.dataset.state = state;
}

async function initVoice() {
  if (!voiceBar || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return;
  try {
    const response = await fetch('/api/voice', { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    const data = await response.json();
    if (!data?.enabled) return;
    voiceReady = true;
    voiceReplies = voiceRepliesBox?.checked !== false;
    voiceBar.hidden = false;
  } catch {
    // Voice is optional; typing always works.
  }
}

function unlockVoiceAudio() {
  if (!audioContext) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audioContext = new Audio();
  }
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
}

function stopSpeaking() {
  if (voiceSource) {
    try {
      voiceSource.onended = null;
      voiceSource.stop();
    } catch { /* already stopped */ }
    voiceSource = null;
  }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (voiceState) setVoiceState(recording ? 'listening' : 'idle');
}

function speakLocal(text) {
  if (!('speechSynthesis' in window)) { setVoiceState('idle'); return; }
  const voices = localVoices();
  const voice = voices.find((entry) => entry.voiceURI === voiceChoice?.value) ?? preferredVoice(voices);
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-GB';
  }
  utterance.onend = onSpeechEnd;
  utterance.onerror = onSpeechEnd;
  setVoiceState('speaking');
  speechSynthesis.speak(utterance);
}

async function speakText(text) {
  if (!text || document.hidden) return;
  stopSpeaking();
  unlockVoiceAudio();
  setVoiceState('speaking');
  try {
    const response = await fetch('/api/voice?kind=tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error('tts');
    const data = await response.arrayBuffer();
    if (audioContext.state !== 'running') await audioContext.resume().catch(() => {});
    const buffer = await audioContext.decodeAudioData(data);
    voiceSource = audioContext.createBufferSource();
    voiceSource.buffer = buffer;
    voiceSource.connect(audioContext.destination);
    voiceSource.onended = () => { voiceSource = null; onSpeechEnd(); };
    voiceSource.start();
  } catch {
    speakLocal(text);
  }
}

function onSpeechEnd() {
  voiceSource = null;
  setVoiceState(recording ? 'listening' : 'idle');
  if (handsFree && voiceReplies && !recording && !conversation.hidden && draft.hidden && recapActions.hidden) {
    setTimeout(() => {
      if (!recording && draft.hidden && recapActions.hidden && !document.hidden) startListening();
    }, 500);
  }
}

function watchSilence(stream) {
  silenceContext?.close().catch(() => {});
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  silenceContext = new Audio();
  const source = silenceContext.createMediaStreamSource(stream);
  const analyser = silenceContext.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let heard = false;
  let quietSince = 0;
  const started = performance.now();
  clearInterval(silenceTimer);
  silenceTimer = setInterval(() => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const sample of data) {
      const value = (sample - 128) / 128;
      sum += value * value;
    }
    const rms = Math.sqrt(sum / data.length);
    if (rms > 0.025) {
      heard = true;
      quietSince = 0;
    } else if (heard) {
      quietSince ||= performance.now();
      if (performance.now() - quietSince > 1400) stopListening();
    }
    if (performance.now() - started > 30_000) stopListening();
  }, 100);
}

async function startListening() {
  if (recording) { stopListening(); return; }
  if (!voiceReady || send.disabled) return;
  stopSpeaking();
  unlockVoiceAudio();
  try {
    recordStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']
      .find((type) => MediaRecorder.isTypeSupported(type)) || '';
    recorder = mime ? new MediaRecorder(recordStream, { mimeType: mime }) : new MediaRecorder(recordStream);
    recordChunks = [];
    recorder.ondataavailable = (event) => { if (event.data.size) recordChunks.push(event.data); };
    recorder.onstop = handleRecording;
    recorder.start();
    recording = true;
    voiceReplies = true;
    setVoiceState('listening');
    watchSilence(recordStream);
  } catch {
    setVoiceState('idle', 'Microphone unavailable. You can type instead.');
  }
}

function stopListening() {
  if (!recording) return;
  recording = false;
  clearInterval(silenceTimer);
  silenceTimer = null;
  silenceContext?.close().catch(() => {});
  silenceContext = null;
  recordStream?.getTracks().forEach((track) => track.stop());
  recordStream = null;
  setVoiceState('transcribing');
  try { recorder.stop(); } catch { handleRecording(); }
}

async function handleRecording() {
  const type = recorder?.mimeType || 'audio/webm';
  const blob = new Blob(recordChunks, { type });
  recordChunks = [];
  recorder = null;
  if (blob.size < 700) {
    setVoiceState('idle', 'That was too short. Tap Talk and try again.');
    return;
  }
  const form = new FormData();
  form.append('file', blob, 'note.webm');
  setVoiceState('transcribing');
  try {
    const response = await fetch('/api/voice?kind=stt', { method: 'POST', body: form });
    if (!response.ok) throw new Error('stt');
    const { text } = await response.json();
    if (!text) {
      setVoiceState('idle', 'I did not catch that. Tap Talk and try again.');
      return;
    }
    note.value = text;
    setVoiceState('thinking');
    conversation.requestSubmit();
  } catch {
    setVoiceState('idle', 'Could not transcribe that. Type instead.');
  }
}

function stopVoice() {
  stopListening();
  stopSpeaking();
  setVoiceState('idle');
}

voiceMic?.addEventListener('click', () => {
  if (voiceRepliesBox && !voiceRepliesBox.checked) {
    voiceRepliesBox.checked = true;
    voiceReplies = true;
  }
  startListening();
});
voiceStop?.addEventListener('click', () => {
  stopVoice();
});
voiceRepliesBox?.addEventListener('change', () => {
  voiceReplies = voiceRepliesBox.checked;
  if (!voiceReplies) stopSpeaking();
});
handsFreeBox?.addEventListener('change', () => {
  handsFree = handsFreeBox.checked;
});

// Browsers only allow audio after a gesture. Prime both engines on the first one.
let speechPrimed = false;
function primeSpeech() {
  if (speechPrimed || !('speechSynthesis' in window)) return;
  speechPrimed = true;
  const utterance = new SpeechSynthesisUtterance(' ');
  utterance.volume = 0;
  speechSynthesis.speak(utterance);
}
document.addEventListener('pointerdown', () => {
  unlockVoiceAudio();
  primeSpeech();
}, { once: true, capture: true });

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

const safetyGroup = $('#safety-flags');
addChoices($('#factors'), 'factors', factors);
addChoices(safetyGroup, 'safetyFlags', safetyFlags);

function updateSafetyReview() {
  const hasConfirmedFlag = Boolean(safetyGroup.querySelector('input[name="safetyFlags"]:checked'));
  const suggestedFlagCount = suggestionsForCheckIn?.safetyFlags?.length ?? 0;
  safetyMessage.hidden = !hasConfirmedFlag;
  possibleSafetyConcern.hidden = hasConfirmedFlag || !suggestedFlagCount;
  safetyReview.hidden = hasConfirmedFlag || !suggestedFlagCount;
  safetyReviewed.required = !safetyReview.hidden;
  if (safetyReview.hidden) safetyReviewed.checked = false;
}
safetyGroup.addEventListener('change', updateSafetyReview);

function say(text, role, related, usedModel = false, { speak = true } = {}) {
  const item = document.createElement('li');
  item.className = role;
  const label = document.createElement('strong');
  label.textContent = role === 'carer' ? 'You' : 'Carewell';
  const body = document.createElement('p');
  body.textContent = text;
  item.append(label, body);

  if (role === 'carewell' && usedModel) {
    const badge = document.createElement('small');
    badge.className = 'response-source';
    badge.textContent = 'Smart reading used';
    item.append(badge);
  }

  if (related) {
    const link = document.createElement('a');
    link.href = `#log-${related.id}`;
    link.textContent = 'View related care log';
    item.append(link);
  }

  if (role === 'carewell' && ('speechSynthesis' in window || voiceReady)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Read aloud';
    button.addEventListener('click', () => {
      status.textContent = '';
      unlockVoiceAudio();
      speakText(text);
    });
    item.append(button);
  }
  messages.append(item);
  item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (role === 'carewell' && speak && voiceReplies) speakText(text);
}

function startCheckIn(focus = false) {
  turns = [];
  closeOffered = false;
  safetyFlagsThisCheckIn = new Set();
  maybeSafetyThisCheckIn = new Set();
  pendingComparison = null;
  repeatedFromLogId = null;
  modelMessages = [];
  suggestionsForCheckIn = null;
  draft.hidden = true;
  logForm.reset();
  possibleSafetyConcern.textContent = '';
  updateSafetyReview();
  suggestions.hidden = true;
  recapActions.hidden = true;
  finishCheckIn.hidden = true;
  conversation.hidden = false;
  messages.replaceChildren();
  stopVoice();
  say(greeting(activeProfile()), 'carewell', null, false, { speak: false });
  if (focus) note.focus();
}

function recapText(logDraft, currentSignals) {
  const excerpt = (value) => value.length > 220 ? `${value.slice(0, 219).trimEnd()}…` : value;
  const date = logDraft.occurredOn
    ? `\n\nWhen: ${new Date(`${logDraft.occurredOn}T00:00:00`).toLocaleDateString('en-GB', { dateStyle: 'long' })}`
    : '';
  const impact = logDraft.context ? `\n\nHow it affected you: “${excerpt(logDraft.context)}”` : '';
  const categories = Object.entries(factors)
    .filter(([code]) => currentSignals?.factors?.includes(code))
    .map(([, label]) => label);
  const tagged = categories.length ? `\n\nI’ve tagged this with: ${categories.join(' · ')}.` : '';
  const wondered = (currentSignals?.maybeFactors ?? []).map((code) => factorCopy[code]).filter(Boolean);
  const wonderedLine = wondered.length ? `\n\nPossible tags to check if you edit: ${wondered.join(' · ')}.` : '';
  const repeat = repeatedFromLogId ? '\n\nI’ll link this as a repeat of the earlier care log.' : '';
  return `Here’s what I heard.\n\nWhat happened: “${excerpt(logDraft.care)}”${date}${impact}${tagged}${wonderedLine}${repeat}\n\nDoes that sound right, or would you like to change anything?`;
}

function loadRecap(logDraft, currentSignals) {
  const dated = logDraft.occurredOn || inferDate(turns.join('\n'), localDay());
  const draftWithDate = { ...logDraft, occurredOn: dated };
  repeatChoice.hidden = !repeatedFromLogId;
  repeatCheckbox.checked = Boolean(repeatedFromLogId);
  for (const [name, value] of Object.entries(draftWithDate)) {
    logForm.elements.namedItem(name).value = value;
  }
  for (const input of $$('#factors input[name="factors"]')) {
    input.checked = (currentSignals?.factors ?? []).includes(input.value);
  }
  const allSafetyFlags = [...new Set([
    ...(currentSignals?.safetyFlags ?? []),
    ...safetyFlagsThisCheckIn,
    ...maybeSafetyThisCheckIn,
  ])];
  suggestionsForCheckIn = { ...(currentSignals ?? {}), safetyFlags: allSafetyFlags };

  const suggestedChoices = [
    ...(currentSignals?.factors ?? []).map((value) => Object.hasOwn(factors, value) ? factors[value] : null),
    ...allSafetyFlags.map((value) => Object.hasOwn(safetyFlags, value) ? safetyFlags[value] : null),
  ].filter(Boolean);
  const maybe = (currentSignals?.maybeFactors ?? []).map((value) => factorCopy[value]).filter(Boolean);
  if (suggestedChoices.length) {
    suggestions.textContent = `Carewell pre-selected what it heard in your note: ${suggestedChoices.join(' · ')}. Check each one and change anything that is not right.${maybe.length ? ` Carewell also wondered about: ${maybe.join(' · ')}. Tick them only if they apply.` : ''}`;
    suggestions.hidden = false;
  } else if (maybe.length) {
    suggestions.textContent = `Carewell wondered about: ${maybe.join(' · ')}. Tick them only if they apply.`;
    suggestions.hidden = false;
  } else {
    suggestions.hidden = true;
  }

  const safetyConcern = allSafetyFlags.length > 0;
  if (safetyConcern) {
    const names = allSafetyFlags.map((flag) => safetyFlags[flag]).filter(Boolean);
    possibleSafetyConcern.textContent = `Possible concern noted: ${names.join(' · ')}. Confirm what applies, or tick below if none applies.`;
  }
  saveRecap.hidden = safetyConcern;
  changeRecap.textContent = safetyConcern ? 'Review safety concern' : 'Change something';
  recapActions.hidden = false;
  finishCheckIn.hidden = true;
  conversation.hidden = true;
  updateSafetyReview();
  logForm.elements.namedItem('occurredOn').max = localDay();
  recapActions.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  (safetyConcern ? changeRecap : saveRecap).focus();
  return draftWithDate;
}

function finishConversation() {
  if (!turns.length || send.disabled) return;
  const local = extractSignals(turns.join('\n'));
  const currentSignals = mergeSignals(local, suggestionsForCheckIn?.rawModel ?? null);
  const result = advance(turns, savedLogs, currentSignals, { finish: true });
  if (!result.draft) return;
  const dated = result.draft.occurredOn || inferDate(turns.join('\n'), localDay());
  const draftWithDate = { ...result.draft, occurredOn: dated };
  stopVoice();
  say(recapText(draftWithDate, currentSignals), 'carewell', null, false, { speak: false });
  loadRecap(draftWithDate, currentSignals);
}

changeRecap.addEventListener('click', () => {
  recapActions.hidden = true;
  draft.hidden = false;
  const firstSafetyChoice = safetyGroup.querySelector('input[name="safetyFlags"]');
  (suggestionsForCheckIn?.safetyFlags?.length ? firstSafetyChoice : logForm.elements.namedItem('care')).focus();
});

saveRecap.addEventListener('click', () => logForm.requestSubmit());
finishCheckIn.addEventListener('click', finishConversation);

profileForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(profileForm);
  profile = {
    name: String(data.get('name') ?? '').trim().slice(0, 60),
    context: String(data.get('context') ?? '').trim().slice(0, 400),
  };
  writeJson(profileStorageKey, profile);
  status.textContent = 'Profile saved on this device.';
  if (!turns.length && !send.disabled) startCheckIn();
  $('#profile-settings').open = false;
});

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

  // The on-device reader always runs; the optional model adds natural follow-ups, summaries and hints.
  const local = { ...extractSignals(newTurns.join('\n')), medicalRequest: extractSignals(text).medicalRequest };
  let modelResult = null;
  if (live && newTurns.length <= 4) {
    status.textContent = 'Carewell is reading your note…';
    try {
      modelResult = await modelSignals(text, relatedLogs);
      status.textContent = '';
    } catch {
      status.textContent = 'Live replies are unavailable. Using the built-in check-in for this turn.';
    }
  }
  const incoming = mergeSignals(local, modelResult);
  const previousQuestions = modelMessages.filter(({ role }) => role === 'assistant').map(({ content }) => content);
  const result = advance(newTurns, savedLogs, incoming, {
    relatedLogs,
    answeredComparison: Boolean(comparison),
    closeOffered,
    previousQuestions,
  });
  if (result.recordTurn !== false) {
    if (comparison && confirmsRepeat(text)) repeatedFromLogId = comparison.id;
    pendingComparison = result.compareWith ?? null;
    closeOffered ||= Boolean(result.offerClose);
    incoming.safetyFlags.forEach((flag) => safetyFlagsThisCheckIn.add(flag));
    incoming.maybeSafetyFlags.forEach((flag) => maybeSafetyThisCheckIn.add(flag));
    const rawModel = modelResult
      ?? (suggestionsForCheckIn?.rawModel
        ? { ...suggestionsForCheckIn.rawModel, careSummary: undefined, impactSummary: undefined }
        : null);
    suggestionsForCheckIn = {
      ...incoming,
      rawModel,
      safetyFlags: [...new Set([...safetyFlagsThisCheckIn, ...maybeSafetyThisCheckIn])],
    };
    turns = newTurns;
    modelMessages.push({ role: 'user', content: text }, { role: 'assistant', content: result.reply });
  }
  say(result.reply, 'carewell', result.related, Boolean(modelResult));
  send.disabled = false;
  finishCheckIn.hidden = !turns.length;
  send.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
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
    renderTier();
    startCheckIn(true);
    status.textContent = 'Care log saved on this device. Care logs are never uploaded.';
  } catch {
    status.textContent = 'This browser could not save the log. Your draft is still here.';
  } finally {
    controls.forEach((control) => { control.disabled = false; });
  }
});

$('#discard').addEventListener('click', () => {
  startCheckIn(true);
  status.textContent = 'Draft discarded.';
});

/* ---------- profile ---------- */

function loadConsent() {
  const saved = readJson(consentKey) ?? {};
  $$('[data-consent]').forEach((input) => {
    input.checked = Boolean(saved[input.dataset.consent]);
    input.onchange = () => {
      const next = { ...(readJson(consentKey) ?? {}) };
      next[input.dataset.consent] = input.checked;
      writeJson(consentKey, next);
      if (input.dataset.consent === 'area' && input.checked) {
        toast('Area statistics use aggregates of ten or more people.');
      }
    };
  });
}

$('#sign-out').addEventListener('click', signOut);

$('#clear-data').addEventListener('click', async () => {
  if (!window.confirm('Delete every care log in this browser? This cannot be undone.')) return;
  const ids = savedLogs.map((log) => log.id);
  savedLogs = [];
  await Promise.all(ids.map((id) => deleteLog(id).catch(() => {})));
  renderHistory();
  renderTier();
  toast('All care logs deleted from this browser.');
});

/* ---------- install ---------- */

function refreshInstall() {
  $$('.install-button').forEach((button) => { button.hidden = false; });
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  refreshInstall();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  toast('Carewell installed. Open it from your home screen.');
});
$$('.install-button').forEach((button) => {
  button.addEventListener('click', async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => {});
      installPrompt = null;
      return;
    }
    $('#install-hint').hidden = false;
    toast('On iPhone use Share → Add to Home Screen. On Android use the browser menu.');
  });
});

/* ---------- wiring ---------- */

$('#site-demo').addEventListener('click', startDemo);
$('#hero-demo').addEventListener('click', startDemo);
$('#site-account').addEventListener('click', () => openAuth());
$('#foot-signin').addEventListener('click', () => openAuth());
$('#hero-create').addEventListener('click', () => openAuth({ create: true }));
$('#returning-continue').addEventListener('click', continueAccount);
$('#auth-demo').addEventListener('click', startDemo);
$('#auth-show-create').addEventListener('click', () => openAuth({ create: true }));
$('#auth-cancel-create').addEventListener('click', () => {
  $('#auth-create').hidden = true;
  $('#auth-choice').hidden = false;
  $('#auth-show-create').setAttribute('aria-expanded', 'false');
});
$('#auth-create').addEventListener('submit', startAccount);
$('#auth-continue').addEventListener('click', continueAccount);
$('#auth-switch').addEventListener('click', () => {
  $('#auth-existing').hidden = true;
  $('#auth-choice').hidden = false;
  $('#auth-show-create').click();
});
$('#auth-close').addEventListener('click', () => $('#auth').close());
$('#auth').addEventListener('click', (event) => {
  if (event.target === $('#auth')) $('#auth').close();
});
$('#profile-top').addEventListener('click', () => navigate('profile'));
$('#start-checkin').addEventListener('click', () => {
  navigate('checkin');
  startCheckIn(true);
});

startCheckIn();
renderDevices();
refreshInstall();
updateAccountUi();
initVoice();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// The model is optional. When the server has one configured the note is also sent for classification;
// otherwise everything is read on this device. ?local=1 forces on-device only.
if (!new URLSearchParams(location.search).has('local')) {
  fetch('/api/conversation', { cache: 'no-store', signal: AbortSignal.timeout(3_000) })
    .then((response) => response.ok ? response.json() : null)
    .then((result) => {
      live = result?.enabled === true;
      if (live) mode.textContent = 'Smart reading on · Use fictional care notes. Your note is sent to an AI model to pick out what it describes, and is not stored.';
    })
    .catch(() => {});
}

for (const chip of $$('[data-sample]')) {
  chip.addEventListener('click', () => {
    note.value = chip.dataset.sample;
    note.focus();
  });
}

// Restore an existing session or account, otherwise show the marketing site.
let demoOnDevice = false;
try { demoOnDevice = localStorage.getItem(demoKey) === '1'; } catch { /* ignore */ }
if (api.hasSession() || demoOnDevice) {
  enterApp();
} else {
  showSite();
}
