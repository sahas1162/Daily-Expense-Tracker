import { parseBackup } from './backup.js';

const FORMAT = 'personal-ledger-local-accounts';
const VERSION = 1;
const HANDLE_DB = 'personal-ledger-file-access';
const HANDLE_STORE = 'handles';
const HANDLE_KEY = 'account-file';
const CACHE_STORE = 'documents';
const CACHE_KEY = 'active-account-file';

let fileHandle = null;
let currentDocument = null;
let currentFileName = '';
let saveState = { status: 'saved', error: '' };
const saveListeners = new Set();
let writeTimer = null;
let writeQueue = Promise.resolve();
let writeWaiters = [];

const supportsDirectFiles = () => typeof window.showOpenFilePicker === 'function' && typeof window.showSaveFilePicker === 'function';

function openHandleDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(HANDLE_STORE)) request.result.createObjectStore(HANDLE_STORE);
      if (!request.result.objectStoreNames.contains(CACHE_STORE)) request.result.createObjectStore(CACHE_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open browser file permissions storage.'));
  });
}

async function storeHandle(handle) {
  const db = await openHandleDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(HANDLE_STORE, 'readwrite');
    transaction.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not remember the selected file.'));
  });
  db.close();
}

async function clearStoredHandle() {
  const db = await openHandleDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(HANDLE_STORE, 'readwrite');
    transaction.objectStore(HANDLE_STORE).delete(HANDLE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not clear the saved file selection.'));
  });
  db.close();
}

async function getStoredHandle() {
  const db = await openHandleDb();
  const handle = await new Promise((resolve, reject) => {
    const request = db.transaction(HANDLE_STORE, 'readonly').objectStore(HANDLE_STORE).get(HANDLE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not read the saved file selection.'));
  });
  db.close();
  return handle;
}

async function readCachedDocument() {
  const db = await openHandleDb();
  const cached = await new Promise((resolve, reject) => {
    const request = db.transaction(CACHE_STORE, 'readonly').objectStore(CACHE_STORE).get(CACHE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not read the local account file copy.'));
  });
  db.close();
  return cached;
}

async function clearCachedDocument() {
  const db = await openHandleDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(CACHE_STORE, 'readwrite');
    transaction.objectStore(CACHE_STORE).delete(CACHE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not clear the local JSON copy in this browser.'));
  });
  db.close();
}

async function cacheCurrentDocument(status = saveState.status) {
  if (!currentDocument) return;
  const db = await openHandleDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(CACHE_STORE, 'readwrite');
    transaction.objectStore(CACHE_STORE).put({ document: currentDocument, fileName: currentFileName, status }, CACHE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not save the local JSON copy in this browser.'));
  });
  db.close();
}

function parseDocument(text) {
  if (typeof text !== 'string' || text.length > 50_000_000) throw new Error('This Personal Ledger JSON file is too large to open.');
  let document;
  try { document = JSON.parse(text); }
  catch { throw new Error('This file is not valid JSON. Choose a Personal Ledger accounts file.'); }
  if (document?.format !== FORMAT || document?.version !== VERSION || !Array.isArray(document.accounts) || document.accounts.length > 1000) {
    throw new Error('This file is not a supported Personal Ledger accounts file.');
  }
  const accounts = document.accounts;
  if (accounts.some(account => !account || typeof account.id !== 'string' || typeof account.name !== 'string' || typeof account.email !== 'string' || !/^[a-f0-9]{32}$/i.test(account.passwordSalt || '') || !/^[a-f0-9]{64}$/i.test(account.passwordHash || '') || (account.mfaEnabled && typeof account.mfaSecret !== 'string') || (account.avatar !== undefined && (typeof account.avatar !== 'string' || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(account.avatar) || account.avatar.length > 700_000)))) {
    throw new Error('The accounts file contains an invalid account record.');
  }
  const rawData = document.data === undefined ? {} : document.data;
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) throw new Error('The accounts file contains invalid ledger data.');
  const data = {};
  for (const [accountId, accountData] of Object.entries(rawData)) {
    if (!accountId || accountId.length > 128 || !accountData || typeof accountData !== 'object' || Array.isArray(accountData)) throw new Error('The accounts file contains invalid ledger data.');
    data[accountId] = normalizeLedgerData(accountData);
  }
  return { format: FORMAT, version: VERSION, accounts, data };
}

