/** @fileoverview Проверка выбора частичного обновления строки при совпадении ключа. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { BotTableConfiguration } from './BotTableConfiguration';

/** Проверка режима конфликта не зависит от загруженных таблиц и колонок. */
vi.mock('../../../tables/hooks/use-tables-query', () => ({
  useTablesQuery: () => ({ data: [] }),
  useColumnsQuery: () => ({ data: [] }),
}));
afterEach(cleanup);

it('сохраняет прежний режим по умолчанию и позволяет обновлять только переданные поля', async () => {
  const node = nodeSchema.parse({ id: 'profile', type: 'bot_table', position: { x: 0, y: 0 }, data: {} });
  const data = { ...node.data, operation: 'upsert', key: 'telegram_id', row: { telegram_id: '{user_id}' } };
  const props = { projectId: 1, onNodeUpdate: vi.fn(), getAllNodesFromAllSheets: [], formatNodeDisplay: vi.fn(), textVariables: [] };
  const { rerender } = render(<BotTableConfiguration {...props} selectedNode={{ ...node, data }} />);
  const trigger = screen.getByText('Игнорировать').closest('button')!;
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  try {
    fireEvent.keyDown(trigger, { key: 'Enter' });
    const option = await screen.findByRole('option', { name: 'Обновить только переданные поля' });
    fireEvent.keyDown(option, { key: 'Enter' });
    expect(props.onNodeUpdate).toHaveBeenCalledWith(node.id, { onConflict: 'patch' });
    /** Проверяем режим по той же схеме данных, что и у исходного узла. */
    const updated: typeof node.data = { ...data, onConflict: 'patch' };
    rerender(<BotTableConfiguration {...props} selectedNode={{ ...node, data: updated }} />);
    expect(trigger.textContent).toContain('Обновить только переданные поля');
    expect(screen.getByText(/Пустое значение очистит ячейку/)).toBeTruthy();
  } finally {
    Element.prototype.scrollIntoView = scroll;
  }
});
