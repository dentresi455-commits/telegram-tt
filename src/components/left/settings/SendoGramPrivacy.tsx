import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { PrivacyKey } from '../../../util/sendogramPrivacy';
import {
  clearPrivacyHistory, getPrivacyHistory, getPrivacyOptions, PRIVACY_CHANGED_EVENT, privacyEnabled, savePrivacyOption,
} from '../../../util/sendogramPrivacy';

import Island, { IslandTitle } from '../../gili/layout/Island';
import Button from '../../ui/Button';
import Checkbox from '../../ui/Checkbox';

const OPTIONS: { key: PrivacyKey; label: string }[] = [
  { key: 'ghost', label: 'Ghost Mode — Ko‘rinmas rejim' },
  { key: 'keepDeleted', label: 'O‘chirilgan xabarlar tarixi' },
  { key: 'keepEdited', label: 'Tahrirlangan xabarlar tarixi' },
  { key: 'hideOnline', label: 'Onlayn holatini yashirish' },
  { key: 'hideTyping', label: 'Yozayotganlikni yashirish' },
  { key: 'hideRead', label: 'O‘qilganlikni yashirish' },
];

const SendoGramPrivacy = ({ accountId, chatId }: { accountId: string; chatId?: string }) => {
  const [options, setOptions] = useState(() => getPrivacyOptions(accountId));
  const [history, setHistory] = useState(() => getPrivacyHistory(accountId));

  useEffect(() => {
    const refresh = () => {
      setOptions(getPrivacyOptions(accountId));
      setHistory(getPrivacyHistory(accountId));
    };
    refresh();
    window.addEventListener(PRIVACY_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PRIVACY_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [accountId]);

  function change(key: PrivacyKey, value: boolean) {
    const wasHidden = privacyEnabled(accountId, 'hideOnline');
    setOptions(savePrivacyOption(accountId, key, value));
    const hidden = privacyEnabled(accountId, 'hideOnline');
    if (wasHidden !== hidden) getActions().updateIsOnline({ isOnline: !hidden });
  }

  return (
    <>
      <IslandTitle>SendoGram — Maxfiylik</IslandTitle>
      <Island>
        {OPTIONS.map(({ key, label }) => {
          const isGhostOption = key === 'hideOnline' || key === 'hideTyping' || key === 'hideRead';
          return (
            <Checkbox
              key={key}
              label={label}
              checked={Boolean(options[key] || (options.ghost && isGhostOption))}
              disabled={options.ghost && isGhostOption}
              onCheck={(value) => change(key, value)}
            />
          );
        })}
        <p className="settings-item-description" dir="auto">
          Ghost Mode onlayn, yozish va o‘qish indikatorlarini boshqaradi. Tarix tugmalari alohida yoqiladi.
          Xabar yuborilganda Telegram serveri yoki boshqa qurilmalar onlayn holatini ko‘rsatishi mumkin.
        </p>
      </Island>
      <IslandTitle>{chatId ? 'Ushbu chat tarixi' : 'Barcha chatlar tarixi'}</IslandTitle>
      <Island>
        <p className="settings-item-description" dir="auto">
          Faqat shu sessiyada ko‘rilgan oddiy matnlar saqlanadi. Bir martalik va himoyalangan xabarlar saqlanmaydi.
          Eng so‘nggi 100 ta yozuv. Brauzer sessiyasi tugaganda tarix yo‘qolishi mumkin.
        </p>
        <Button onClick={() => clearPrivacyHistory(accountId)}>Barcha tarixni tozalash</Button>
        {!history.some((item) => !chatId || item.chatId === chatId) && (
          <p className="settings-item-description">Hozircha saqlangan yozuv yo‘q.</p>
        )}
        {history.filter((item) => !chatId || item.chatId === chatId).map((item, index) => (
          <div key={`${item.chatId}:${item.messageId}:${item.kind}:${item.time}:${index}`}
            className="settings-item-description" dir="auto">
            <strong>{item.kind === 'deleted' ? 'O‘chirilgan' : 'Tahrirlangan'}</strong>
            {' · '}{new Date(item.time).toLocaleString()}{' · Chat '}{item.chatId}
            <p>{item.text}</p>
          </div>
        ))}
      </Island>
    </>
  );
};

export default memo(SendoGramPrivacy);
