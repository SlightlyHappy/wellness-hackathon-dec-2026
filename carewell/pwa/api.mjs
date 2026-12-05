const params = new URLSearchParams(location.search);
// On Vercel, /api/* is rewritten to the backend, so the browser only ever sees the Vercel origin.
// For a local static server, pass ?api=http://127.0.0.1:3100.
const base = (params.get('api') || window.CAREWELL_API_BASE || '').replace(/\/$/, '');
const tokenKey = 'carewell.token';
const userKey = 'carewell.user';
const personaKey = 'carewell.persona';
let token = read(tokenKey);
let userId = read(userKey);

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* storage unavailable; session stays in memory */
  }
}

export function serverUrl() {
  return base;
}

export function hasSession() {
  return Boolean(token);
}

export function currentUserId() {
  return userId;
}

export function signOut() {
  token = null;
  userId = null;
  write(tokenKey, null);
  write(userKey, null);
}

export function usePersona(id) {
  write(personaKey, id);
}

function defaultPersona() {
  return read(personaKey) || 'carer-1';
}

export async function start(persona = 'carer-1') {
  signOut();
  return connect(persona);
}

async function request(path, options = {}, authenticated = true) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  if (authenticated && token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers,
    signal: options.signal || AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`http_${response.status}`);
  return response.json();
}

async function authed(path, options) {
  try {
    return await request(path, options);
  } catch (error) {
    if (error.message !== 'http_401') throw error;
    token = null;
    userId = null;
    write(tokenKey, null);
    write(userKey, null);
    await connect();
    return request(path, options);
  }
}

export async function connect(persona = defaultPersona()) {
  if (token) return { token, userId };
  const session = await request('/api/session', {
    method: 'POST',
    body: JSON.stringify({ persona }),
  }, false);
  token = session.token;
  userId = session.userId;
  write(tokenKey, token);
  write(userKey, userId);
  return session;
}

export async function me() {
  await connect();
  return authed('/api/me');
}

export async function biometrics() {
  await connect();
  return authed('/api/biometrics');
}

export async function connectProvider(providerId) {
  await connect();
  return authed(`/api/connect/${encodeURIComponent(providerId)}`, {
    method: 'POST',
    body: JSON.stringify({ mode: 'mock' }),
  });
}

export async function providers() {
  await connect();
  return authed('/api/providers');
}

export async function saveCareLog(log) {
  await connect();
  return authed('/api/care-logs', {
    method: 'POST',
    body: JSON.stringify({
      id: log.id,
      care: log.care,
      context: log.context,
      occurredOn: log.occurredOn,
      capturedOn: log.capturedOn,
      savedAt: log.savedAt,
      factors: log.factors,
      safetyFlags: log.safetyFlags,
      tier: log.tier,
    }),
  });
}

export async function careLogs() {
  await connect();
  return authed('/api/care-logs');
}

export async function deleteCareLog(id) {
  await connect();
  return authed(`/api/care-logs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