const DEFAULT_CATEGORIES = ['Food & drink','Transport','Shopping','Bills','Health','Other'];
const DEFAULT_BUDGETS = [{name:'Food & drink',limit:12000},{name:'Transport',limit:6000},{name:'Shopping',limit:8000},{name:'Bills',limit:5000}];
function normalizeLedgerData(raw) {
  for (const field of ['transactions','budgets','categories','targets','incomeSources','dues','purses']) {
    if (raw[field] !== undefined && !Array.isArray(raw[field])) throw new Error(`The account file contains invalid ${field} data.`);
  }
  if (raw.monthlySavingsTargets !== undefined && (!raw.monthlySavingsTargets || typeof raw.monthlySavingsTargets !== 'object' || Array.isArray(raw.monthlySavingsTargets))) throw new Error('The account file contains invalid monthly savings targets.');
  const categories = raw.categories === undefined ? DEFAULT_CATEGORIES : raw.categories;
  if (!categories.length) throw new Error('The account file must include at least one expense category.');
  const categoryNames = new Set(categories);
  const budgets = raw.budgets === undefined ? DEFAULT_BUDGETS.filter(item => categoryNames.has(item.name)) : raw.budgets;
  const incoming = {
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    budgets,
    categories,
    targets: Array.isArray(raw.targets) ? raw.targets : [],
    incomeSources: Array.isArray(raw.incomeSources) ? raw.incomeSources : [],
    dues: Array.isArray(raw.dues) ? raw.dues : [],
    monthlySavingsTargets: raw.monthlySavingsTargets && typeof raw.monthlySavingsTargets === 'object' && !Array.isArray(raw.monthlySavingsTargets) ? raw.monthlySavingsTargets : {},
    purses: Array.isArray(raw.purses) ? raw.purses : [],
    preferences: raw.prefs || raw.preferences || { currency: 'INR', locale: 'en-IN' },
  };
  const validated = parseBackup(JSON.stringify({ format: 'personal-ledger-local-backup', version: 1, data: incoming })).data;
  const alertedTargets = Array.isArray(raw.alertedTargets) ? raw.alertedTargets.filter(key => typeof key === 'string').slice(-500) : [];
  const targetAlertCursors = {};
  if (raw.targetAlertCursors && typeof raw.targetAlertCursors === 'object' && !Array.isArray(raw.targetAlertCursors)) {
    for (const [key, channels] of Object.entries(raw.targetAlertCursors)) {
      if (!channels || typeof channels !== 'object' || Array.isArray(channels)) continue;
      const accepted = {};
      for (const channel of ['bell','browser']) {
        const cursor = channels[channel];
        if (cursor && typeof cursor.id === 'string' && Number.isFinite(cursor.createdAt)) accepted[channel] = { id: cursor.id, createdAt: cursor.createdAt };
      }
      if (Object.keys(accepted).length) targetAlertCursors[key] = accepted;
    }
  }
  const notices = Array.isArray(raw.notices) ? raw.notices.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.body === 'string' && Number.isFinite(item.createdAt) && typeof item.read === 'boolean').slice(0,50) : [];
  return {
    transactions: validated.transactions, budgets: validated.budgets, categories: validated.categories,
    targets: validated.targets, incomeSources: validated.incomeSources, dues: validated.dues,
    monthlySavingsTargets: validated.monthlySavingsTargets, purses: validated.purses,
    prefs: validated.preferences, alertedTargets, targetAlertCursors, notices,
  };
}

async function readHandle(handle) {
  const file = await handle.getFile();
  const document = parseDocument(await file.text());
  fileHandle = handle;
  currentDocument = document;
  currentFileName = handle.name || 'Selected JSON file';
  await cacheCurrentDocument('saved').catch(() => {});
  return document;
}

async function writeHandle(handle, document) {
  const writable = await handle.createWritable();
  try {
    await writable.write(JSON.stringify(document, null, 2));
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
}

async function askFilePermission(handle) {
  let permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'readwrite' });
  if (permission !== 'granted') throw new Error('Allow Personal Ledger to access the selected JSON file to continue.');
}

async function loadCachedFallback() {
  const cached = await readCachedDocument();
  if (!cached) return null;
  fileHandle = null;
  currentDocument = parseDocument(JSON.stringify(cached.document));
  currentFileName = cached.fileName || 'personal-ledger-accounts.json';
  setSaveState(['dirty', 'downloaded'].includes(cached.status) ? cached.status : 'saved');
  return { status: 'fallback-ready', fileName: currentFileName, cached: true };
}

export async function initializeAccountFile() {
  if (!supportsDirectFiles()) {
    return (await loadCachedFallback()) || { status: 'fallback' };
  }
  const handle = await getStoredHandle();
  if (!handle) {
    return (await loadCachedFallback()) || { status: 'unselected' };
  }
  const permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') {
    fileHandle = handle;
    currentFileName = handle.name || 'Selected JSON file';
    const cached = await readCachedDocument().catch(() => null);
    if (cached) {
      currentDocument = parseDocument(JSON.stringify(cached.document));
      const needsSync = cached.status === 'dirty' || cached.status === 'needs-permission' || cached.status === 'error';
      setSaveState(needsSync ? 'needs-permission' : 'saved');
      return { status: 'ready', fileName: currentFileName, needsPermission: true };
    }
    return { status: 'permission', fileName: currentFileName, hasCachedCopy: false };
  }
  await readHandle(handle);
  setSaveState('saved');
  return { status: 'ready', fileName: currentFileName };
}

