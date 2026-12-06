import { beforeEach, describe, expect, it } from 'vitest';

import { addPersonalTask, deletePersonalTask, getPersonalTasks, togglePersonalTask } from './sendogramTasks';

describe('SendoGram personal tasks', () => {
  beforeEach(() => localStorage.clear());

  it('adds, completes, and deletes tasks for the correct account', () => {
    expect(addPersonalTask('a', ' Read a book ')).toBe(true);
    expect(addPersonalTask('b', 'Other task')).toBe(true);
    const [task] = getPersonalTasks('a');
    expect(task.text).toBe('Read a book');
    expect(task.done).toBe(false);
    expect(togglePersonalTask('a', task.id)).toBe(true);
    expect(getPersonalTasks('a')[0].done).toBe(true);
    expect(deletePersonalTask('a', task.id)).toBe(true);
    expect(getPersonalTasks('a')).toEqual([]);
    expect(getPersonalTasks('b')).toHaveLength(1);
  });

  it('rejects empty and oversized tasks', () => {
    expect(addPersonalTask('a', '  ')).toBe(false);
    expect(addPersonalTask('a', 'x'.repeat(201))).toBe(false);
    expect(getPersonalTasks('a')).toEqual([]);
  });

  it('does not overwrite corrupted storage', () => {
    localStorage.setItem('sendogram:tasks:v1:a', '{');
    expect(addPersonalTask('a', 'New task')).toBe(false);
    expect(localStorage.getItem('sendogram:tasks:v1:a')).toBe('{');
  });
});
