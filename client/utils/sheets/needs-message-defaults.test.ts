/** @fileoverview Сохранность заметок и команд при повторной загрузке листа. */
import { expect, it } from 'vitest';
import type { Node } from '@shared/schema';
import { stripMessageJunkFields } from './needs-message-defaults';

it('сохраняет текст комментария при очистке и повторной загрузке', () => {
  const note = { type: 'comment', data: { messageText: 'Запуск', buttons: [], commentColor: 'yellow' } } as Node;
  const cleaned = stripMessageJunkFields(note);
  expect(cleaned.data).toEqual({ messageText: 'Запуск', commentColor: 'yellow' });
  expect(stripMessageJunkFields(cleaned)).toBe(cleaned);
  expect(note.data.buttons).toEqual([]);
});

it.each([true, false])('сохраняет видимость команды в меню %s', (showInMenu) => {
  const command = { type: 'command_trigger', data: { command: '/start', showInMenu, messageText: '' } } as Node;
  expect(stripMessageJunkFields(command).data).toEqual({ command: '/start', showInMenu });
});
