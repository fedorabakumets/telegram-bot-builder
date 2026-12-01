/** @fileoverview Проверка фильтров настоящей секции сообщения при выборе другой ноды и внешнем undo. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema';
import { useVariableFilters } from '../../../inline-rich/hooks/useVariableFilters';
import { MessageTextSection } from './message-text-section';
vi.mock('./message-text-section-header', () => ({ MessageTextSectionHeader: () => null }));
vi.mock('./message-recipient-section', () => ({ MessageRecipientSection: () => null }));
vi.mock('./save-message-id-section', () => ({ SaveMessageIdSection: () => null }));
vi.mock('../content-sync-badge', () => ({ ContentSyncBadge: () => null }));
vi.mock('../common/property-checkbox', () => ({ PropertyCheckbox: () => null }));
vi.mock('./message-text-section-content', () => ({
  /** Показывает фактические фильтры дочернего хука без полного текстового редактора. */
  MessageTextSectionContent: (props: { /** Снимок фильтров выбранной ноды. */ variableFilters: Record<string, string>; /** Запись пользовательского изменения. */ onFiltersChange: (filters: Record<string, string>) => void }) => {
    const filters = useVariableFilters({ value: '{name}', initialFilters: props.variableFilters, onFiltersChange: props.onFiltersChange });
    return <><output>{JSON.stringify(filters.variableFilters)}</output><button onClick={() => filters.handleApplyFilter('name', 'lower')}>Применить</button></>;
  },
}));
afterEach(cleanup);

it('переключает A→B без копирования фильтров A и отражает внешний undo без повторной записи', () => {
  const update = vi.fn();
  /** Проверка схемой дополняет реальные обязательные поля и значения по умолчанию. */
  const first = nodeSchema.parse({ id: 'a', type: 'message', position: { x: 0, y: 0 }, data: { buttons: [], variableFilters: { name: 'upper' } } });
  const second = nodeSchema.parse({ id: 'b', type: 'message', position: { x: 0, y: 0 }, data: { buttons: [] } });
  const props = { allNodes: [first, second], textVariables: [], mediaVariables: [], isOpen: true, onToggle: vi.fn(), onNodeUpdate: update };
  const view = render(<MessageTextSection {...props} selectedNode={first} />);
  expect(screen.getByRole('status')).toHaveTextContent('{"name":"upper"}');
  view.rerender(<MessageTextSection {...props} selectedNode={second} />);
  expect(screen.getByRole('status')).toHaveTextContent('{}');
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Применить'));
  expect(update.mock.calls).toEqual([['b', { variableFilters: { name: 'lower' } }]]);
  view.rerender(<MessageTextSection {...props} selectedNode={{ ...second, data: { ...second.data, variableFilters: { name: 'lower' } } }} />);
  view.rerender(<MessageTextSection {...props} selectedNode={second} />);
  expect(screen.getByRole('status')).toHaveTextContent('{}');
  expect(update).toHaveBeenCalledTimes(1);
});
