import { memo, useEffect, useState } from '../../../lib/teact/teact';

import {
  addPersonalTask, deletePersonalTask, getPersonalTasks, TASKS_CHANGED_EVENT, togglePersonalTask,
} from '../../../util/sendogramTasks';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import Button from '../../ui/Button';
import Checkbox from '../../ui/Checkbox';
import InputText from '../../ui/InputText';
import Modal from '../../ui/Modal';

import styles from './SendoGramTasks.module.scss';

const SendoGramTasks = ({ accountId }: { accountId: string }) => {
  const lang = useLang();
  const uz = lang.rawCode?.startsWith('uz');
  const title = uz ? 'Shaxsiy vazifalar' : 'Personal tasks';
  const [isOpen, setIsOpen] = useState(false);
  const [tasks, setTasks] = useState(() => getPersonalTasks(accountId));
  const [draft, setDraft] = useState('');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const refresh = () => setTasks(getPersonalTasks(accountId));
    refresh();
    window.addEventListener(TASKS_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(TASKS_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [accountId]);

  const close = useLastCallback(() => {
    setIsOpen(false);
    setDraft('');
    setHasError(false);
  });

  const add = useLastCallback(() => {
    if (!draft.trim()) return;
    const success = addPersonalTask(accountId, draft);
    setHasError(!success);
    if (success) setDraft('');
  });

  const count = tasks.filter((task) => !task.done).length;
  return (
    <>
      <Row
        before={<RowIcon name="edit" color="green" />}
        title={title}
        subtitle={uz ? 'Shu qurilmada saqlanadi' : 'Stored on this device'}
        after={count || undefined}
        dividerInset={RowDividerInset.IconCompact}
        onClick={() => setIsOpen(true)}
        testId="sendogram-personal-tasks"
      />
      <Modal isOpen={isOpen} title={title} hasCloseButton onClose={close} className={styles.modal}>
        <div className={styles.add}>
          <InputText
            id="sendogram-task-input"
            label={uz ? 'Yangi vazifa' : 'New task'}
            value={draft}
            maxLength={200}
            noMargin
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                add();
              }
            }}
          />
          <Button disabled={!draft.trim()} onClick={add}>{uz ? 'Qo‘shish' : 'Add'}</Button>
        </div>
        {hasError && (
          <p role="alert">{uz ? 'Vazifani saqlab bo‘lmadi.' : 'Could not save the task.'}</p>
        )}
        {!tasks.length && <p>{uz ? 'Hali vazifalar yo‘q.' : 'No tasks yet.'}</p>}
        <div className={styles.tasks}>
          {tasks.map((task) => (
            <div className={styles.task} key={task.id}>
              <Checkbox
                label={task.text}
                checked={task.done}
                className={task.done ? styles.done : undefined}
                onCheck={() => setHasError(!togglePersonalTask(accountId, task.id))}
              />
              <Button
                round
                size="smaller"
                color="translucent"
                iconName="delete"
                ariaLabel={uz ? 'O‘chirish' : 'Delete'}
                onClick={() => setHasError(!deletePersonalTask(accountId, task.id))}
              />
            </div>
          ))}
        </div>
        <p className="settings-item-description">
          {uz ? 'Vazifalar boshqa qurilmalar bilan sinxronlanmaydi.' : 'Tasks are not synced to other devices.'}
        </p>
      </Modal>
    </>
  );
};

export default memo(SendoGramTasks);
