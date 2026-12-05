import { useMemo } from '../lib/teact/teact';
import { getActions, getGlobal } from '../global';

import type { ApiSendMessageAction } from '../api/types';
import type { ThreadId } from '../types';

import { SEND_MESSAGE_ACTION_INTERVAL } from '../config';
import { throttle } from '../util/schedulers';
import { privacyEnabled } from '../util/sendogramPrivacy';

const useSendMessageAction = (chatId?: string, threadId?: ThreadId) => {
  return useMemo(() => {
    return throttle((action: ApiSendMessageAction) => {
      if (!chatId || !threadId) return;
      if (action.type !== 'cancel' && action.type !== 'stopDraft'
        && privacyEnabled(getGlobal().currentUserId, 'hideTyping')) return;
      getActions().sendMessageAction({ chatId, threadId, action });
    }, SEND_MESSAGE_ACTION_INTERVAL);
  }, [chatId, threadId]);
};

export default useSendMessageAction;
