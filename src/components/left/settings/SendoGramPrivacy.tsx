import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { PrivacyKey } from '../../../util/sendogramPrivacy';
import {
  getPrivacyOptions, PRIVACY_CHANGED_EVENT, privacyEnabled, savePrivacyOption,
} from '../../../util/sendogramPrivacy';

import Island, { IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset } from '../../gili/layout/Row';
import Switch from '../../gili/primitives/Switch';

const OPTIONS: { key: PrivacyKey; label: string }[] = [
  { key: 'ghost', label: 'Ghost Mode — Ko‘rinmas rejim' },
  { key: 'keepDeleted', label: 'O‘chirilgan xabarlar tarixi' },
  { key: 'keepEdited', label: 'Tahrirlangan xabarlar tarixi' },
  { key: 'hideOnline', label: 'Onlayn holatini yashirish' },
  { key: 'hideTyping', label: 'Yozayotganlikni yashirish' },
  { key: 'hideRead', label: 'O‘qilganlikni yashirish' },
];

const SendoGramPrivacy = ({ accountId }: { accountId: string; chatId?: string }) => {
  const [options, setOptions] = useState(() => getPrivacyOptions(accountId));

  useEffect(() => {
    const refresh = () => {
      setOptions(getPrivacyOptions(accountId));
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
          const checked = Boolean(options[key] || (options.ghost && isGhostOption));
          const disabled = Boolean(options.ghost && isGhostOption);
          return (
            <Row
              key={key}
              title={label}
              dividerInset={RowDividerInset.Edge}
              disabled={disabled}
              after={<Switch checked={checked} disabled={disabled} nonInteractive aria-label={label} />}
              onClick={() => change(key, !checked)}
            />
          );
        })}
      </Island>
      <p className="settings-item-description" dir="auto">
        Ko‘rinmas rejim uchta holatni boshqaradi. Server yoki boshqa qurilmalar onlayn holatini ko‘rsatishi mumkin.
        Tarix faqat sessiyadagi oddiy matnlar uchun saqlanadi.
      </p>
    </>
  );
};

export default memo(SendoGramPrivacy);
