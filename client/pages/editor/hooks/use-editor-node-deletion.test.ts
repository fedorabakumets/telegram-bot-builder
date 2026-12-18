/** @fileoverview Проверка удаления вынесенных настроек без повторной миграции и потери чужих связей. */
import { expect, it } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { removeEditorNodes } from './use-editor-node-deletion';

/**
 * Готовит узел через схему загрузки листа.
 * @param id - Идентификатор на листе.
 * @param type - Тип узла.
 * @param data - Сохранённые поля проекта.
 * @returns Проверенный узел.
 */
function makeNode(id: string, type: string, data: Record<string, unknown> = {}) {
  return nodeSchema.parse({ id, type, data, position: { x: 0, y: 0 } });
}

it('помнит переносы после группового удаления и сохраняет связи другого сообщения', () => {
  const legacy = {
    command: '/start', synonyms: ['Привет'], enableConditionalMessages: true,
    conditionalMessages: [{ id: 'case', messageText: 'Ответ' }],
    collectUserInput: true, enableAutoTransition: true, autoTransitionTo: 'input',
    keyboardNodeId: 'keys', buttons: [{ id: 'button', text: 'Далее', action: 'goto' }],
  };
  const source = makeNode('source', 'message', legacy);
  const other = makeNode('other', 'message', { ...legacy, autoTransitionTo: 'keep', keyboardNodeId: 'keepKeys' });
  const deleted = [
    makeNode('condition', 'condition', { sourceNodeId: 'source' }),
    makeNode('command', 'command_trigger', { sourceNodeId: 'source', autoTransitionTo: 'other' }),
    makeNode('text', 'text_trigger', { autoTransitionTo: 'condition', textSynonyms: ['Привет'] }),
    makeNode('input', 'input'), makeNode('keys', 'keyboard'),
  ];
  const [updated, untouched] = removeEditorNodes([source, other, ...deleted], new Set(deleted.map(node => node.id)));
  expect(updated.data).toMatchObject({
    conditionalMessagesMigrated: true, commandTriggerMigrated: true, synonymsMigrated: true,
    inputMigrated: true, keyboardMigrated: true, enableAutoTransition: false, collectUserInput: false,
  });
  expect(updated.data.keyboardNodeId).toBeUndefined();
  expect(updated.data.autoTransitionTo).toBeUndefined();
  expect(untouched).toBe(other);
  expect(source.data.keyboardNodeId).toBe('keys');
});

it('поддерживает старый триггер без идентификатора источника и сохраняет обычный переход', () => {
  const source = makeNode('source', 'message', { command: '/help', autoTransitionTo: 'next' });
  const command = makeNode('command', 'command_trigger', { autoTransitionTo: 'source' });
  const [updated] = removeEditorNodes([source, command], new Set(['command']));
  expect(updated.data).toMatchObject({ commandTriggerMigrated: true, autoTransitionTo: 'next' });
  expect(updated.data).not.toHaveProperty('inputMigrated', true);
});
