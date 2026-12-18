/** @fileoverview Проверка выбора узлов и явного редактирования условий, синонимов и команд. */
import { renderHook } from '@testing-library/react';
import type { Node } from '@shared/schema';
import { expect, it, vi } from 'vitest';
import { useConditionalMessagesSync } from './use-conditional-messages-sync';
import { useNodeCommandTriggerSync } from './use-node-command-trigger-sync';
import { useSynonymSync } from './use-synonym-sync';

/**
 * Готовит выбранный источник без ранее удалённых триггеров и веток.
 * @param id - Идентификатор источника.
 * @returns Параметры панели свойств.
 */
function selection(id: string) {
  const selectedNode = {
    id, type: 'command', position: { x: 0, y: 0 },
    data: {
      command: '/buy', synonyms: ['купить'], enableConditionalMessages: true,
      conditionalMessagesMigrated: true, conditionalMessages: [{ id: 'price', condition: 'user_data_exists' }],
    },
  } as unknown as Node;
  return {
    selectedNode, allNodes: [selectedNode], onNodeAdd: vi.fn(), onNodeDelete: vi.fn(), onNodeUpdate: vi.fn(),
  };
}

it('выбор и повторный выбор не восстанавливают удалённые узлы', () => {
  const first = selection('first');
  const second = selection('second');
  const { rerender } = renderHook((props: ReturnType<typeof selection>) => {
    useConditionalMessagesSync(props);
    useSynonymSync(props);
    useNodeCommandTriggerSync({ ...props, node: props.selectedNode });
  }, { initialProps: first });
  rerender(second);
  rerender(first);
  for (const props of [first, second]) {
    expect(props.onNodeAdd).not.toHaveBeenCalled();
    expect(props.onNodeDelete).not.toHaveBeenCalled();
    expect(props.onNodeUpdate).not.toHaveBeenCalled();
  }
});

it('явное включение условий и добавление синонима создают соответствующие узлы', () => {
  const props = selection('source');
  const { result } = renderHook(() => ({
    ...useConditionalMessagesSync(props), ...useSynonymSync(props),
  }));
  result.current.handleConditionalMessagesToggle(true);
  result.current.handleSynonymsUpdate(['купить', 'заказать']);
  expect(props.onNodeAdd.mock.calls.map(([node]) => node.type)).toEqual(['condition', 'message', 'text_trigger']);
  expect(props.onNodeUpdate).toHaveBeenCalledWith('source', { synonyms: ['купить'] });
});

it('изменение команды создаёт триггер один раз даже при обновлении холста', () => {
  const props = selection('source');
  const { rerender } = renderHook((command: string) => {
    const node = { ...props.selectedNode, data: { ...props.selectedNode.data, command } };
    useNodeCommandTriggerSync({ ...props, node, allNodes: [node] });
  }, { initialProps: '/buy' });
  rerender('/order');
  rerender('/order');
  expect(props.onNodeAdd).toHaveBeenCalledTimes(1);
  expect(props.onNodeAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'command_trigger' }));
});
