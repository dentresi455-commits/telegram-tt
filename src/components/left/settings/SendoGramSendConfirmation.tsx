import { memo, useEffect, useState } from '../../../lib/teact/teact';

import {
  isSendConfirmationEnabled, SEND_CONFIRMATION_CHANGED_EVENT, setSendConfirmationEnabled,
} from '../../../util/sendogramSendConfirmation';

import useLang from '../../../hooks/useLang';

import Island, { IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import Switch from '../../gili/primitives/Switch';

const SendoGramSendConfirmation = ({ accountId }: { accountId: string }) => {
  const lang = useLang();
  const isUzbek = lang.rawCode?.startsWith('uz');
  const title = isUzbek ? 'Yuborishni tasdiqlash' : 'Confirm before sending';
  const [enabled, setEnabled] = useState(() => isSendConfirmationEnabled(accountId));

  useEffect(() => {
    const refresh = () => setEnabled(isSendConfirmationEnabled(accountId));
    refresh();
    window.addEventListener(SEND_CONFIRMATION_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(SEND_CONFIRMATION_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [accountId]);

  return (
    <>
      <IslandTitle>{isUzbek ? 'SendoGram — Chatlar' : 'SendoGram — Chats'}</IslandTitle>
      <Island>
        <Row
          before={<RowIcon name="message" color="blue" />}
          title={title}
          subtitle={isUzbek ? 'Oddiy matnli xabarlar uchun' : 'For regular text messages'}
          dividerInset={RowDividerInset.IconCompact}
          after={<Switch checked={enabled} nonInteractive aria-label={title} />}
          onClick={() => setEnabled(setSendConfirmationEnabled(accountId, !enabled))}
          testId="sendogram-confirm-send"
        />
      </Island>
    </>
  );
};

export default memo(SendoGramSendConfirmation);
