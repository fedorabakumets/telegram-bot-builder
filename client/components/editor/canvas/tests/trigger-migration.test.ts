/** @fileoverview Проверка однократного переноса команд и синонимов между листами. */
import { expect, it } from 'vitest';
import type { Node } from '@shared/schema';
import { migrateCommandsToCommandTriggers } from '../canvas/utils/migrate-command-triggers';
import { migrateSynonymsToTextTriggers } from '../canvas/utils/migrate-synonyms';

/**
 * Собирает минимальный узел сохранённого проекта.
 * @param id - Идентификатор узла.
 * @param type - Тип узла.
 * @param data - Настройки для проверки.
 * @returns Узел с координатами на листе.
 */
function fixture(id: string, type: Node['type'], data: Partial<Node['data']>): Node {
  return { id, type, data, position: { x: 500, y: 120 } } as Node;
}

it('однократно переносит команду и сохраняет удаление триггера после загрузки', () => {
  const start = fixture('start', 'start', { command: '/start' });
  const [source, trigger] = migrateCommandsToCommandTriggers([start]);
  expect(trigger).toMatchObject({ type: 'command_trigger', data: { command: '/start', autoTransitionTo: 'start' } });
  expect(migrateCommandsToCommandTriggers([source])).toEqual([source]);
});

it('учитывает триггер другого листа с изменённой командой и переходом', () => {
  const source = fixture('origin', 'message', { command: '/start' });
  const other = fixture('custom', 'command_trigger', {
    command: '/shop', sourceNodeId: source.id, autoTransitionTo: 'condition',
  });
  const migrated = migrateCommandsToCommandTriggers([source], [other]);
  expect(migrated).toHaveLength(1);
  expect(migrateCommandsToCommandTriggers(migrated)).toEqual(migrated);
  expect(other.data.command).toBe('/shop');
});

it('сохраняет отдельно настроенные триггеры одной команды', () => {
  const first = fixture('a', 'command_trigger', { command: '/start', autoTransitionTo: 'first' });
  const second = fixture('b', 'command_trigger', { command: '/start', autoTransitionTo: 'second' });
  expect(migrateCommandsToCommandTriggers([first, second])).toEqual([first, second]);
});

it('добавляет только отсутствующий синоним и учитывает триггеры других листов', () => {
  const source = fixture('menu', 'message', { synonyms: ['Привет', 'Меню', 'Меню'] });
  const other = fixture('hello', 'text_trigger', { textSynonyms: ['Привет'], autoTransitionTo: source.id });
  const migrated = migrateSynonymsToTextTriggers([source], [other]);
  expect(migrated).toHaveLength(2);
  expect(migrated[1].data.textSynonyms).toEqual(['Меню']);
  expect(migrateSynonymsToTextTriggers([migrated[0]])).toEqual([migrated[0]]);
  expect(source.data.synonyms).toEqual(['Привет', 'Меню', 'Меню']);
});
