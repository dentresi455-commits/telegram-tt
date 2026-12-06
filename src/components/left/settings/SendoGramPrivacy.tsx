import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { PrivacyKey } from '../../../util/sendogramPrivacy';
import {
  getPrivacyOptions, PRIVACY_CHANGED_EVENT, privacyEnabled, savePrivacyOption,
} from '../../../util/sendogramPrivacy';

import useHistoryBack from '../../../hooks/useHistoryBack';

import Island, { IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import Switch from '../../gili/primitives/Switch';

const OPTIONS = [
  { key: 'ghost' as PrivacyKey, icon: 'eye-crossed' as const, color: 'purple' as const, label: 'Ghost Mode — Ko‘rinmas rejim' },
  { key: 'keepDeleted' as PrivacyKey, icon: 'delete' as const, color: 'red' as const, label: 'O‘chirilgan xabarlar tarixi' },
  { key: 'keepEdited' as PrivacyKey, icon: 'edit' as const, color: 'orange' as const, label: 'Tahrirlangan xabarlar tarixi' },
  { key: 'hideOnline' as PrivacyKey, icon: 'user-online' as const, color: 'green' as const, label: 'Onlayn holatini yashirish' },
  { key: 'hideTyping' as PrivacyKey, icon: 'message' as const, color: 'blue' as const, label: 'Yozayotganlikni yashirish' },
  { key: 'hideRead' as PrivacyKey, icon: 'message-read' as const, color: 'gray' as const, label: 'O‘qilganlikni yashirish' },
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
      <IslandTitle>Maxfiylik</IslandTitle>
      <Island>
        {OPTIONS.map(({ key, label, icon, color }) => {
          const isGhostOption = key === 'hideOnline' || key === 'hideTyping' || key === 'hideRead';
          const checked = Boolean(options[key] || (options.ghost && isGhostOption));
          const disabled = Boolean(options.ghost && isGhostOption);
          return (
            <Row
              key={key}
              before={<RowIcon name={icon} color={color} />}
              title={label}
              dividerInset={RowDividerInset.IconCompact}
              disabled={disabled}
              after={<Switch checked={checked} disabled={disabled} nonInteractive aria-label={label} />}
              onClick={() => change(key, !checked)}
            />
          );
        })}
      </Island>
      <p className="settings-item-description" dir="auto">
        Ko‘rinmas rejim uchta holatni boshqaradi. Server yoki boshqa qurilmalar onlayn holatini ko‘rsatishi mumkin.
        O‘chirilgan xabarlar tarixi har bir akkaunt uchun alohida yoqiladi. Faqat ilova oldindan qabul qilgan oddiy matnlar saqlanishi mumkin. O‘chirilgan xabarlar tarixi o‘chirilsa, yangi xabarlar saqlanmaydi, avval saqlanganlari chatda qoladi.
        Oddiy matnlar qurilmada son cheklovisiz saqlanadi. Xotira to‘lsa yoki brauzer ma’lumotlari tozalansa, tarix yo‘qolishi mumkin.
      </p>
    </>
  );
};

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

type StateProps = {
  currentUserId?: string;
};

const SendoGramSettings = ({ isActive, onReset, currentUserId }: OwnProps & StateProps) => {
  useHistoryBack({ isActive, onBack: onReset });

  return (
    <div className="settings-content custom-scroll" data-testid="sendogram-settings-content">
      {currentUserId && <SendoGramPrivacy key={currentUserId} accountId={currentUserId} />}
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): StateProps => ({ currentUserId: global.currentUserId }),
)(SendoGramSettings));
