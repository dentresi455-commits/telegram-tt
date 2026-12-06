export type PersonalTask = { id: string; text: string; done: boolean };

export const TASKS_CHANGED_EVENT = 'sendogram-tasks-changed';
const tasksKey = (accountId: string) => `sendogram:tasks:v1:${accountId}`;

function readTasks(accountId: string): PersonalTask[] {
  const raw = localStorage.getItem(tasksKey(accountId));
  if (!raw) return [];
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || !data.every((item: PersonalTask) => (
    item && typeof item.id === 'string' && typeof item.text === 'string' && typeof item.done === 'boolean'
  ))) {
    throw new Error('Invalid task storage');
  }
  return data;
}

export function getPersonalTasks(accountId: string): PersonalTask[] {
  try {
    return readTasks(accountId);
  } catch {
    return [];
  }
}

function changeTasks(accountId: string, change: (tasks: PersonalTask[]) => PersonalTask[]): boolean {
  try {
    const next = change(readTasks(accountId));
    localStorage.setItem(tasksKey(accountId), JSON.stringify(next));
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function addPersonalTask(accountId: string, text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 200) return false;
  return changeTasks(accountId, (tasks) => [...tasks, {
    id: crypto.randomUUID(),
    text: trimmed,
    done: false,
  }]);
}

export function togglePersonalTask(accountId: string, id: string): boolean {
  return changeTasks(accountId, (tasks) => tasks.map((task) => (
    task.id === id ? { ...task, done: !task.done } : task
  )));
}

export function deletePersonalTask(accountId: string, id: string): boolean {
  return changeTasks(accountId, (tasks) => tasks.filter((task) => task.id !== id));
}
