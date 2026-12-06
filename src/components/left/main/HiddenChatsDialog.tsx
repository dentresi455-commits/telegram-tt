import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import { selectCurrentMessageList, selectTabState } from '../../../global/selectors';
import { changeHiddenChatWithPushRules } from '../../../util/pushNotifications';
import {
  canOpenHiddenChat, createHiddenPin, getHiddenChatIds, getPermittedHiddenChat, hasHiddenPin, HIDDEN_CHATS_REQUEST,
  isHiddenChat, isHiddenVaultUnlocked, lockHiddenChats, permitHiddenChat, unlockHiddenChats,
} from '../../../util/sendogramHiddenChats';

import useSelector from '../../../hooks/data/useSelector';

import Island from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import Button from '../../ui/Button';
import Modal from '../../ui/Modal';

type Request = { accountId: string; chatId?: string };

function HiddenChatsDialog({ accountId }: { accountId: string }) {
  const { openChat, closeForumPanel, closeCommunityPanel, closeQuickPreview } = getActions();
  const currentChatId = useSelector(selectCurrentChatId);
  const isScreenLocked = useSelector(selectLocked);
  const [request, setRequest] = useState<Request>();
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  function resetDialog() {
    setRequest(undefined);
    setPin('');
    setConfirmation('');
    setIsUnlocked(false);
    setIsBusy(false);
    setError('');
    setHiddenIds([]);
  }

  function closeProtectedChat() {
    const global = getGlobal();
    const id = selectCurrentMessageList(global)?.chatId;
    closeQuickPreview();
    if (isHiddenChat(accountId, id)) {
      openChat({ id: undefined, shouldReplaceHistory: true });
      closeForumPanel();
      closeCommunityPanel();
    }
  }

  function handleClose() {
    lockHiddenChats();
    closeProtectedChat();
    resetDialog();
  }

  useEffect(() => {
    function onRequest(event: Event) {
      const detail = (event as CustomEvent<Request>).detail;
      if (!detail || detail.accountId !== accountId || getGlobal().passcode.isScreenLocked) return;
      handleClose();
      setRequest(detail);
    }
    function onVisibility() {
      if (document.hidden) handleClose();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === 'sendogram:hidden-chats:v1:' + accountId) handleClose();
    }
    window.addEventListener(HIDDEN_CHATS_REQUEST, onRequest);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', handleClose);
    window.addEventListener('storage', onStorage);
    return () => {
      lockHiddenChats();
      window.removeEventListener(HIDDEN_CHATS_REQUEST, onRequest);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', handleClose);
      window.removeEventListener('storage', onStorage);
    };
  }, [accountId]);

  useEffect(() => {
    if (isScreenLocked) handleClose();
    else if (currentChatId && !canOpenHiddenChat(accountId, currentChatId)) handleClose();
    else if (getPermittedHiddenChat(accountId) && getPermittedHiddenChat(accountId) !== currentChatId) {
      lockHiddenChats();
    }
  }, [accountId, currentChatId, isScreenLocked]);

  async function submitPin() {
    if (!request || isBusy) return;
    setIsBusy(true);
    setError('');
    try {
      const status = hasHiddenPin(accountId)
        ? await unlockHiddenChats(accountId, pin)
        : await createHiddenPin(accountId, pin, confirmation) ? 'ok' : 'invalid';
      if (status !== 'ok') {
        setError(status === 'blocked' ? 'Urinishlar cheklangan. Keyinroq urinib ko‘ring.' : 'PIN-kodni tekshiring.');
        return;
      }
      if (!isHiddenVaultUnlocked(accountId)) return;
      setPin('');
      setConfirmation('');
      if (request.chatId) {
        const global = getGlobal();
        if (selectTabState(global).richMediaUploadBlockingCount) {
          setError('Yuklash tugagach qayta urinib ko‘ring.');
          lockHiddenChats();
          return;
        }
        const id = request.chatId;
        if (selectCurrentMessageList(global)?.chatId === id) {
          openChat({ id: undefined, shouldReplaceHistory: true });
        }
        if (!await changeHiddenChatWithPushRules(accountId, id, true)) {
          setError('Chatni yashirib bo‘lmadi.');
          return;
        }
        handleClose();
        return;
      }
      setHiddenIds(getHiddenChatIds(accountId));
      setIsUnlocked(true);
    } catch {
      setError('Mahalliy himoya sozlamalarini ochib bo‘lmadi.');
    } finally {
      setIsBusy(false);
    }
  }

  function openHidden(id: string) {
    if (!permitHiddenChat(accountId, id)) return;
    openChat({ id, shouldReplaceHistory: true });
    resetDialog();
  }

  async function restoreHidden(id: string) {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (await changeHiddenChatWithPushRules(accountId, id, false)) setHiddenIds(getHiddenChatIds(accountId));
    } catch {
      setError('Chatni qaytarib bo‘lmadi.');
    } finally {
      setIsBusy(false);
    }
  }

  if (!request) return undefined;
  const isSetup = !hasHiddenPin(accountId);
  return (
    <Modal isOpen title={isUnlocked ? 'Yashirin chatlar' : isSetup ? 'Maxsus PIN-kod' : 'PIN-kod'} onClose={handleClose}
      hasCloseButton noFreezeOnClose>
      {isUnlocked && isHiddenVaultUnlocked(accountId) ? (
        <>
          {hiddenIds.length ? (
            <Island>
              {hiddenIds.map((id) => {
                const { chats, users } = getGlobal();
                const user = users.byId[id];
                const title = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || chats.byId[id]?.title || 'Chat';
                return (
                  <div key={id}>
                    <Row before={<RowIcon name="lock-filled" color="purple" />} title={title}
                      dividerInset={RowDividerInset.IconCompact} onClick={() => openHidden(id)} />
                    <Button fluid color="translucent" size="smaller" disabled={isBusy} onClick={() => void restoreHidden(id)}>Yashirishni bekor qilish</Button>
                  </div>
                );
              })}
            </Island>
          ) : <p>Yashirin chatlar yo‘q.</p>}
          <Button fluid onClick={handleClose}>Qulflash</Button>
        </>
      ) : (
        <>
          <p>{isSetup
            ? '6 raqamli PIN-kod yarating. Keyin qidiruv belgisiga ketma-ket uch marta bosib, PIN orqali kiring.'
            : 'Davom etish uchun maxsus PIN-kodni kiriting.'}</p>
          <p className="settings-item-description">PIN faqat ushbu qurilmada ishlaydi. Telegram xabarlari alohida shifrlanmaydi. Manzili aniqlanmaydigan fon bildirishnomalari ham vaqtincha yashirilishi mumkin.</p>
          <input className="form-control" type="password" inputMode="numeric" autoComplete="off"
            aria-label="PIN-kod" placeholder="PIN-kod" maxLength={6} value={pin} disabled={isBusy}
            onInput={(event: React.ChangeEvent<HTMLInputElement>) => setPin(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))} />
          {isSetup && (
            <input className="form-control" type="password" inputMode="numeric" autoComplete="off"
              aria-label="PIN-kodni tasdiqlash" placeholder="PIN-kodni tasdiqlang" maxLength={6}
              value={confirmation} disabled={isBusy}
              onInput={(event: React.ChangeEvent<HTMLInputElement>) => setConfirmation(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))} />
          )}
          <Button fluid isLoading={isBusy} disabled={pin.length !== 6 || (isSetup && confirmation.length !== 6)}
            onClick={() => void submitPin()}>{isSetup ? 'Tasdiqlash' : 'Ochish'}</Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}

function selectCurrentChatId(global: ReturnType<typeof getGlobal>) {
  return selectCurrentMessageList(global)?.chatId;
}
function selectLocked(global: ReturnType<typeof getGlobal>) {
  return global.passcode.isScreenLocked;
}

export default memo(HiddenChatsDialog);
