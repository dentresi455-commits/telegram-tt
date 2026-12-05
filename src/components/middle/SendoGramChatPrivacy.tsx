import { memo, useEffect, useState } from '../../lib/teact/teact';
import { withGlobal } from '../../global';

import { getPrivacyOptions, PRIVACY_CHANGED_EVENT } from '../../util/sendogramPrivacy';

import SendoGramPrivacy from '../left/settings/SendoGramPrivacy';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

type OwnProps = { chatId: string };
type StateProps = { accountId?: string };

const SendoGramChatPrivacy = ({ accountId, chatId }: OwnProps & StateProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState(() => getPrivacyOptions(accountId));
  useEffect(() => {
    const refresh = () => setOptions(getPrivacyOptions(accountId));
    refresh();
    window.addEventListener(PRIVACY_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PRIVACY_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [accountId]);
  if (!accountId) return undefined;

  return (
    <>
      <Button
        round
        size="smaller"
        color="translucent"
        iconName="lock-filled"
        className={Object.values(options).some(Boolean) ? 'active' : undefined}
        ariaLabel="SendoGram maxfiylik va xabarlar tarixi"
        onClick={() => setIsOpen(true)}
      />
      <Modal isOpen={isOpen} title="SendoGram maxfiylik" hasCloseButton onClose={() => setIsOpen(false)}>
        <SendoGramPrivacy key={`${accountId}:${chatId}`} accountId={accountId} chatId={chatId} />
      </Modal>
    </>
  );
};

export default memo(withGlobal<OwnProps>((global): Complete<StateProps> => ({
  accountId: global.currentUserId,
}))(SendoGramChatPrivacy));
