const preferenceKey = (accountId: string) => `sendogram:confirm-send:v1:${accountId}`;

export const SEND_CONFIRMATION_CHANGED_EVENT = 'sendogram-send-confirmation-changed';

export function isSendConfirmationEnabled(accountId?: string): boolean {
  if (!accountId) return false;
  try {
    return localStorage.getItem(preferenceKey(accountId)) === '1';
  } catch {
    return false;
  }
}

export function setSendConfirmationEnabled(accountId: string, enabled: boolean): boolean {
  try {
    if (enabled) {
      localStorage.setItem(preferenceKey(accountId), '1');
    } else {
      localStorage.removeItem(preferenceKey(accountId));
    }
    window.dispatchEvent(new Event(SEND_CONFIRMATION_CHANGED_EVENT));
  } catch {
    // Do not report success if browser storage is unavailable.
  }
  return isSendConfirmationEnabled(accountId);
}
