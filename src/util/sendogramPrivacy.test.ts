import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';

import type { ApiMessage } from '../api/types';
import {
  clearPrivacyHistory, getPrivacyHistory, getPrivacyOptions, keepPrivacyHistory, privacyEnabled, savePrivacyOption,
  selectInlineDeletedMessages,
} from './sendogramPrivacy';

const example: ApiMessage = {
  id: 42, chatId: '123', date: 1700000000, isOutgoing: false, content: { text: { text: 'Hello', entities: [] } },
};

describe('SendoGram local privacy preferences', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await clearPrivacyHistory('a');
    await clearPrivacyHistory('b');
  });

  it('defaults off and isolates preferences per account', async () => {
    expect(getPrivacyOptions('a').ghost).toBe(false);
    savePrivacyOption('a', 'ghost', true);
    expect(privacyEnabled('a', 'hideOnline')).toBe(true);
    expect(privacyEnabled('a', 'hideTyping')).toBe(true);
    expect(privacyEnabled('a', 'hideRead')).toBe(true);
    expect(privacyEnabled('b', 'hideRead')).toBe(false);
    expect(privacyEnabled('a', 'keepDeleted')).toBe(false);
    savePrivacyOption('a', 'ghost', false);
    expect(privacyEnabled('a', 'hideRead')).toBe(false);
  });

  it('does not retain ephemeral or protected messages', async () => {
    await keepPrivacyHistory('a', { ...example, isEphemeral: true }, 'deleted');
    await keepPrivacyHistory('a', { ...example, isProtected: true }, 'deleted');
    await keepPrivacyHistory('a', { ...example, ttlPeriod: 30 }, 'deleted');
    expect(await getPrivacyHistory('a')).toEqual([]);
  });

  it('keeps local, account-scoped history and supports clearing', async () => {
    await keepPrivacyHistory('a', example, 'edited');
    await keepPrivacyHistory('a', example, 'deleted');
    await keepPrivacyHistory('a', example, 'deleted');
    expect(await getPrivacyHistory('a')).toHaveLength(2);
    expect(await getPrivacyHistory('b')).toHaveLength(0);
    await clearPrivacyHistory('a');
    expect(await getPrivacyHistory('a')).toHaveLength(0);
  });
});

describe('SendoGram inline deleted snapshots', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await clearPrivacyHistory('a');
    await clearPrivacyHistory('b');
  });
  it('preserves original date and sender, orders snapshots, and skips live duplicates', async () => {
    await keepPrivacyHistory('a', { ...example, id: 43, date: 1700000001, isOutgoing: true }, 'deleted', 0);
    await keepPrivacyHistory('a', { ...example, senderId: '123' }, 'deleted', 0);
    const history = await getPrivacyHistory('a');
    const rows = selectInlineDeletedMessages(history, '123', 0, false, [], true);
    expect(rows.map(({ id }) => id)).toEqual([42, 43]);
    expect(rows[0].date).toBe(1700000000);
    expect(rows[0].senderId).toBe('123');
    expect(rows[1].isOutgoing).toBe(true);
    expect(selectInlineDeletedMessages(history, '123', 0, false, [42], true).map(({ id }) => id)).toEqual([43]);
    expect(selectInlineDeletedMessages(history, 'different', 0, false, [], true)).toEqual([]);
    expect(selectInlineDeletedMessages(history, '123', 8, false, [], true)).toEqual([]);
    expect(selectInlineDeletedMessages(history, '123', 0, false, [44, 45], false)).toEqual([]);
  });
  it('keeps previously saved deleted messages visible when recording is disabled', async () => {
    savePrivacyOption('a', 'keepDeleted', true);
    await keepPrivacyHistory('a', example, 'deleted', 0);
    savePrivacyOption('a', 'keepDeleted', false);
    expect(privacyEnabled('a', 'keepDeleted')).toBe(false);
    const history = await getPrivacyHistory('a', '123');
    expect(selectInlineDeletedMessages(history, '123', 0, false, [], true).map(({ id }) => id)).toEqual([42]);
    expect(await getPrivacyHistory('b', '123')).toEqual([]);
    savePrivacyOption('a', 'keepDeleted', true);
    expect(await getPrivacyHistory('a', '123')).toEqual(history);
  });
  it('keeps the empty chat history isolated when switching two test accounts', async () => {
    savePrivacyOption('a', 'keepDeleted', true);
    savePrivacyOption('b', 'keepDeleted', true);
    await keepPrivacyHistory('a', { ...example, chatId: 'b', isOutgoing: true, senderId: 'a' }, 'deleted', 0);
    await keepPrivacyHistory('b', { ...example, id: 73, chatId: 'a', isOutgoing: false, senderId: 'a' }, 'deleted', 0);
    const historyA = await getPrivacyHistory('a', 'b');
    const historyB = await getPrivacyHistory('b', 'a');
    expect(selectInlineDeletedMessages(historyA, 'b', 0, true, [], true)
      .map(({ id, isOutgoing }) => ({ id, isOutgoing }))).toEqual([{ id: 42, isOutgoing: true }]);
    expect(selectInlineDeletedMessages(historyB, 'a', 0, true, [], true)
      .map(({ id, isOutgoing }) => ({ id, isOutgoing }))).toEqual([{ id: 73, isOutgoing: false }]);
    expect(await getPrivacyHistory('a', 'a')).toEqual([]);
    expect(await getPrivacyHistory('b', 'b')).toEqual([]);
  });
  it('does not insert edited or legacy history records into chat', async () => {
    await keepPrivacyHistory('a', example, 'edited', 0);
    await keepPrivacyHistory('a', { ...example, id: 45 }, 'deleted');
    expect(selectInlineDeletedMessages(await getPrivacyHistory('a'), '123', 0, false, [], true)).toEqual([]);
  });
});

