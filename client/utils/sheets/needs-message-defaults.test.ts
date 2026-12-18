/** @fileoverview Сохранность заметок и команд при повторной загрузке листа. */
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { stripMessageJunkFields } from './needs-message-defaults';

it('сохраняет текст комментария при очистке и повторной загрузке', () => {
  /** Заметка после штатного разбора сохранённого листа. */
  const note = nodeSchema.parse({
    id: 'intro', type: 'comment', position: { x: 0, y: 0 },
    data: { messageText: 'Запуск', buttons: [], commentColor: 'yellow' },
  });
  const cleaned = stripMessageJunkFields(note);
  expect(cleaned.data).toMatchObject({ messageText: 'Запуск', commentColor: 'yellow' });
  expect(cleaned.data).not.toHaveProperty('buttons');
  expect(stripMessageJunkFields(cleaned)).toBe(cleaned);
  expect(note.data.buttons).toEqual([]);
});

it.each([true, false])('сохраняет видимость команды в меню %s', (showInMenu) => {
  /** Команда с явным выбором видимости в меню. */
  const command = nodeSchema.parse({
    id: 'start', type: 'command_trigger', position: { x: 100, y: 0 },
    data: { command: '/start', showInMenu, messageText: '' },
  });
  const cleaned = stripMessageJunkFields(command);
  expect(cleaned.data).toMatchObject({ command: '/start', showInMenu });
  expect(cleaned.data).not.toHaveProperty('messageText');
});
