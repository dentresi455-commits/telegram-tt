import { describe, expect, it } from 'vitest';

import { PermAuthKeyInvalidError } from '../../../lib/gramjs/errors/Common';
import { RPCError } from '../../../lib/gramjs/errors/RPCBaseErrors';
import { hasUsableSessionData } from '../../../util/sessionPersistence';
import { getSessionRetryDelay, isTerminalSessionError } from './sessionRecovery';

describe('session recovery', () => {
  it('does not revoke a session for transport errors or temporary server errors', () => {
    expect(isTerminalSessionError(new Error('Disconnect'))).toBe(false);
    expect(isTerminalSessionError(new Error('Network error'))).toBe(false);
    expect(isTerminalSessionError(new RPCError('Timeout', undefined!, 503))).toBe(false);
    expect(isTerminalSessionError(new RPCError('INTERNAL', undefined!, 500))).toBe(false);
  });

  it('keeps explicit session invalidation effective', () => {
    for (const reason of ['AUTH_KEY_UNREGISTERED', 'SESSION_REVOKED', 'SESSION_EXPIRED', 'AUTH_KEY_DUPLICATED']) {
      expect(isTerminalSessionError(new RPCError(reason, undefined!, 401))).toBe(true);
    }
    expect(isTerminalSessionError(new PermAuthKeyInvalidError())).toBe(true);
  });

  it('rejects incomplete session snapshots', () => {
    expect(hasUsableSessionData(undefined)).toBe(false);
    expect(hasUsableSessionData({ mainDcId: 2, keys: {} })).toBe(false);
    expect(hasUsableSessionData({ mainDcId: 2, keys: { 4: 'test-fixture' } })).toBe(false);
    expect(hasUsableSessionData({ mainDcId: 2, keys: { 2: 'test-fixture' } })).toBe(true);
  });

  it('backs off and caps retry intervals', () => {
    expect(getSessionRetryDelay(0)).toBe(1000);
    expect(getSessionRetryDelay(1)).toBe(2000);
    expect(getSessionRetryDelay(20)).toBe(30000);
  });
});
