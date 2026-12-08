import { CasaState } from '../types';

const IDB_NAME = 'casa_os_local_db';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'primary_state';
let fileRevision: string | null = null;

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readFromIndexedDB(): Promise<CasaState | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as CasaState) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeToIndexedDB(state: CasaState): Promise<void> {
  const db = await openIDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readFromLocalFileDB(): Promise<{ exists: boolean; data: CasaState | null }> {
  try {
    const res = await fetch('/api/db', { cache: 'no-store' });
    if (!res.ok) return { exists: false, data: null };
    fileRevision = res.headers.get('ETag');
    const json = (await res.json()) as { exists?: boolean; data?: CasaState | null };
    return { exists: Boolean(json.exists), data: json.data ?? null };
  } catch {
    return { exists: false, data: null };
  }
}

export async function writeToLocalFileDB(state: CasaState): Promise<boolean> {
  try {
    if (!fileRevision) return false;
    const res = await fetch('/api/db', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': fileRevision },
      body: JSON.stringify(state),
    });
    if (res.ok) fileRevision = res.headers.get('ETag');
    return res.ok;
  } catch {
    return false;
  }
}
