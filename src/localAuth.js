import { readLocalAccounts, saveLocalAccounts } from './localAccountFile.js';

const PBKDF2_ITERATIONS = 310000;

function publicAccount(account) {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    mfaEnabled: account.mfaEnabled === true,
    ...(account.avatar ? { avatar: account.avatar } : {}),
  };
}

export async function getLocalAccountById(id) {
  const account = (await readLocalAccounts()).find(item => item.id === id);
  return account ? publicAccount(account) : null;
}

function bytesToHex(bytes) { return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(value) { return Uint8Array.from(value.match(/.{1,2}/g) || [], byte => parseInt(byte, 16)); }

async function derivePassword(password, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, material, 256);
  return bytesToHex(bits);
}

function safeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function base32Encode(bytes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0, output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { output += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, buffer = 0;
  const bytes = [];
  for (const character of value.toUpperCase().replace(/=+$/g, '')) {
    const index = alphabet.indexOf(character);
    if (index < 0) return new Uint8Array();
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) { bytes.push((buffer >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(bytes);
}

async function verifyTotp(secret, input) {
  const code = String(input || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) return false;
  const keyBytes = base32Decode(secret);
  if (!keyBytes.length) return false;
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const currentWindow = Math.floor(Date.now() / 30000);
  for (let offset = -1; offset <= 1; offset++) {
    const counter = new ArrayBuffer(8);
    new DataView(counter).setBigUint64(0, BigInt(currentWindow + offset));
    const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
    const position = digest[digest.length - 1] & 15;
    const number = ((digest[position] & 127) << 24) | (digest[position + 1] << 16) | (digest[position + 2] << 8) | digest[position + 3];
    if (String(number % 1000000).padStart(6, '0') === code) return true;
  }
  return false;
}

export async function createLocalAccount({ name, email, password }) {
  const cleanName = String(name || '').trim(), cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanName || cleanName.length > 60) throw new Error('Enter a name between 1 and 60 characters.');
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (password.length < 12 || password.length > 128) throw new Error('Use a password between 12 and 128 characters.');
  const accounts = await readLocalAccounts();
  if (accounts.some(account => account.email === cleanEmail)) throw new Error('An account with this email already exists in this browser.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const account = {
    id: crypto.randomUUID(), name: cleanName, email: cleanEmail,
    passwordSalt: bytesToHex(salt), passwordHash: await derivePassword(password, salt),
    mfaEnabled: false, createdAt: Date.now(),
  };
  accounts.push(account);
  await saveLocalAccounts(accounts);
  return publicAccount(account);
}

export async function signInLocalAccount({ email, password, code }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const account = (await readLocalAccounts()).find(item => item.email === cleanEmail);
  if (!account) throw new Error('Email or password is incorrect.');
  const calculated = await derivePassword(password, hexToBytes(account.passwordSalt));
  if (!safeEqual(calculated, account.passwordHash)) throw new Error('Email or password is incorrect.');
  if (account.mfaEnabled) {
    if (!code) return { mfaRequired: true };
    if (!await verifyTotp(account.mfaSecret, code)) throw new Error('The authenticator code is incorrect.');
  }
  return { user: publicAccount(account) };
}

export async function resetLocalPassword({ email, password, code }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw new Error('Use a password between 12 and 128 characters.');
  const account = (await readLocalAccounts()).find(item => item.email === cleanEmail);
  if (!account) throw new Error('No account with this email was found in the selected local file.');
  if (account.mfaEnabled) {
    if (!code) return { mfaRequired: true };
    if (!await verifyTotp(account.mfaSecret, code)) throw new Error('The authenticator code is incorrect.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await derivePassword(password, salt);
  await updateAccount(account.id, { passwordSalt: bytesToHex(salt), passwordHash });
  return { reset: true };
}

export function createAuthenticatorSetup(account) {
  const secret = base32Encode(crypto.getRandomValues(new Uint8Array(20)));
  const label = encodeURIComponent(`Personal Ledger:${account.email}`), issuer = encodeURIComponent('Personal Ledger');
  return { secret, otpauth: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30` };
}

export async function enableLocalMfa(account, secret, code) {
  if (!await verifyTotp(secret, code)) throw new Error('That code did not match. Check your authenticator app and try again.');
  await updateAccount(account.id, { mfaEnabled: true, mfaSecret: secret });
  return { ...account, mfaEnabled: true };
}

export async function disableLocalMfa(account, code) {
  const stored = (await readLocalAccounts()).find(item => item.id === account.id);
  if (!stored?.mfaEnabled || !await verifyTotp(stored.mfaSecret, code)) throw new Error('Enter a valid authenticator code to disable MFA.');
  await updateAccount(account.id, { mfaEnabled: false, mfaSecret: undefined });
  return { ...account, mfaEnabled: false };
}

export async function updateLocalAvatar(account, avatarDataUrl) {
  if (avatarDataUrl !== null && avatarDataUrl !== undefined) {
    if (typeof avatarDataUrl !== 'string' || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(avatarDataUrl) || avatarDataUrl.length > 700_000) {
      throw new Error('Choose a valid PNG, JPG, WebP, or GIF image.');
    }
  }
  const cleanAvatar = avatarDataUrl || undefined;
  await updateAccount(account.id, { avatar: cleanAvatar });
  const next = { ...account };
  if (cleanAvatar) next.avatar = cleanAvatar;
  else delete next.avatar;
  return next;
}

async function updateAccount(id, changes) {
  await saveLocalAccounts((await readLocalAccounts()).map(account => {
    if (account.id !== id) return account;
    const updated = { ...account, ...changes };
    if (changes.mfaSecret === undefined && 'mfaSecret' in changes) delete updated.mfaSecret;
    if (changes.avatar === undefined && 'avatar' in changes) delete updated.avatar;
    return updated;
  }));
}
