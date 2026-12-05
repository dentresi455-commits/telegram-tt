import { memo } from '../../lib/teact/teact';
import { getActions } from '../../global';
import type { GlobalState } from '../../global/types';
import { LeftColumnContent, SettingsScreens } from '../../types';
import { selectCommunityPanelId, selectIsForumPanelOpen, selectTabState } from '../../global/selectors';
import useSelector from '../../hooks/data/useSelector';
import useLang from '../../hooks/useLang';
import useLastCallback from '../../hooks/useLastCallback';
import Icon from '../common/icons/Icon';
import './SendogramMobileTabs.scss';

const selectContent = (global: GlobalState) => selectTabState(global).leftColumn.contentKey;
const selectSettings = (global: GlobalState) => selectTabState(global).leftColumn.settingsScreen;

function SendogramMobileTabs() {
  const content = useSelector(selectContent);
  const screen = useSelector(selectSettings);
  const forumOpen = useSelector(selectIsForumPanelOpen);
  const communityId = useSelector(selectCommunityPanelId);
  const { openLeftColumnContent, openSettingsScreen } = getActions();
  const lang = useLang();
  const contacts = useLastCallback(() => openLeftColumnContent({ contentKey: LeftColumnContent.Contacts }));
  const chats = useLastCallback(() => openLeftColumnContent({ contentKey: LeftColumnContent.ChatList }));
  const archive = useLastCallback(() => openLeftColumnContent({ contentKey: LeftColumnContent.Archived }));
  const settings = useLastCallback(() => openSettingsScreen({ screen: SettingsScreens.Main }));

  if (forumOpen || communityId || (
    content !== LeftColumnContent.ChatList
    && content !== LeftColumnContent.Contacts
    && content !== LeftColumnContent.Archived
    && !(content === LeftColumnContent.Settings && screen === SettingsScreens.Main)
  )) return undefined;

  const items = [
    { key: LeftColumnContent.Contacts, label: lang('MenuContacts'), icon: 'user' as const, active: 'user-filled' as const, action: contacts },
    { key: LeftColumnContent.ChatList, label: lang('SearchTabChats'), icon: 'message' as const, active: 'message' as const, action: chats },
    { key: LeftColumnContent.Archived, label: lang('ArchivedChats'), icon: 'archive' as const, active: 'archive-filled' as const, action: archive },
    { key: LeftColumnContent.Settings, label: lang('MenuSettings'), icon: 'settings' as const, active: 'settings-filled' as const, action: settings },
  ];

  return (
    <nav className="sendogram-mobile-tabs" aria-label="SendoGram">
      {items.map((item) => (
        <button key={item.key} type="button"
          className={content === item.key ? 'sendogram-tab selected' : 'sendogram-tab'}
          aria-current={content === item.key ? 'page' : undefined}
          onClick={item.action}
        >
          <Icon name={content === item.key ? item.active : item.icon} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

export default memo(SendogramMobileTabs);
