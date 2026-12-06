import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  canOpenHiddenChat, createHiddenPin, getHiddenChatIds, hasHiddenPin, isValidHiddenPin,
  lockHiddenChats, permitHiddenChat, setChatHidden, unlockHiddenChats,
} from './sendogramHiddenChats';

describe('SendoGram hidden chat local gate', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', webcrypto);
    localStorage.clear();
    lockHiddenChats();
  });

  afterEach(() => {
    lockHiddenChats();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('requires matching six digit PIN and never stores it directly', async () => {
    expect(isValidHiddenPin('12345')).toBe(false);
    expect(await createHiddenPin('a', '012345', '123456')).toBe(false);
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    expect(hasHiddenPin('a')).toBe(true);
    expect(JSON.parse(localStorage.getItem('sendogram:hidden-chats:v1:a')!).verifier).toMatch(/^[a-f0-9]{64}$/);
    expect(localStorage.getItem('sendogram:hidden-chats:v1:a')).not.toContain('"012345"');
    expect(await createHiddenPin('a', '111111', '111111')).toBe(false);
  });

  it('requires authorization per account and per selected hidden chat', async () => {
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    expect(setChatHidden('a', 'peer1', true)).toBe(true);
    expect(setChatHidden('a', 'peer2', true)).toBe(true);
    expect(setChatHidden('b', 'peer1', true)).toBe(false);
    expect(getHiddenChatIds('b')).toEqual([]);
    lockHiddenChats();
    expect(canOpenHiddenChat('a', 'peer1')).toBe(false);
    expect(permitHiddenChat('a', 'peer1')).toBe(false);
    expect(await unlockHiddenChats('a', '123456')).toBe('invalid');
    expect(await unlockHiddenChats('a', '012345')).toBe('ok');
    expect(permitHiddenChat('a', 'peer1')).toBe(true);
    expect(canOpenHiddenChat('a', 'peer1')).toBe(true);
    expect(canOpenHiddenChat('a', 'peer2')).toBe(false);
    expect(canOpenHiddenChat('b', 'peer1')).toBe(true);
    expect(setChatHidden('a', 'peer2', false)).toBe(true);
    lockHiddenChats();
    expect(canOpenHiddenChat('a', 'peer1')).toBe(false);
    expect(canOpenHiddenChat('a', 'peer2')).toBe(true);
  });

  it('persists five-attempt cooldown and rejects the correct PIN until it expires', async () => {
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    lockHiddenChats();
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    for (let i = 0; i < 4; i++) expect(await unlockHiddenChats('a', '111111')).toBe('invalid');
    expect(await unlockHiddenChats('a', '111111')).toBe('blocked');
    expect(await unlockHiddenChats('a', '012345')).toBe('blocked');
    clock.mockReturnValue(now + 60001);
    expect(await unlockHiddenChats('a', '012345')).toBe('ok');
  }, 15000);
});
