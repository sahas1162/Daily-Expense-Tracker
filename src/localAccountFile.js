const FORMAT = 'personal-ledger-local-accounts';
const VERSION = 1;
const HANDLE_DB = 'personal-ledger-file-access';
const HANDLE_STORE = 'handles';
const HANDLE_KEY = 'account-file';

let fileHandle = null;
let fallbackDocument = null;
let currentFileName = '';

const supportsDirectFiles = () => typeof window.showOpenFilePicker === 'function' && typeof window.showSaveFilePicker === 'function';

function openHandleDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(HANDLE_STORE);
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

function parseDocument(text) {
  if (typeof text !== 'string' || text.length > 2_000_000) throw new Error('The accounts JSON file is too large to open.');
  let document;
  try { document = JSON.parse(text); }
  catch { throw new Error('This file is not valid JSON. Choose a Personal Ledger accounts file.'); }
  if (document?.format !== FORMAT || document?.version !== VERSION || !Array.isArray(document.accounts) || document.accounts.length > 1000) {
    throw new Error('This file is not a supported Personal Ledger accounts file.');
  }
  const accounts = document.accounts;
  if (accounts.some(account => !account || typeof account.id !== 'string' || typeof account.name !== 'string' || typeof account.email !== 'string' || !/^[a-f0-9]{32}$/i.test(account.passwordSalt || '') || !/^[a-f0-9]{64}$/i.test(account.passwordHash || '') || (account.mfaEnabled && typeof account.mfaSecret !== 'string'))) {
    throw new Error('The accounts file contains an invalid account record.');
  }
  return { format: FORMAT, version: VERSION, accounts };
}

async function readHandle(handle) {
  const file = await handle.getFile();
  const document = parseDocument(await file.text());
  fileHandle = handle;
  fallbackDocument = null;
  currentFileName = handle.name || 'Selected JSON file';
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

export async function initializeAccountFile() {
  if (!supportsDirectFiles()) return { status: 'fallback' };
  const handle = await getStoredHandle();
  if (!handle) return { status: 'unselected' };
  const permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') {
    fileHandle = handle;
    currentFileName = handle.name || 'Selected JSON file';
    return { status: 'permission', fileName: currentFileName };
  }
  await readHandle(handle);
  return { status: 'ready', fileName: currentFileName };
}

export async function reconnectAccountFile() {
  const handle = fileHandle || await getStoredHandle();
  if (!handle) return { status: 'unselected' };
  const permission = await handle.requestPermission({ mode: 'readwrite' });
  if (permission !== 'granted') throw new Error('Allow Personal Ledger to access the selected JSON file to continue.');
  await readHandle(handle);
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
    const initial = { format: FORMAT, version: VERSION, accounts: [] };
    await writeHandle(handle, initial);
    fileHandle = handle;
    fallbackDocument = null;
    currentFileName = handle.name || 'Selected JSON file';
  }
  await storeHandle(handle);
  return { status: 'ready', fileName: currentFileName };
}

export async function importAccountFile(file) {
  const document = parseDocument(await file.text());
  fileHandle = null;
  fallbackDocument = document;
  currentFileName = file.name || 'Imported JSON file';
  return { status: 'fallback-ready', fileName: currentFileName };
}

export function createFallbackAccountFile() {
  fallbackDocument = { format: FORMAT, version: VERSION, accounts: [] };
  fileHandle = null;
  currentFileName = 'personal-ledger-accounts.json';
  return { status: 'fallback-ready', fileName: currentFileName };
}

export async function readLocalAccounts() {
  if (fileHandle) return (await readHandle(fileHandle)).accounts;
  if (fallbackDocument) return fallbackDocument.accounts;
  throw new Error('Choose or create your local accounts JSON file first.');
}

export async function saveLocalAccounts(accounts) {
  const accountDocument = { format: FORMAT, version: VERSION, accounts };
  if (fileHandle) {
    if (await fileHandle.queryPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('Access to the account file expired. Use Change to choose the file and allow access again.');
    await writeHandle(fileHandle, accountDocument);
    return;
  }
  if (!fallbackDocument) throw new Error('Choose or create your local accounts JSON file first.');
  fallbackDocument = accountDocument;
  const url = URL.createObjectURL(new Blob([JSON.stringify(accountDocument, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'personal-ledger-accounts.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
