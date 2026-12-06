// Bound the UI's wait, including a queued browser lock. The caller must re-check
// the signal before applying any asynchronous result; PIN cancellation also locks the vault.
export const HIDDEN_CHAT_OPERATION_TIMEOUT_MS = 8000;

export async function runHiddenChatOperation<T>(
  controller: AbortController, operation: (signal: AbortSignal) => Promise<T>,
  timeout = HIDDEN_CHAT_OPERATION_TIMEOUT_MS,
): Promise<T> {
  const { signal } = controller;
  if (signal.aborted) throw new Error('Hidden chat operation cancelled');
  let onAbort: (() => void) | undefined;
  const cancelled = new Promise<never>((_, reject) => {
    onAbort = () => reject(new Error('Hidden chat operation cancelled'));
    signal.addEventListener('abort', onAbort, { once: true });
  });
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await Promise.race([operation(signal), cancelled]);
  } finally {
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}
