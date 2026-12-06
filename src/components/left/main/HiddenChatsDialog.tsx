import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import { selectCurrentMessageList, selectTabState } from '../../../global/selectors';
import { changeHiddenChatWithPushRules } from '../../../util/pushNotifications';
import {
  canOpenHiddenChat, createHiddenPin, getHiddenChatIds, getPermittedHiddenChat, hasHiddenPin, HIDDEN_CHATS_REQUEST,
  isHiddenChat, isHiddenVaultUnlocked, lockHiddenChats, permitHiddenChat, unlockHiddenChats,
} from '../../../util/sendogramHiddenChats';

import useSelector from '../../../hooks/data/useSelector';
import useHistoryBack from '../../../hooks/useHistoryBack';
import Icon from '../../common/icons/Icon';
import Button from '../../ui/Button';
import Chat from './Chat';
import { ChatAnimationTypes } from './hooks';

import './HiddenChatsDialog.scss';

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
  const isPageOpen = Boolean(request) && !isScreenLocked;
  const showChats = isPageOpen && isUnlocked && isHiddenVaultUnlocked(accountId);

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

  useHistoryBack({ isActive: isPageOpen, onBack: handleClose });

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
    if (isBusy || !permitHiddenChat(accountId, id)) return;
    openChat({ id, shouldReplaceHistory: true });
    resetDialog();
  }

  async function restoreHidden(id: string) {
    if (isBusy || !isHiddenVaultUnlocked(accountId)) return;
    setIsBusy(true);
    try {
      if (await changeHiddenChatWithPushRules(accountId, id, false)) {
        if (isHiddenVaultUnlocked(accountId)) setHiddenIds(getHiddenChatIds(accountId));
      } else {
        setError('Chatni qaytarib bo‘lmadi.');
      }
    } catch {
      setError('Chatni qaytarib bo‘lmadi.');
    } finally {
      setIsBusy(false);
    }
  }

  if (!isPageOpen || !request) return undefined;
  const isSetup = !hasHiddenPin(accountId);
  return (
    <section className="HiddenChatsPage" data-testid="hidden-chats-page" aria-label={showChats ? 'Yashirin chatlar' : 'PIN-kod'}>
      <header className="left-header hidden-chats-header">
        <button type="button" className="hidden-chats-nav hidden-chats-back" onClick={handleClose} aria-label="Orqaga">
          <Icon name="arrow-left" />
          <span>Orqaga</span>
        </button>
        <h3>{showChats ? 'Yashirin chatlar' : isSetup ? 'Maxsus PIN-kod' : 'PIN-kod'}</h3>
        {showChats ? (
          <button type="button" className="hidden-chats-nav hidden-chats-lock" onClick={handleClose}>Qulflash</button>
        ) : (
          <span className="hidden-chats-nav-placeholder" />
        )}
      </header>
      {showChats ? (
        <div className="hidden-chats-list custom-scroll" data-testid="hidden-chats-list">
          {hiddenIds.length ? hiddenIds.map((id) => (
            <Chat
              key={id}
              chatId={id}
              isHiddenList
              animationType={ChatAnimationTypes.None}
              orderDiff={0}
              shiftDiff={0}
              onOpenHidden={openHidden}
              onRestoreHidden={restoreHidden}
            />
          )) : (
            <div className="hidden-chats-empty">Yashirin chatlar yo‘q</div>
          )}
          {error && <p className="hidden-chats-error" role="alert">{error}</p>}
        </div>
      ) : (
        <div className="hidden-chats-pin custom-scroll">
          <div className="hidden-chats-pin-content">
            <div className="hidden-chats-lock-symbol"><Icon name="lock-filled" /></div>
            <h2>{isSetup ? 'PIN-kod yarating' : 'PIN-kodni kiriting'}</h2>
            <p>{isSetup
              ? '6 raqamli PIN-kod yarating. Keyin qidiruv belgisiga uch marta bosib, PIN orqali kiring.'
              : 'Yashirin chatlarga kirish uchun 6 raqamli PIN-kodni kiriting.'}</p>
            <form onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              if (pin.length === 6 && (!isSetup || confirmation.length === 6)) void submitPin();
            }}>
              <label className="hidden-chats-pin-label">
                <span>PIN-kod</span>
                <input type="password" inputMode="numeric" autoComplete="off"
                  aria-label="PIN-kod" placeholder="○ ○ ○ ○ ○ ○" maxLength={6} value={pin} disabled={isBusy}
                  onInput={(event: React.ChangeEvent<HTMLInputElement>) => setPin(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
              {isSetup && (
                <label className="hidden-chats-pin-label">
                  <span>PIN-kodni tasdiqlang</span>
                  <input type="password" inputMode="numeric" autoComplete="off" aria-label="PIN-kodni tasdiqlash"
                    placeholder="○ ○ ○ ○ ○ ○" maxLength={6} value={confirmation} disabled={isBusy}
                    onInput={(event: React.ChangeEvent<HTMLInputElement>) => setConfirmation(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </label>
              )}
              {error && <p className="hidden-chats-error" role="alert">{error}</p>}
              <Button type="submit" fluid noForcedUpperCase isLoading={isBusy}
                disabled={pin.length !== 6 || (isSetup && confirmation.length !== 6)}
              >
                {isSetup ? 'Tasdiqlash' : 'Ochish'}
              </Button>
            </form>
            {isSetup && (
              <p className="hidden-chats-hint">PIN faqat ushbu qurilmada ishlaydi. Xabarlar alohida shifrlanmaydi.
                Manzili aniqlanmaydigan fon bildirishnomalari ham yashirilishi mumkin.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function selectCurrentChatId(global: ReturnType<typeof getGlobal>) {
  return selectCurrentMessageList(global)?.chatId;
}
function selectLocked(global: ReturnType<typeof getGlobal>) {
  return global.passcode.isScreenLocked;
}

export default memo(HiddenChatsDialog);
