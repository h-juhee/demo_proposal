import { loadProposalHistory, saveProposalHistoryEntry, PROPOSAL_HISTORY_KEY } from './proposalHistory.js';

const STORE = 'history';
export const HISTORY_SAVE_WARNING = 'HTML 다운로드를 요청했지만 작성 기록을 보관하지 못했습니다. 브라우저의 저장 공간과 설정을 확인해 주세요.';

const memoryStorage = (entries) => {
  let value = JSON.stringify(entries);
  return { getItem: () => value, setItem: (_key, next) => { value = next; } };
};

const localStorageForHistory = () => globalThis.localStorage;
const hasIndexedDB = () => Boolean(globalThis.indexedDB);

// Read and update within one transaction so simultaneous tabs cannot overwrite
// each other's newly saved records. Existing localStorage records are migrated
// on the first successful write; they are kept intact as a backup.
const transact = (update) => new Promise((resolve, reject) => {
  let blocked = false;
  const request = globalThis.indexedDB.open('portfolio-history', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  request.onerror = () => reject(request.error);
  request.onblocked = () => {
    blocked = true;
    reject(new Error('HISTORY_STORAGE_BLOCKED'));
  };
  request.onsuccess = () => {
    const db = request.result;
    if (blocked) { db.close(); return; }
    db.onversionchange = () => db.close();
    const transaction = db.transaction(STORE, update ? 'readwrite' : 'readonly');
    const store = transaction.objectStore(STORE);
    const read = store.get('entries');
    let entries;
    let callbackError;
    read.onsuccess = () => {
      try {
        entries = read.result;
        if (!Array.isArray(entries)) entries = loadProposalHistory(localStorageForHistory());
        if (update) {
          entries = update(entries);
          store.put(entries, 'entries');
        }
      } catch (error) {
        callbackError = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => { db.close(); resolve(entries); };
    transaction.onabort = () => { db.close(); reject(callbackError || transaction.error); };
    transaction.onerror = () => {};
  };
});

export const loadStoredProposalHistory = async () => {
  try {
    return loadProposalHistory(memoryStorage(await transact()));
  } catch (error) {
    if (hasIndexedDB()) throw error;
    // localStorage access itself may be disabled by browser policy.
    return loadProposalHistory(localStorageForHistory());
  }
};

export const saveStoredProposalHistory = async (session) => {
  const update = (entries) => saveProposalHistoryEntry(session, memoryStorage(entries));
  try {
    await transact(update);
    return { saved: true, warning: '' };
  } catch {
    // Do not split records between stores after a database failure: the next
    // successful read would hide a fallback-only save.
    if (hasIndexedDB()) return { saved: false, warning: HISTORY_SAVE_WARNING };
    try {
      const storage = localStorageForHistory();
      const entries = update(loadProposalHistory(storage));
      // Use a direct write so quota/security errors reach this handler.
      storage.setItem(PROPOSAL_HISTORY_KEY, JSON.stringify(entries));
      return { saved: true, warning: '' };
    } catch {
      return { saved: false, warning: HISTORY_SAVE_WARNING };
    }
  }
};

export const removeStoredProposalHistory = async (id) => {
  try {
    return await transact((entries) => entries.filter((entry) => entry.id !== id));
  } catch (error) {
    if (hasIndexedDB()) throw error;
    const storage = localStorageForHistory();
    const entries = loadProposalHistory(storage).filter((entry) => entry.id !== id);
    storage.setItem(PROPOSAL_HISTORY_KEY, JSON.stringify(entries));
    return entries;
  }
};
