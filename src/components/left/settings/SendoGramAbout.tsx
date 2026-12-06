import { memo, useState } from '../../../lib/teact/teact';

import useHistoryBack from '../../../hooks/useHistoryBack';

import Island, { IslandDescription, IslandTitle, IslandText } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';

import styles from './SendoGramAbout.module.scss';

const SHARE_URL = 'https://sendogram-app.vercel.app/';
const BUILD_ID = import.meta.env.TG_SENDOGRAM_BUILD as string | undefined;

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

const SendoGramAbout = ({ isActive, onReset }: OwnProps) => {
  const [shareStatus, setShareStatus] = useState('');

  useHistoryBack({ isActive, onBack: onReset });

  async function handleShare() {
    setShareStatus('');
    if (navigator.share) {
      try {
        await navigator.share({ title: 'SendoGram', text: 'SendoGram — Telegram uchun muqobil mijoz dasturi.', url: SHARE_URL });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setShareStatus('Havola nusxalandi.');
    } catch {
      setShareStatus('Quyidagi havolani nusxalashingiz yoki ochishingiz mumkin.');
    }
  }

  return (
    <div className="settings-content custom-scroll" data-testid="sendogram-about">
      <div className={styles.content}>
        <div className={styles.hero}>
          <img className={styles.logo} src="./sendogram-icon.webp" alt="SendoGram" width={88} height={88} />
          <h2>SendoGram</h2>
          <p>Telegram uchun muqobil mijoz dasturi</p>
          <span className={styles.version}>Versiya {APP_VERSION}{BUILD_ID ? ` · ${BUILD_ID}` : ''}</span>
        </div>
        <IslandTitle>Dastur haqida</IslandTitle>
        <Island>
          <IslandText>
            SendoGram — zamonaviy dizayn, qulay muloqot va kengaytirilgan imkoniyatlarni
            birlashtirgan mustaqil Telegram mijoz dasturi.
          </IslandText>
          <Row
            before={<RowIcon name="settings-filled" color="blue" />}
            title="Yaratilgan yil"
            after="2026"
            dividerInset={RowDividerInset.IconCompact}
            isStatic
          />
          <Row
            before={<RowIcon name="web-filled" color="green" />}
            title="O‘zbekistonda yaratilgan 🇺🇿"
            dividerInset={RowDividerInset.IconCompact}
            isStatic
          />
        </Island>
        <IslandTitle>Asoschi va yaratuvchi</IslandTitle>
        <Island className={styles.founder}>
          <div className={styles.avatarRing}><div className={styles.avatar}>SO</div></div>
          <h3>Ochilov Sultonbek Baxromjon o‘g‘li</h3>
          <p>SendoGram loyihasi asoschisi va yaratuvchisi</p>
          <span className={styles.founderBadge}>✦ FOUNDER</span>
        </Island>
        <Island>
          <Row
            before={<RowIcon name="web-filled" color="blue" />}
            title="Ilovani do‘stlarga ulashish"
            dividerInset={RowDividerInset.IconCompact}
            onClick={handleShare}
            testId="sendogram-about-share"
          />
          <div className={styles.shareLink}><a href={SHARE_URL}>{SHARE_URL}</a></div>
          {shareStatus && <IslandDescription role="status">{shareStatus}</IslandDescription>}
        </Island>
        <div className={styles.footer}>
          <div>© 2026 SendoGram</div>
          <div>Telegram’ning rasmiy ilovasi emas.</div>
          <div>Asosiy ochiq kod o‘z litsenziyasi bilan himoyalangan.</div>
        </div>
      </div>
    </div>
  );
};

export default memo(SendoGramAbout);
