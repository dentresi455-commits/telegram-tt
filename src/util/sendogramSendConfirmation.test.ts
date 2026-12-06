import { beforeEach, describe, expect, it } from 'vitest';

import { isSendConfirmationEnabled, setSendConfirmationEnabled } from './sendogramSendConfirmation';

describe('SendoGram send confirmation', () => {
  beforeEach(() => localStorage.clear());

  it('defaults off and is isolated by account', () => {
    expect(isSendConfirmationEnabled()).toBe(false);
    expect(isSendConfirmationEnabled('a')).toBe(false);
    expect(setSendConfirmationEnabled('a', true)).toBe(true);
    expect(isSendConfirmationEnabled('a')).toBe(true);
    expect(isSendConfirmationEnabled('b')).toBe(false);
    expect(setSendConfirmationEnabled('a', false)).toBe(false);
  });
});
