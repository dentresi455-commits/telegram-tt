import { useEffect, useMemo, useState } from '../lib/teact/teact';

import { getHiddenChatIds, HIDDEN_CHATS_CHANGED } from '../util/sendogramHiddenChats';
import useSelector from './data/useSelector';

import type { GlobalState } from '../global/types';

const selectAccount = (global: GlobalState) => global.currentUserId;

export default function useHiddenChatIds(requestedAccountId?: string) {
  const currentAccountId = useSelector(selectAccount);
  const accountId = requestedAccountId || currentAccountId;
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    window.addEventListener(HIDDEN_CHATS_CHANGED, refresh);
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === 'sendogram:hidden-chats:v1:' + accountId) refresh();
    }
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(HIDDEN_CHATS_CHANGED, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [accountId]);
  // A stale row or screen from the previous account must never render its hidden IDs.
  return useMemo(() => new Set(accountId === currentAccountId ? getHiddenChatIds(accountId) : []),
    [accountId, currentAccountId, version]);
}
