let openDatabase;

function database() {
  openDatabase ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('carewell', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('logs', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    openDatabase = undefined;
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
  return run('readwrite', (store) => store.add(log));
}

export function deleteLog(id) {
  return run('readwrite', (store) => store.delete(id));
}
