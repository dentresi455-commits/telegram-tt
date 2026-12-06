import { afterEach, describe, expect, it, vi } from 'vitest';

import { runHiddenChatOperation } from './hiddenChatOperation';

describe('hidden chat operation deadline', () => {
  afterEach(() => vi.useRealTimers());

  it('returns immediately when local protection is ready', async () => {
    const controller = new AbortController();
    expect(await runHiddenChatOperation(controller, async () => true)).toBe(true);
    expect(controller.signal.aborted).toBe(false);
  });

  it('aborts queued work rather than leaving an indefinite loading state', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const operation = runHiddenChatOperation(controller, () => new Promise<never>(() => {}), 100);
    const rejected = expect(operation).rejects.toThrow('cancelled');
    await vi.advanceTimersByTimeAsync(100);
    await rejected;
    expect(controller.signal.aborted).toBe(true);
  });

  it('cancels immediately when the private page is closed', async () => {
    const controller = new AbortController();
    const operation = runHiddenChatOperation(controller, () => new Promise<never>(() => {}));
    controller.abort();
    await expect(operation).rejects.toThrow('cancelled');
  });
});