export async function useCachedAccountFile() {
  const loaded = await loadCachedFallback();
  if (!loaded) throw new Error('No saved browser copy was found. Allow access to your JSON file instead.');
  await clearStoredHandle().catch(() => {});
  return loaded;
}

export async function linkAndSaveAccountFile() {
  if (!supportsDirectFiles()) throw new Error('Direct file saving is not available in this browser.');
  if (!currentDocument) throw new Error('No ledger data is loaded to save.');
  const [handle] = await window.showOpenFilePicker({
    multiple: false,
    mode: 'readwrite',
    types: [{ description: 'Personal Ledger account file', accept: { 'application/json': ['.json'] } }],
  });
  await askFilePermission(handle);
  await writeHandle(handle, currentDocument);
  fileHandle = handle;
  currentFileName = handle.name || 'Selected JSON file';
  await storeHandle(handle);
  await cacheCurrentDocument('saved').catch(() => {});
  setSaveState('saved');
  return { status: 'ready', fileName: currentFileName };
}

export async function reconnectAccountFile() {
  const handle = fileHandle || await getStoredHandle();
  if (!handle) return { status: 'unselected' };
  const permission = await handle.requestPermission({ mode: 'readwrite' });
  if (permission !== 'granted') throw new Error('Allow Personal Ledger to access the selected JSON file to continue.');
  fileHandle = handle;
  currentFileName = handle.name || 'Selected JSON file';
  if (currentDocument) {
    await writeHandle(handle, currentDocument);
    await cacheCurrentDocument('saved').catch(() => {});
  } else {
    await readHandle(handle);
  }
  setSaveState('saved');
  return { status: 'ready', fileName: currentFileName };
}

export async function chooseExistingAccountFile() {
  if (!supportsDirectFiles()) return { status: 'fallback' };
  const [handle] = await window.showOpenFilePicker({
    multiple: false,
    mode: 'readwrite',
    types: [{ description: 'Personal Ledger account file', accept: { 'application/json': ['.json'] } }],
  });
  await askFilePermission(handle);
  await readHandle(handle);
  await storeHandle(handle);
  return { status: 'ready', fileName: currentFileName };
}

export async function createAccountFile() {
  if (!supportsDirectFiles()) return { status: 'fallback' };
  const handle = await window.showSaveFilePicker({
    suggestedName: 'personal-ledger-accounts.json',
    types: [{ description: 'Personal Ledger account file', accept: { 'application/json': ['.json'] } }],
  });
  await askFilePermission(handle);
  const existing = await handle.getFile();
  if (existing.size) await readHandle(handle);
  else {
    const initial = { format: FORMAT, version: VERSION, accounts: [], data: {} };
    await writeHandle(handle, initial);
    fileHandle = handle;
    currentDocument = initial;
    currentFileName = handle.name || 'Selected JSON file';
    await cacheCurrentDocument('saved').catch(() => {});
  }
  await storeHandle(handle);
  return { status: 'ready', fileName: currentFileName };
}

export async function importAccountFile(file) {
  const document = parseDocument(await file.text());
  fileHandle = null;
  currentDocument = document;
  currentFileName = file.name || 'Imported JSON file';
  setSaveState('saved');
  await cacheCurrentDocument('saved');
  return { status: 'fallback-ready', fileName: currentFileName };
}

export function createFallbackAccountFile() {
  currentDocument = { format: FORMAT, version: VERSION, accounts: [], data: {} };
  fileHandle = null;
  currentFileName = 'personal-ledger-accounts.json';
  setSaveState('saved');
  cacheCurrentDocument('saved').catch(error => setSaveState('error', error.message));
  return { status: 'fallback-ready', fileName: currentFileName };
}

export async function flushPendingAccountFileSave() {
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
    const batch = writeWaiters;
    writeWaiters = [];
    if (fileHandle && currentDocument) {
      const snapshot = JSON.stringify(currentDocument, null, 2);
      writeQueue = writeQueue.catch(() => {}).then(async () => {
        if (await fileHandle.queryPermission({ mode: 'readwrite' }) !== 'granted') {
          await cacheCurrentDocument('needs-permission').catch(() => {});
          return 'needs-permission';
        }
        await writeHandle(fileHandle, JSON.parse(snapshot));
        await cacheCurrentDocument('saved').catch(() => {});
        return 'saved';
      });
      try {
        const result = await writeQueue;
        for (const waiter of batch) waiter.resolve();
        setSaveState(result === 'needs-permission' ? 'needs-permission' : 'saved');
      } catch (error) {
        for (const waiter of batch) waiter.reject(error);
        setSaveState('error', error.message || 'Could not save the JSON file.');
        throw error;
      }
      return;
    }
    for (const waiter of batch) waiter.resolve();
  }
  await writeQueue.catch(() => {});
}

