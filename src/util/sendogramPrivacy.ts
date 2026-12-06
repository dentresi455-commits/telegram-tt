import type { ApiMessage } from '../api/types';

export type PrivacyKey = 'ghost' | 'keepDeleted' | 'keepEdited' | 'hideOnline' | 'hideTyping' | 'hideRead';
export type PrivacyOptions = Record<PrivacyKey, boolean>;
export type PrivacyHistoryItem = {
  kind: 'deleted' | 'edited';
  chatId: string;
  messageId: number;
  text: string;
  time: number;
  originalDate?: number;
  isOutgoing?: boolean;
  senderId?: string;
  threadId?: number | string;
};

const DEFAULT_OPTIONS: PrivacyOptions = {
  ghost: false, keepDeleted: false, keepEdited: false, hideOnline: false, hideTyping: false, hideRead: false,
};
export const PRIVACY_CHANGED_EVENT = 'sendogram-privacy-changed';
const preferencesKey = (accountId: string) => `sendogram:privacy:v1:${accountId}`;
const historyKey = (accountId: string) => `sendogram:history:v1:${accountId}`;

export function getPrivacyOptions(accountId?: string): PrivacyOptions {
  if (!accountId) return { ...DEFAULT_OPTIONS };
  try {
    const saved = JSON.parse(localStorage.getItem(preferencesKey(accountId)) || '{}') as Partial<PrivacyOptions>;
    return { ...DEFAULT_OPTIONS, ...saved };
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

export function privacyEnabled(accountId: string | undefined, key: PrivacyKey): boolean {
  const options = getPrivacyOptions(accountId);
  return Boolean(options[key] || (options.ghost && (key === 'hideOnline' || key === 'hideTyping' || key === 'hideRead')));
}

export function savePrivacyOption(accountId: string, key: PrivacyKey, value: boolean): PrivacyOptions {
  const next = { ...getPrivacyOptions(accountId), [key]: value };
  try {
    localStorage.setItem(preferencesKey(accountId), JSON.stringify(next));
    window.dispatchEvent(new Event(PRIVACY_CHANGED_EVENT));
  } catch {
    return getPrivacyOptions(accountId);
  }
  return next;
}

type StoredHistoryItem = PrivacyHistoryItem & { accountId: string; key: string };
const DB_NAME = 'sendogram-message-history';
const STORE_NAME = 'messages';
const historyQueues = new Map<string, Promise<unknown>>();
let databasePromise: Promise<IDBDatabase> | undefined;

function openHistoryDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE_NAME, { keyPath: ['accountId', 'key'] });
        store.createIndex('account', 'accountId');
        store.createIndex('chat', ['accountId', 'chatId']);
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          databasePromise = undefined;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
      databasePromise = undefined;
      throw error;
    });
  }
  return databasePromise;
}

function historyItemKey(item: PrivacyHistoryItem): string {
  return JSON.stringify([item.kind, item.chatId, item.messageId, item.kind === 'edited' ? item.text : '']);
}

function mergeHistory(...groups: PrivacyHistoryItem[][]): PrivacyHistoryItem[] {
  const seen = new Set<string>();
  return groups.flat().filter((item) => {
    if (!item || typeof item.text !== 'string') return false;
    const key = historyItemKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => b.time - a.time);
}

function readLegacy(storage: Storage, accountId: string): PrivacyHistoryItem[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(historyKey(accountId)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readLegacyHistory(accountId: string): PrivacyHistoryItem[] {
  return mergeHistory(readLegacy(localStorage, accountId), readLegacy(sessionStorage, accountId));
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new Error('History transaction aborted'));
    transaction.onerror = () => reject(transaction.error || new Error('History transaction failed'));
  });
}

async function writeHistoryRecords(accountId: string, items: PrivacyHistoryItem[]): Promise<void> {
  if (!items.length) return;
  const db = await openHistoryDatabase();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const done = transactionDone(tx);
  const store = tx.objectStore(STORE_NAME);
  items.forEach((item) => {
    const record: StoredHistoryItem = { ...item, accountId, key: historyItemKey(item) };
    const request = store.add(record);
    // Preserve the first snapshot when the same message is delivered again.
    request.onerror = (event) => {
      if (request.error?.name === 'ConstraintError') {
        event.preventDefault();
        event.stopPropagation();
      }
    };
  });
  await done;
}

async function migrateHistory(accountId: string): Promise<void> {
  const key = historyKey(accountId);
  const previousLocal = localStorage.getItem(key);
  const previousSession = sessionStorage.getItem(key);
  const records = readLegacyHistory(accountId);
  if (!records.length) return;
  await writeHistoryRecords(accountId, records);
  // Do not remove a legacy copy until its transaction has committed.
  if (localStorage.getItem(key) === previousLocal) localStorage.removeItem(key);
  if (sessionStorage.getItem(key) === previousSession) sessionStorage.removeItem(key);
}

