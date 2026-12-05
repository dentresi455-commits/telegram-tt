import { beforeEach, describe, expect, it } from 'vitest';

import type { ApiMessage } from '../api/types';
import {
  clearPrivacyHistory, getPrivacyHistory, getPrivacyOptions, keepPrivacyHistory, privacyEnabled, savePrivacyOption,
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