export async function clearBrowserAccountStore() {
  clearTimeout(writeTimer);
  writeTimer = null;
  writeWaiters = [];
  await writeQueue.catch(() => {});
  await clearCachedDocument().catch(() => {});
  fileHandle = null;
  currentDocument = null;
  currentFileName = '';
  setSaveState('saved');
}

export async function resetAccountFileSelection() {
  await clearBrowserAccountStore();
  await clearStoredHandle().catch(() => {});
  return { status: supportsDirectFiles() ? 'unselected' : 'fallback' };
}

export async function readLocalAccounts() {
  if (currentDocument) return currentDocument.accounts;
  throw new Error('Choose or create your local accounts JSON file first.');
}

export async function saveLocalAccounts(accounts) {
  if (!currentDocument) throw new Error('Choose or create your local accounts JSON file first.');
  currentDocument = { ...currentDocument, accounts };
  await persistDocument({ immediateDownload: !fileHandle });
}

export async function readLocalAccountData(accountId) {
  if (!currentDocument) throw new Error('Choose or create your local accounts JSON file first.');
  return currentDocument.data?.[accountId] || null;
}

export function saveLocalAccountData(accountId, data) {
  if (!currentDocument) return Promise.reject(new Error('Choose or create your local accounts JSON file first.'));
  const cleanData = normalizeLedgerData(data);
  currentDocument = { ...currentDocument, data: { ...(currentDocument.data || {}), [accountId]: cleanData } };
  return persistDocument({ immediateDownload: false });
}

export async function flushLocalAccountData(accountId, data) {
  if (!fileHandle) throw new Error('Direct file saving is not available in this browser.');
  if (!currentDocument) throw new Error('Choose or create your local accounts JSON file first.');
  currentDocument = { ...currentDocument, data: { ...(currentDocument.data || {}), [accountId]: normalizeLedgerData(data) } };
  await persistDocument({ immediateDownload: false });
}

function setSaveState(status, error = '') {
  saveState = { status, error, fileName: currentFileName };
  for (const listener of saveListeners) listener(saveState);
}

export function getAccountFileSaveState() { return saveState; }
export function subscribeAccountFileSaveState(listener) {
  saveListeners.add(listener);
  return () => saveListeners.delete(listener);
}

export function downloadCurrentAccountFile() {
  if (!currentDocument) throw new Error('Choose or create your local accounts JSON file first.');
  downloadDocument(currentDocument);
  setSaveState('downloaded');
  cacheCurrentDocument('downloaded').catch(error => setSaveState('error', error.message));
}

function downloadDocument(documentData) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(documentData, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'personal-ledger-data.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function persistDocument({ immediateDownload }) {
  if (!fileHandle && immediateDownload) {
    downloadDocument(currentDocument);
    setSaveState('downloaded');
    return cacheCurrentDocument('downloaded').catch(error => { setSaveState('error', error.message); throw error; });
  }
  if (!fileHandle) {
    setSaveState('dirty');
    return cacheCurrentDocument('dirty').catch(error => { setSaveState('error', error.message); throw error; });
  }
  setSaveState('saving');
  clearTimeout(writeTimer);
  const promise = new Promise((resolve, reject) => writeWaiters.push({ resolve, reject }));
  writeTimer = setTimeout(() => {
    writeTimer = null;
    const batch = writeWaiters;
    writeWaiters = [];
    const snapshot = JSON.stringify(currentDocument, null, 2);
    writeQueue = writeQueue.catch(() => {}).then(async () => {
      if (await fileHandle.queryPermission({ mode: 'readwrite' }) !== 'granted') {
        await cacheCurrentDocument('needs-permission').catch(() => {});
        return 'needs-permission';
      }
      await writeHandle(fileHandle, JSON.parse(snapshot));
      await cacheCurrentDocument('saved').catch(() => {});
      return 'saved';
    });
    writeQueue.then((result) => {
      for (const waiter of batch) waiter.resolve();
      if (!writeTimer && !writeWaiters.length) setSaveState(result === 'needs-permission' ? 'needs-permission' : 'saved');
    }).catch(error => {
      for (const waiter of batch) waiter.reject(error);
      setSaveState('error', error.message || 'Could not save the JSON file.');
    });
  }, 250);
  return promise;
}
