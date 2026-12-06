import { memo, useEffect, useRef, useState } from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import type { ApiMessage } from '../../../api/types';
import type { TabState } from '../../../global/types';

import { callApi } from '../../../api/gramjs';
import { MAX_INT_32 } from '../../../config';

import { isOwnMessage } from '../../../global/helpers';
import { selectChat, selectTheme } from '../../../global/selectors';
import buildClassName from '../../../util/buildClassName';

import useCurrentOrPrev from '../../../hooks/useCurrentOrPrev';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';
import useShowTransitionDeprecated from '../../../hooks/useShowTransitionDeprecated';

import Audio from '../../common/Audio';
import RoundVideo from '../../middle/message/RoundVideo';
import Button from '../../ui/Button';

import styles from './OneTimeMediaModal.module.scss';

export type OwnProps = {
  modal: TabState['oneTimeMediaModal'];
};

// Private photos/videos never enter the shared media loader or viewer.
const DisappearingMediaView = ({ message }: { message: ApiMessage }) => {
  const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>();
  const activeUrl = useRef<string>();
  const lang = useLang();

  const handleClose = useLastCallback(() => {
    if (activeUrl.current) {
      URL.revokeObjectURL(activeUrl.current);
      activeUrl.current = undefined;
    }
    setMediaUrl(undefined);
    getActions().closeOneTimeMediaModal();
  });

  useEffect(() => {
    let disposed = false;
    let timer: number | undefined;
    const accountId = getGlobal().currentUserId;
    const chat = selectChat(getGlobal(), message.chatId);

    if (!chat || document.visibilityState !== 'visible') {
      handleClose();
      return undefined;
    }

    const close = () => {
      disposed = true;
      handleClose();
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('pagehide', close);

    void (async () => {
      try {
        const media = await callApi('openDisappearingMedia', { chat, messageId: message.id });
        if (disposed) return;
        if (!media?.blob) {
          setFailed(true);
          return;
        }
        if (getGlobal().currentUserId !== accountId || document.visibilityState !== 'visible') {
          close();
          return;
        }
        if (media.ttlSeconds !== MAX_INT_32) {
          const remaining = media.openedAt + media.ttlSeconds * 1000 - Date.now();
          if (remaining <= 0) {
            close();
            return;
          }
          timer = window.setTimeout(close, Math.min(remaining, MAX_INT_32));
        }
        activeUrl.current = URL.createObjectURL(media.blob);
        setMediaUrl(activeUrl.current);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
      if (activeUrl.current) {
        URL.revokeObjectURL(activeUrl.current);
        activeUrl.current = undefined;
      }
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pagehide', close);
    };
  }, [message.chatId, message.id]);

  const isVideo = message.content.disappearingMedia?.type === 'video';
  const handleVideoClick = useLastCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  });

  return (
    <div className={buildClassName(styles.root, styles.privateRoot)} onContextMenu={(event) => event.preventDefault()}>
      {mediaUrl ? isVideo ? (
        <video
          ref={videoRef}
          className={styles.disappearingMedia}
          src={mediaUrl}
          autoPlay
          playsInline
          disablePictureInPicture
          controls={false}
          onClick={handleVideoClick}
          onEnded={handleClose}
          onError={handleClose}
        />
      ) : (
        <img className={styles.disappearingMedia} src={mediaUrl} alt="" draggable={false} onError={handleClose} />
      ) : (
        <span className={styles.privateStatus}>
          {failed ? 'Media ochilmadi. Agar yangi rasm bo‘lsa, Telegram mobil ilovasida tekshiring.' : 'Yuklanmoqda…'}
        </span>
      )}
      <div className={styles.footer}>
        <Button faded onClick={handleClose} pill size="smaller" color="secondary" className={styles.closeBtn}>
          {lang('Close')}
        </Button>
      </div>
    </div>
  );
};

const OneTimeMediaModal = ({
  modal,
}: OwnProps) => {
  const {
    closeOneTimeMediaModal,
  } = getActions();

  const lang = useLang();
  const message = useCurrentOrPrev(modal?.message, true);

  const {
    shouldRender,
    transitionClassNames,
  } = useShowTransitionDeprecated(Boolean(modal));

  const handlePlayVoice = useLastCallback(() => {
    return undefined;
  });

  const handleClose = useLastCallback(() => {
    closeOneTimeMediaModal();
  });

  if (!shouldRender || !message) {
    return undefined;
  }

  // Never retain private media through a closing transition.
  if (message.content.disappearingMedia) {
    if (message.content.disappearingMedia.type === 'photo') return undefined;
    return modal ? <DisappearingMediaView key={`${message.chatId}:${message.id}`} message={message} /> : undefined;
  }

  const isOwn = isOwnMessage(message);
  const theme = selectTheme(getGlobal());
  const closeBtnTitle = isOwn ? lang('Close') : lang('ChatVoiceSingleDeleteAndClose');

  function renderMedia() {
    if (!message?.content) {
      return undefined;
    }
    const { voice, video } = message.content;
    if (voice) {
      return (
        <Audio
          className={styles.voice}
          theme={theme}
          message={message}
          variant="oneTimeModal"
          autoPlay
          onPlay={handlePlayVoice}
          onPause={handleClose}
        />
      );
    } else if (video?.isRound) {
      return (
        <RoundVideo
          className={styles.video}
          message={message}
          origin="oneTimeModal"
          onStop={handleClose}
        />
      );
    }
    return undefined;
  }

  return (
    <div className={buildClassName(styles.root, transitionClassNames)}>
      {renderMedia()}
      <div className={styles.footer}>
        <Button
          faded
          onClick={handleClose}
          pill
          size="smaller"
          color={theme === 'dark' ? 'dark' : 'secondary'}
          className={styles.closeBtn}
        >
          {closeBtnTitle}
        </Button>
      </div>
    </div>
  );
};

export default memo(OneTimeMediaModal);
