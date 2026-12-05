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
const LIMIT = 1000;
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

export function getPrivacyHistory(accountId: string): PrivacyHistoryItem[] {
  try {
    const key = historyKey(accountId);
    const persistent: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    const temporary: unknown = JSON.parse(sessionStorage.getItem(key) || '[]');
    const seen = new Set<string>();
    const merged = [...(Array.isArray(persistent) ? persistent : []),
      ...(Array.isArray(temporary) ? temporary : [])].filter((item: PrivacyHistoryItem) => {
      if (!item || typeof item.text !== 'string') return false;
      const id = JSON.stringify([item.kind, item.chatId, item.messageId, item.kind === 'edited' ? item.text : '']);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }).sort((a, b) => b.time - a.time).slice(0, LIMIT);
    if (Array.isArray(temporary) && temporary.length) {
      try {
        localStorage.setItem(key, JSON.stringify(merged));
        sessionStorage.removeItem(key);
      } catch {
        // Keep the old session copy if migration fails.
      }
    }
    return merged;
  } catch {
    return [];
  }
}

export function clearPrivacyHistory(accountId: string): void {
  try {
    localStorage.removeItem(historyKey(accountId));
    sessionStorage.removeItem(historyKey(accountId));
    window.dispatchEvent(new Event(PRIVACY_CHANGED_EVENT));
  } catch {
    // Storage can be unavailable in private browser sessions.
  }
}

export function keepPrivacyHistory(
  accountId: string | undefined, message: ApiMessage | undefined, kind: PrivacyHistoryItem['kind'],
  threadId?: number | string,
): void {
  if (!accountId || !message || message.isEphemeral || message.isProtected || message.isScheduled || message.isTypingDraft
    || message.ttlPeriod || message.content.ttlSeconds || message.content.action || message.content.paidMedia) return;
  const text = message.content.text?.text;
  if (!text) return;
  const item: PrivacyHistoryItem = {
    kind, chatId: message.chatId, messageId: message.id, text: text.slice(0, 4000), time: Date.now(),
    originalDate: message.date, isOutgoing: message.isOutgoing, senderId: message.senderId, threadId,
  };
  try {
    const history = getPrivacyHistory(accountId);
    if (kind === 'deleted' && history.some((old) => old.kind === kind
      && old.chatId === item.chatId && old.messageId === item.messageId)) return;
    if (kind === 'edited' && history[0]?.kind === kind && history[0]?.chatId === item.chatId
      && history[0]?.messageId === item.messageId && history[0]?.text === item.text) return;
    localStorage.setItem(historyKey(accountId), JSON.stringify([item, ...history].slice(0, LIMIT)));
    window.dispatchEvent(new Event(PRIVACY_CHANGED_EVENT));
  } catch {
    // Never block ordinary Telegram updates when browser storage is full or disabled.
  }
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
