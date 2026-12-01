/** @fileoverview Проверка фильтров без записи проекта при монтировании и внешней синхронизации. */
import { StrictMode, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useVariableFilters } from './useVariableFilters';

/** Дублирует проверки эффектов React без дублирования пользовательских событий. */
const wrapper = ({ children }: { /** Содержимое тестового хука. */ children: ReactNode }) => <StrictMode>{children}</StrictMode>;

it('не уведомляет при монтировании, смене callback и внешнем сбросе фильтров', () => {
  const first = vi.fn();
  const second = vi.fn();
  const initial: Record<string, string> = { name: 'upper' };
  const { result, rerender } = renderHook(({ filters, notify }) => useVariableFilters({ value: '{name}', initialFilters: filters, onFiltersChange: notify }), { initialProps: { filters: initial, notify: first }, wrapper });
  expect(first).not.toHaveBeenCalled();
  rerender({ filters: initial, notify: second });
  expect(second).not.toHaveBeenCalled();
  rerender({ filters: {}, notify: second });
  expect(result.current.variableFilters).toEqual({});
  expect(second).not.toHaveBeenCalled();
});

it('уведомляет ровно один раз на применение и удаление, пропуская одинаковые значения', () => {
  const notify = vi.fn();
  const { result } = renderHook(() => useVariableFilters({ value: '{name}', onFiltersChange: notify }), { wrapper });
  notify.mockClear();
  act(() => result.current.handleApplyFilter('name', 'upper'));
  expect(result.current.variableFilters).toEqual({ name: 'upper' });
  expect(notify.mock.calls).toEqual([[{ name: 'upper' }]]);
  act(() => result.current.handleApplyFilter('name', 'upper'));
  expect(notify).toHaveBeenCalledTimes(1);
  act(() => result.current.handleApplyFilter('name', ''));
  expect(notify.mock.calls).toEqual([[{ name: 'upper' }], [{}]]);
  act(() => result.current.handleApplyFilter('name', ''));
  expect(notify).toHaveBeenCalledTimes(2);
});


it('сохраняет оба последовательных изменения одного события без побочных эффектов updater', () => {
  const notify = vi.fn();
  const { result } = renderHook(() => useVariableFilters({ value: '{name} {city}', onFiltersChange: notify }), { wrapper });
  act(() => {
    result.current.handleApplyFilter('name', 'upper');
    result.current.handleApplyFilter('city', 'lower');
  });
  expect(result.current.variableFilters).toEqual({ name: 'upper', city: 'lower' });
  expect(notify.mock.calls).toEqual([[{ name: 'upper' }], [{ name: 'upper', city: 'lower' }]]);
});

it('не запускает локальный цикл при новом пустом объекте и callback на каждом рендере', () => {
  const notify = vi.fn();
  let renders = 0;
  const { rerender } = renderHook(() => {
    renders++;
    return useVariableFilters({ value: '{name}', initialFilters: {}, onFiltersChange: filters => notify(filters) });
  }, { wrapper });
  const before = renders;
  rerender();
  expect(renders - before).toBe(2);
  expect(notify).not.toHaveBeenCalled();
});