function queueHistory<T>(accountId: string, action: () => Promise<T>): Promise<T> {
  const task = (historyQueues.get(accountId) || Promise.resolve()).catch(() => undefined).then(action);
  historyQueues.set(accountId, task);
  const cleanup = () => {
    if (historyQueues.get(accountId) === task) historyQueues.delete(accountId);
  };
  void task.then(cleanup, cleanup);
  return task;
}

function notifyHistoryChanged(accountId: string): void {
  window.dispatchEvent(new Event(PRIVACY_CHANGED_EVENT));
  try {
    // Notify other tabs without placing any message content in the marker.
    localStorage.setItem(`sendogram:history:change:${accountId}`, String(Date.now()) + String(Math.random()));
  } catch {
    // A storage notification is optional.
  }
}

export function getPrivacyHistory(accountId: string, chatId?: string): Promise<PrivacyHistoryItem[]> {
  return queueHistory(accountId, async () => {
    try {
      await migrateHistory(accountId);
    } catch {
      // A failed migration must not prevent reading either copy.
    }
    const legacy = readLegacyHistory(accountId).filter((item) => chatId === undefined || item.chatId === chatId);
    try {
      const db = await openHistoryDatabase();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = chatId === undefined
        ? tx.objectStore(STORE_NAME).index('account').getAll(accountId)
        : tx.objectStore(STORE_NAME).index('chat').getAll([accountId, chatId]);
      const items = await new Promise<StoredHistoryItem[]>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return mergeHistory(items, legacy);
    } catch {
      return legacy;
    }
  });
}

export function clearPrivacyHistory(accountId: string): Promise<void> {
  return queueHistory(accountId, async () => {
    try {
      const db = await openHistoryDatabase();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const done = transactionDone(tx);
      const request = tx.objectStore(STORE_NAME).index('account').openCursor(accountId);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      await done;
      localStorage.removeItem(historyKey(accountId));
      sessionStorage.removeItem(historyKey(accountId));
      notifyHistoryChanged(accountId);
    } catch {
      // Do not report a successful clear when persistent storage is unavailable.
      console.warn('SendoGram history could not be cleared');
    }
  });
}

export function keepPrivacyHistory(
  accountId: string | undefined, message: ApiMessage | undefined, kind: PrivacyHistoryItem['kind'],
  threadId?: number | string,
): Promise<void> {
  if (!accountId || !message || message.isEphemeral || message.isProtected || message.isScheduled || message.isTypingDraft
    || message.ttlPeriod || message.content.ttlSeconds || message.content.action || message.content.paidMedia) {
    return Promise.resolve();
  }
  const text = message.content.text?.text;
  if (!text) return Promise.resolve();
  const item: PrivacyHistoryItem = {
    kind, chatId: message.chatId, messageId: message.id, text, time: Date.now(),
    originalDate: message.date, isOutgoing: message.isOutgoing, senderId: message.senderId, threadId,
  };
  return queueHistory(accountId, async () => {
    try {
      await migrateHistory(accountId);
    } catch {
      // Try saving the new snapshot even if legacy migration failed.
    }
    try {
      await writeHistoryRecords(accountId, [item]);
      notifyHistoryChanged(accountId);
    } catch {
      // Preserve existing records and attempt a local fallback if IndexedDB is unavailable.
      try {
        localStorage.setItem(historyKey(accountId), JSON.stringify(mergeHistory([item], readLegacyHistory(accountId))));
        notifyHistoryChanged(accountId);
      } catch {
        console.warn('SendoGram history storage is unavailable or full');
      }
    }
  });
}

// Presentation-only snapshots. Never insert these into Telegram's message store.
export function selectInlineDeletedMessages(
  history: PrivacyHistoryItem[], chatId: string, threadId: number | string,
  includeOtherThreads: boolean, liveIds: number[], isNewest: boolean,
): ApiMessage[] {
  const live = new Set(liveIds);
  const seen = new Set<number>();
  const minId = liveIds.length ? Math.min(...liveIds) : undefined;
  const maxId = liveIds.length ? Math.max(...liveIds) : undefined;
  return history.filter((item) => {
    if (item.kind !== 'deleted' || item.chatId !== chatId || item.threadId === undefined
      || (!includeOtherThreads && String(item.threadId) !== String(threadId))
      || typeof item.originalDate !== 'number' || !Number.isFinite(item.originalDate) || !Number.isSafeInteger(item.messageId)
      || item.messageId <= 0 || typeof item.isOutgoing !== 'boolean'
      || typeof item.text !== 'string' || !item.text || live.has(item.messageId) || seen.has(item.messageId)) return false;
    if (!isNewest && (minId === undefined || maxId === undefined
      || item.messageId < minId || item.messageId > maxId)) return false;
    seen.add(item.messageId);
    return true;
  }).map((item) => ({
    id: item.messageId,
    chatId: item.chatId,
    date: item.originalDate!,
    isOutgoing: item.isOutgoing!,
    senderId: item.senderId,
    content: { text: { text: item.text } },
  })).sort((a, b) => a.date - b.date || a.id - b.id);
}
