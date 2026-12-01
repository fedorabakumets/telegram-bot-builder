/**
 * @fileoverview Хук управления фильтрами переменных редактора
 * @module hooks/useVariableFilters
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Node } from '@shared/schema';
import { extractVariables, type VariableInfo } from '../utils/extract-variables';

/** Пустой внешний снимок сохраняет ссылку между рендерами без заданных фильтров. */
const EMPTY_FILTERS: Record<string, string> = {};

/**
 * Параметры хука useVariableFilters
 */
export interface UseVariableFiltersOptions {
  /** Текущий текст редактора */
  value: string;
  /** Все узлы проекта */
  allNodes?: Node[];
  /** Начальные фильтры переменных */
  initialFilters?: Record<string, string>;
  /** Callback при изменении фильтров */
  onFiltersChange?: (filters: Record<string, string>) => void;
}

/**
 * Результат работы хука useVariableFilters
 */
export interface UseVariableFiltersReturn {
  /** Переменные, найденные в тексте */
  variables: VariableInfo[];
  /** Текущие фильтры переменных */
  variableFilters: Record<string, string>;
  /** Применить фильтр к переменной */
  handleApplyFilter: (variableName: string, filter: string) => void;
}

/**
 * Хук управления фильтрами переменных
 * @param options - Параметры хука
 * @returns Переменные, фильтры и функция применения фильтра
 */
export function useVariableFilters({
  value,
  allNodes = [],
  initialFilters = EMPTY_FILTERS,
  onFiltersChange
}: UseVariableFiltersOptions): UseVariableFiltersReturn {
  const [variableFilters, setVariableFilters] = useState<Record<string, string>>(initialFilters);

  const filtersRef = useRef(variableFilters);

  /** Внешние изменения, включая пустой снимок, не являются пользовательским редактированием. */
  useEffect(() => {
    const previous = filtersRef.current;
    const keys = Object.keys(initialFilters);
    if (keys.length === Object.keys(previous).length && keys.every(key => previous[key] === initialFilters[key])) return;
    filtersRef.current = initialFilters;
    setVariableFilters(initialFilters);
  }, [initialFilters]);

  const variables = useMemo(
    () => extractVariables(value || '', allNodes),
    [value, allNodes]
  );

  /**
   * Применяет или удаляет фильтр для переменной
   * @param variableName - Имя переменной
   * @param filter - Строка фильтра (пустая строка — удалить фильтр)
   */
  const handleApplyFilter = useCallback((variableName: string, filter: string) => {
    const previous = filtersRef.current;
    if (filter === '' ? !(variableName in previous) : previous[variableName] === filter) return;
    const updated = { ...previous };
    if (filter === '') delete updated[variableName];
    else updated[variableName] = filter;
    filtersRef.current = updated;
    setVariableFilters(updated);
    // Уведомляем только из события, вне повторяемого React обновления состояния.
    onFiltersChange?.(updated);
  }, [onFiltersChange]);

  return { variables, variableFilters, handleApplyFilter };
}
