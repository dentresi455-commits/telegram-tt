import { memo, useEffect, useState } from '../../lib/teact/teact';

import Button from '../ui/Button';
import Modal from '../ui/Modal';

const ENDPOINT = '/api/sendogram-stats';
const STORAGE_PREFIX = 'sendogram-stats-v1:';
const LIVE_HOSTS = new Set(['sendogram-app.vercel.app', 'owpengram-client.vercel.app']);

type OwnProps = {
  accountId: string;
  shouldPrompt: boolean;
};

function readChoice(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveChoice(key: string, choice: string) {
  try {
    localStorage.setItem(key, choice);
  } catch {
    // Registration is still deduplicated on the server.
  }
}

async function hashAccount(accountId: string) {
  if (!/^[1-9]\d{0,19}$/.test(accountId)) return undefined;
  if (!window.crypto?.subtle) return undefined;
  const input = new TextEncoder().encode(`sendogram-account-v1:${accountId}`);
  const bytes = new Uint8Array(await window.crypto.subtle.digest('SHA-256', input));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const SendoGramStatsConsent = ({ accountId, shouldPrompt }: OwnProps) => {
  const [accountHash, setAccountHash] = useState<string | undefined>(undefined);
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!LIVE_HOSTS.has(window.location.hostname)) return undefined;
    let canceled = false;
    void hashAccount(accountId).then((hash) => {
      if (!hash || canceled) return;
      const choice = readChoice(STORAGE_PREFIX + hash);
      setAccountHash(hash);
      setIsRegistered(choice === 'registered');
      if (!choice && shouldPrompt) setIsOpen(true);
    }).catch(() => undefined);
    return () => { canceled = true; };
  }, [accountId, shouldPrompt]);

  useEffect(() => {
    const open = () => {
      if (!accountHash) return;
      setError('');
      setIsOpen(true);
    };
    window.addEventListener('sendogram-stats-consent-open', open);
    return () => window.removeEventListener('sendogram-stats-consent-open', open);
  }, [accountHash]);

  function handleClose() {
    if (isBusy) return;
    if (accountHash && !isRegistered) saveChoice(STORAGE_PREFIX + accountHash, 'declined');
    setIsOpen(false);
    setError('');
  }

  async function register() {
    if (!accountHash || isBusy || isRegistered) return;
    setIsBusy(true);
    setError('');
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountHash, consent: true }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error('Registration failed');
      saveChoice(STORAGE_PREFIX + accountHash, 'registered');
      setIsRegistered(true);
      setIsOpen(false);
      window.dispatchEvent(new Event('sendogram-stats-updated'));
    } catch {
      setError('Ulanishda xatolik. Keyinroq qayta urinib ko‘ring.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <Modal isOpen={isOpen} isSlim title="SendoGram statistikasi" onClose={handleClose}>
      {isRegistered ? (
        <>
          <p>Bu akkaunt statistikaga allaqachon qo‘shilgan.</p>
          <Button isText fluid onClick={handleClose}>Yopish</Button>
        </>
      ) : (
        <>
          <p>
            Akkauntingiz umumiy hisoblagichga bir marta qo‘shilishini xohlaysizmi?
            Server faqat akkauntingizdan hosil qilingan xeshni saqlaydi. Telefon raqami,
            ism, xabarlar, kirish kodlari va seans ma’lumotlari yuborilmaydi.
          </p>
          <p>Ishtirok ixtiyoriy; rad etish ilovadan foydalanishni cheklamaydi.</p>
          {error && <p role="alert">{error}</p>}
          <div className="dialog-buttons mt-2">
            <Button isText isLoading={isBusy} disabled={isBusy} onClick={register}>Roziman</Button>
            <Button isText disabled={isBusy} onClick={handleClose}>Qo‘shilmaslik</Button>
          </div>
        </>
      )}
    </Modal>
  );
};

export default memo(SendoGramStatsConsent);
