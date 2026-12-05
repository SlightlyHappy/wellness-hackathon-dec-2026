let openDatabase;
let databaseName = 'carewell';
let openFor;

// shortcut: one IndexedDB per account id, no migration from the single-user build.
// Upgrade if the prototype ever holds real records that must survive the migration.
export function useStore(userId) {
  const next = userId ? `carewell-${userId}` : 'carewell';
  if (next === databaseName) return;
  databaseName = next;
  openDatabase = undefined;
  openFor = undefined;
}

// Resolves the same store the app last used. Standalone pages (the report) call this.
export function useActiveStore() {
  const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  let account = null;
  try { account = JSON.parse(get('carewell.account') || 'null'); } catch { /* ignore */ }
  const id = get('carewell.store') || get('carewell.user') || account?.persona
    || (get('carewell.demo') === '1' ? 'carer-1' : null);
  useStore(id);
  return id;
}

function database() {
  if (openFor === databaseName) return openDatabase;
  openFor = databaseName;
  openDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('logs', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    openDatabase = undefined;
    openFor = undefined;
    throw error;
  });
  return openDatabase;
}

async function run(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('logs', mode);
    const request = operation(transaction.objectStore('logs'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? request.error);
  });
}

export async function readLogs() {
  const logs = await run('readonly', (store) => store.getAll());
  return logs.sort((first, second) => second.savedAt.localeCompare(first.savedAt));
}

export function saveLog(log) {
  return run('readwrite', (store) => store.put(log));
}

export function deleteLog(id) {
  return run('readwrite', (store) => store.delete(id));
}
