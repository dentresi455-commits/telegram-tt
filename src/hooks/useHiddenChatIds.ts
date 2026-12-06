import { useEffect, useMemo, useState } from '../lib/teact/teact';

import { getHiddenChatIds, HIDDEN_CHATS_CHANGED } from '../util/sendogramHiddenChats';
import useSelector from './data/useSelector';

import type { GlobalState } from '../global/types';

const selectAccount = (global: GlobalState) => global.currentUserId;

export default function useHiddenChatIds() {
  const accountId = useSelector(selectAccount);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    window.addEventListener(HIDDEN_CHATS_CHANGED, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(HIDDEN_CHATS_CHANGED, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return useMemo(() => new Set(getHiddenChatIds(accountId)), [accountId, version]);
}