describe('Persistent history', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await clearPrivacyHistory('a');
    await clearPrivacyHistory('b');
  });
  it('survives session storage clearing', async () => {
    await keepPrivacyHistory('a', example, 'deleted', 0);
    sessionStorage.clear();
    expect(await getPrivacyHistory('a')).toHaveLength(1);
    expect(await getPrivacyHistory('b')).toHaveLength(0);
  });
  it('migrates existing session history', async () => {
    sessionStorage.setItem('sendogram:history:v1:a', JSON.stringify([{kind: 'deleted', chatId: '123', messageId: 42, text: 'Hello', time: 1}]));
    expect(await getPrivacyHistory('a')).toHaveLength(1);
    sessionStorage.clear();
    expect(await getPrivacyHistory('a')).toHaveLength(1);
  });
});

describe('Uncapped IndexedDB history', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await clearPrivacyHistory('a');
    await clearPrivacyHistory('b');
  });
  it('retains more than 1000 snapshots and isolates chats and accounts', async () => {
    for (let id = 1; id <= 1005; id++) {
      await keepPrivacyHistory('a', { ...example, id }, 'deleted', 0);
    }
    await keepPrivacyHistory('a', { ...example, chatId: '456' }, 'deleted', 0);
    await keepPrivacyHistory('b', example, 'deleted', 0);
    expect(await getPrivacyHistory('a', '123')).toHaveLength(1005);
    expect(await getPrivacyHistory('a', '456')).toHaveLength(1);
    expect(await getPrivacyHistory('b', '123')).toHaveLength(1);
    expect((await getPrivacyHistory('a', '123')).some(({ messageId }) => messageId === 1)).toBe(true);
    await clearPrivacyHistory('a');
    expect(await getPrivacyHistory('a')).toHaveLength(0);
    expect(await getPrivacyHistory('b')).toHaveLength(1);
  }, 30000);
  it('migrates both legacy stores without dropping or duplicating messages', async () => {
    const row = { kind: 'deleted', chatId: '123', messageId: 42, text: 'Hello', time: 1 };
    const key = 'sendogram:history:v1:a';
    localStorage.setItem(key, JSON.stringify([row]));
    sessionStorage.setItem(key, JSON.stringify([row, { ...row, messageId: 43 }]));
    expect(await getPrivacyHistory('a', '123')).toHaveLength(2);
    expect(localStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(await getPrivacyHistory('a', '123')).toHaveLength(2);
  });
});
