/** @fileoverview Проверка переноса условных сообщений после удаления и перемещения между листами. */
import { expect, it } from 'vitest';
import type { Node } from '@shared/schema';
import { migrateConditionalMessagesToConditionNodes as migrate } from '../canvas/utils/migrate-conditional-messages';

/**
 * Готовит узел в старом формате без отметки миграции.
 * @param ids - Идентификаторы исходных условий.
 * @returns Сообщение с включённым ветвлением.
 */
function legacyMessage(ids = ['name']): Node {
  return {
    id: 'source', type: 'message', position: { x: 0, y: 0 },
    data: {
      enableConditionalMessages: true,
      conditionalMessages: ids.map(id => ({ id, condition: 'user_data_exists', variableName: id })),
    },
  } as Node;
}

it('переносит условия один раз и сохраняет удаление всех сгенерированных узлов', () => {
  const source = legacyMessage();
  const trigger = { ...source, id: 'entry', data: { autoTransitionTo: source.id } } as Node;
  const result = migrate([trigger, source]);
  expect(result).toHaveLength(4);
  expect(result[0].data.autoTransitionTo).toBe(result[2].id);
  expect(result[1].data).toMatchObject({ ...source.data, conditionalMessagesMigrated: true });
  expect(result[2].data).toMatchObject({
    variable: 'name', branches: [{ target: 'msg-cond-name' }, { operator: 'else', target: source.id }],
  });
  expect(migrate(result)).toEqual(result);
  expect(migrate([result[1]])).toEqual([result[1]]);
});

it('сохраняет оставшееся сообщение при удалённом условии и старом формате источника', () => {
  const source = legacyMessage();
  const message = migrate([source])[2];
  const result = migrate([source, message]);
  expect(result.map(node => node.id)).toEqual(['source', 'msg-cond-name']);
  expect(result[1]).toBe(message);
  expect(migrate([source], [message])).toHaveLength(1);
  expect(migrate([source], [{ ...message, id: 'moved' }])).toHaveLength(1);
});

it('оставляет отредактированную ветку даже при удалении сообщения или переносе условия', () => {
  const source = legacyMessage();
  const condition = migrate([source])[1];
  const edited = { ...condition, data: { ...condition.data, branches: [
    { id: 'else', operator: 'else', target: 'manual', value: '' },
  ] } } as Node;
  const result = migrate([source, edited]);
  expect(result).toHaveLength(2);
  expect(result[1]).toBe(edited);
  expect(migrate([source], [edited])).toHaveLength(1);
});

it('не создаёт повторяющиеся идентификаторы для одинаковых условий', () => {
  const result = migrate([legacyMessage(['name', 'name', 'city'])]);
  expect(result.map(node => node.id)).toEqual(['source', expect.any(String), 'msg-cond-name', 'msg-cond-city']);
});

/** После удаления всей ветки в старом проекте остаётся только ссылка команды. */
it('не восстанавливает удалённую ветку при загрузке старого снимка без отметки', () => {
  const source = legacyMessage();
  const command = {
    id: 'command', type: 'command_trigger', position: { x: 0, y: 0 },
    data: { command: '/start', sourceNodeId: source.id, autoTransitionTo: 'cond-sync-deleted' },
  } as Node;
  const restored = migrate([source, command]);
  expect(restored.map(node => node.id)).toEqual(['source', 'command']);
  expect(migrate(JSON.parse(JSON.stringify(restored)))).toEqual(restored);
});
