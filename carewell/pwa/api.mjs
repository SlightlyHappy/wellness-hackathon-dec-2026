const params = new URLSearchParams(location.search);
// On Vercel, /api/* is rewritten to the backend, so the browser only ever sees the Vercel origin.
// For a local static server, pass ?api=http://127.0.0.1:3100.
const base = (params.get('api') || window.CAREWELL_API_BASE || '').replace(/\/$/, '');
const tokenKey = 'carewell.token';
const userKey = 'carewell.user';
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

export async function connect(persona = 'carer-1') {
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

export async function biometrics() {
  await connect();
  return authed('/api/biometrics');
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
