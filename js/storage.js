/* ==========================================================================
   Offline Cache (IndexedDB) + Opt-in Offline Travel Pack + Instant Wipe
   ========================================================================== */

const DB_NAME = 'pawport-offline-v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_TRAVEL_PACK = 'travelPack';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_TRAVEL_PACK)) {
        db.createObjectStore(STORE_TRAVEL_PACK, { keyPath: 'docId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheSet(key, value) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function cacheGet(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

/**
 * Pin a binary scan (Blob) into the opt-in Offline Travel Pack.
 */
export async function pinTravelDocument(docMeta, blob) {
  const db = await openDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRAVEL_PACK, 'readwrite');
    tx.objectStore(STORE_TRAVEL_PACK).put({
      docId: docMeta.id,
      petId: docMeta.petId,
      name: docMeta.name,
      mimeType: docMeta.mimeType || blob.type || 'application/octet-stream',
      size: blob.size,
      pinnedAt: new Date().toISOString(),
      blob,
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function unpinTravelDocument(docId) {
  const db = await openDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRAVEL_PACK, 'readwrite');
    tx.objectStore(STORE_TRAVEL_PACK).delete(docId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPinnedTravelDocument(docId) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRAVEL_PACK, 'readonly');
      const req = tx.objectStore(STORE_TRAVEL_PACK).get(docId);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listPinnedTravelDocuments() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRAVEL_PACK, 'readonly');
      const req = tx.objectStore(STORE_TRAVEL_PACK).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/**
 * One-tap Sign Out & Wipe Local Cache:
 * Deletes IndexedDB database, localStorage, sessionStorage, and Service Worker caches.
 */
export async function wipeAllLocalData() {
  try {
    localStorage.clear();
  } catch {
    // ignore
  }
  try {
    sessionStorage.clear();
  } catch {
    // ignore
  }
  try {
    if (typeof indexedDB !== 'undefined') {
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    }
  } catch {
    // ignore
  }
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
}
