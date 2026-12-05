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
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('defaults off and isolates preferences per account', () => {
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

  it('does not retain ephemeral or protected messages', () => {
    keepPrivacyHistory('a', { ...example, isEphemeral: true }, 'deleted');
    keepPrivacyHistory('a', { ...example, isProtected: true }, 'deleted');
    keepPrivacyHistory('a', { ...example, ttlPeriod: 30 }, 'deleted');
    expect(getPrivacyHistory('a')).toEqual([]);
  });

  it('keeps local, account-scoped history and supports clearing', () => {
    keepPrivacyHistory('a', example, 'edited');
    keepPrivacyHistory('a', example, 'deleted');
    keepPrivacyHistory('a', example, 'deleted');
    expect(getPrivacyHistory('a')).toHaveLength(2);
    expect(getPrivacyHistory('b')).toHaveLength(0);
    clearPrivacyHistory('a');
    expect(getPrivacyHistory('a')).toHaveLength(0);
  });
});

describe('SendoGram inline deleted snapshots', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it('preserves original date and sender, orders snapshots, and skips live duplicates', () => {
    keepPrivacyHistory('a', { ...example, id: 43, date: 1700000001, isOutgoing: true }, 'deleted', 0);
    keepPrivacyHistory('a', { ...example, senderId: '123' }, 'deleted', 0);
    const history = getPrivacyHistory('a');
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
  it('does not insert edited or legacy history records into chat', () => {
    keepPrivacyHistory('a', example, 'edited', 0);
    keepPrivacyHistory('a', { ...example, id: 45 }, 'deleted');
    expect(selectInlineDeletedMessages(getPrivacyHistory('a'), '123', 0, false, [], true)).toEqual([]);
  });
});

 describe('Persistent history', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it('survives session storage clearing', () => {
    keepPrivacyHistory('a', example, 'deleted', 0);
    sessionStorage.clear();
    expect(getPrivacyHistory('a')).toHaveLength(1);
    expect(getPrivacyHistory('b')).toHaveLength(0);
  });
  it('migrates existing session history', () => {
    sessionStorage.setItem('sendogram:history:v1:a', JSON.stringify([{kind: 'deleted', chatId: '123', messageId: 42, text: 'Hello', time: 1}]));
    expect(getPrivacyHistory('a')).toHaveLength(1);
    sessionStorage.clear();
    expect(getPrivacyHistory('a')).toHaveLength(1);
  });
});
