// Device-local UI privacy, not end-to-end encryption or a replacement for the app lock.
const PREFIX = 'sendogram:hidden-chats:v1:';
const ITERATIONS = 600_000;
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

export const HIDDEN_CHATS_CHANGED = 'sendogram-hidden-chats-changed';
export const HIDDEN_CHATS_REQUEST = 'sendogram-hidden-chats-request';

type Vault = {
  salt: string;
  verifier: string;
  ids: string[];
  attempts: number;
  blockedUntil: number;
};

let unlockedAccount: string | undefined;
let permittedChat: string | undefined;
let lockEpoch = 0;
const pending = new Set<string>();

function key(accountId: string) {
  return PREFIX + accountId;
}

function read(accountId: string): Vault | undefined {
  let raw: string | null;
  try {
    raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(key(accountId));
  } catch {
    return undefined;
  }
  if (!raw) return undefined;
  const value = JSON.parse(raw) as Vault;
  if (!/^[a-f0-9]{32}$/.test(value.salt) || !/^[a-f0-9]{64}$/.test(value.verifier)
    || !Array.isArray(value.ids) || value.ids.some((id) => typeof id !== 'string')
    || !Number.isSafeInteger(value.attempts) || !Number.isFinite(value.blockedUntil)) {
    throw new Error('Invalid private chat settings');
  }
  return value;
}

function write(accountId: string, vault: Vault, notify = true) {
  localStorage.setItem(key(accountId), JSON.stringify(vault));
  if (notify) window.dispatchEvent(new Event(HIDDEN_CHATS_CHANGED));
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function derive(pin: string, saltHex: string) {
  const salt = Uint8Array.from(saltHex.match(/../g)!, (byte) => parseInt(byte, 16));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, material, 256,
  );
  return toHex(new Uint8Array(hash));
}

export function isValidHiddenPin(pin: string) {
  return /^\d{6}$/.test(pin);
}

export function hasHiddenPin(accountId: string) {
  try {
    return Boolean(read(accountId));
  } catch {
    return false;
  }
}

// The index contains peer IDs only; Telegram messages remain in Telegram's ordinary cache.
export function getHiddenChatIds(accountId?: string): string[] {
  try {
    return accountId ? read(accountId)?.ids || [] : [];
  } catch {
    // Malformed or unavailable browser storage must not crash the ordinary chat UI.
    return [];
  }
}

export function isHiddenChat(accountId?: string, chatId?: string) {
  return Boolean(chatId && accountId && getHiddenChatIds(accountId).includes(chatId));
}

export function lockHiddenChats() {
  lockEpoch++;
  const wasUnlocked = Boolean(unlockedAccount || permittedChat);
  unlockedAccount = undefined;
  permittedChat = undefined;
  if (wasUnlocked && typeof window !== 'undefined') window.dispatchEvent(new Event(HIDDEN_CHATS_CHANGED));
}

export function isHiddenVaultUnlocked(accountId: string) {
  return unlockedAccount === accountId;
}

export function getPermittedHiddenChat(accountId: string) {
  return unlockedAccount === accountId ? permittedChat : undefined;
}

// End one chat's permission while keeping this account's private list unlocked.
export function clearPermittedHiddenChat(accountId: string) {
  if (unlockedAccount !== accountId || !permittedChat) return false;
  permittedChat = undefined;
  window.dispatchEvent(new Event(HIDDEN_CHATS_CHANGED));
  return true;
}

export function canOpenHiddenChat(accountId?: string, chatId?: string) {
  return !isHiddenChat(accountId, chatId) || (unlockedAccount === accountId && permittedChat === chatId);
}

export async function createHiddenPin(accountId: string, pin: string, confirmation: string) {
  if (!isValidHiddenPin(pin) || pin !== confirmation || read(accountId) || pending.has(accountId)) return false;
  const epoch = lockEpoch;
  pending.add(accountId);
  try {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const verifier = await derive(pin, salt);
    if (epoch !== lockEpoch || read(accountId)) return false;
    write(accountId, { salt, verifier, ids: [], attempts: 0, blockedUntil: 0 });
    unlockedAccount = accountId;
    permittedChat = undefined;
    return true;
  } finally {
    pending.delete(accountId);
  }
}

export async function unlockHiddenChats(accountId: string, pin: string): Promise<'ok' | 'invalid' | 'blocked'> {
  if (!isValidHiddenPin(pin) || pending.has(accountId)) return 'invalid';
  const vault = read(accountId);
  if (!vault) return 'invalid';
  if (vault.blockedUntil > Date.now()) return 'blocked';
  const epoch = lockEpoch;
  pending.add(accountId);
  try {
    const verifier = await derive(pin, vault.salt);
    const current = read(accountId);
    if (epoch !== lockEpoch || !current || current.verifier !== vault.verifier) return 'invalid';
    if (verifier !== current.verifier) {
      const attempts = current.blockedUntil ? 1 : current.attempts + 1;
      const blockedUntil = attempts >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
      write(accountId, { ...current, attempts, blockedUntil }, false);
      return blockedUntil ? 'blocked' : 'invalid';
    }
    // Avoid touching storage or refreshing the entire chat list on a routine successful PIN check.
    if (current.attempts || current.blockedUntil) write(accountId, { ...current, attempts: 0, blockedUntil: 0 }, false);
    unlockedAccount = accountId;
    permittedChat = undefined;
    return 'ok';
  } finally {
    pending.delete(accountId);
  }
}

export function setChatHidden(accountId: string, chatId: string, hidden: boolean) {
  const vault = read(accountId);
  if (!vault || !isHiddenVaultUnlocked(accountId) || !chatId || chatId === accountId) return false;
  const ids = new Set(vault.ids);
  if (hidden) ids.add(chatId);
  else ids.delete(chatId);
  write(accountId, { ...vault, ids: Array.from(ids) });
  return true;
}

export function permitHiddenChat(accountId: string, chatId: string) {
  if (!isHiddenVaultUnlocked(accountId) || !isHiddenChat(accountId, chatId)) return false;
  permittedChat = chatId;
  window.dispatchEvent(new Event(HIDDEN_CHATS_CHANGED));
  return true;
}

export function requestHiddenChats(accountId: string, chatId?: string) {
  window.dispatchEvent(new CustomEvent(HIDDEN_CHATS_REQUEST, { detail: { accountId, chatId } }));
}
