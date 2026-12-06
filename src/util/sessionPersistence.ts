import type { ApiSessionData } from '../api/types';

// Presence check only. Telegram, not local storage, authenticates a session.
export function hasUsableSessionData(sessionData?: ApiSessionData): sessionData is ApiSessionData {
  return Boolean(sessionData?.mainDcId && sessionData.keys?.[sessionData.mainDcId]);
}
