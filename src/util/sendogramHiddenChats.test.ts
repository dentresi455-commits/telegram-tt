import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  canOpenHiddenChat, clearPermittedHiddenChat, createHiddenPin, getHiddenChatIds, hasHiddenPin, isValidHiddenPin,
  isHiddenVaultUnlocked, lockHiddenChats, permitHiddenChat, setChatHidden, unlockHiddenChats,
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

  it('keeps the private list unlocked when returning from a permitted chat', async () => {
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    expect(setChatHidden('a', 'peer1', true)).toBe(true);
    expect(setChatHidden('a', 'peer2', true)).toBe(true);
    expect(permitHiddenChat('a', 'peer1')).toBe(true);
    expect(clearPermittedHiddenChat('b')).toBe(false);
    expect(canOpenHiddenChat('a', 'peer1')).toBe(true);
    expect(clearPermittedHiddenChat('a')).toBe(true);
    expect(isHiddenVaultUnlocked('a')).toBe(true);
    expect(canOpenHiddenChat('a', 'peer1')).toBe(false);
    expect(permitHiddenChat('a', 'peer2')).toBe(true);
    expect(canOpenHiddenChat('a', 'peer2')).toBe(true);
    lockHiddenChats();
    expect(canOpenHiddenChat('a', 'peer2')).toBe(false);
  });

  it('isolates two accounts even when the peer IDs overlap', async () => {
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    expect(setChatHidden('a', 'shared', true)).toBe(true);
    expect(setChatHidden('a', 'only-a', true)).toBe(true);
    lockHiddenChats();
    expect(await createHiddenPin('b', '654321', '654321')).toBe(true);
    expect(setChatHidden('b', 'shared', true)).toBe(true);
    expect(setChatHidden('b', 'only-b', true)).toBe(true);
    expect(getHiddenChatIds('a')).toEqual(['shared', 'only-a']);
    expect(getHiddenChatIds('b')).toEqual(['shared', 'only-b']);
    expect(isHiddenVaultUnlocked('a')).toBe(false);
    expect(permitHiddenChat('a', 'shared')).toBe(false);
    expect(permitHiddenChat('b', 'shared')).toBe(true);
    expect(canOpenHiddenChat('a', 'shared')).toBe(false);
    lockHiddenChats();
    expect(await unlockHiddenChats('a', '654321')).toBe('invalid');
    expect(await unlockHiddenChats('a', '012345')).toBe('ok');
    expect(isHiddenVaultUnlocked('b')).toBe(false);
    expect(getHiddenChatIds('b')).toEqual(['shared', 'only-b']);
  });

  it('does not rewrite unchanged chat IDs or broadcast a list change during routine PIN verification', async () => {
    expect(await createHiddenPin('a', '012345', '012345')).toBe(true);
    expect(setChatHidden('a', 'peer1', true)).toBe(true);
    lockHiddenChats();
    const before = localStorage.getItem('sendogram:hidden-chats:v1:a');
    const changed = vi.spyOn(window, 'dispatchEvent');
    expect(await unlockHiddenChats('a', '012345')).toBe('ok');
    expect(localStorage.getItem('sendogram:hidden-chats:v1:a')).toBe(before);
    expect(changed).not.toHaveBeenCalled();
    expect(getHiddenChatIds('a')).toEqual(['peer1']);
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
