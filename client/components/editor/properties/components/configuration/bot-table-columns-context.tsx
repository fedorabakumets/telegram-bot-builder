/** @fileoverview Общий список колонок выбранной таблицы для полей узла. */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColumnsQuery } from '../../../tables/hooks/use-tables-query';

/** Вариант выбора с внутренним именем и пользовательской подписью. */
interface ColumnChoice {
  /** Имя, используемое ботом в запросах к таблице. */
  name: string;
  /** Подпись с отображаемым именем, если оно задано. */
  label: string;
}

const ColumnsContext = createContext<ColumnChoice[]>([]);

/** Параметры запроса колонок для всей панели свойств. */
interface ColumnsProviderProps {
  /** Проект, которому принадлежит таблица. */
  projectId: number;
  /** Отсутствует для новых или динамически заданных таблиц. */
  tableId: number | null;
  /** Содержимое панели. */
  children: ReactNode;
}

/**
 * Один раз загружает колонки для всех условий, ключей и данных строки.
 * @param props - Выбранная таблица и содержимое панели
 * @returns Контекст вариантов выбора
 */
export function BotTableColumnsProvider({ projectId, tableId, children }: ColumnsProviderProps) {
  const { data } = useColumnsQuery(projectId, tableId);
  const columns = useMemo(() => {
    if (!tableId || !data) return [];
    return [...data].sort((a, b) => a.position - b.position).map(({ name, settings }) => {
      const title = settings?.displayName?.trim();
      return { name, label: title && title !== name ? name + ' — ' + title : name };
    });
  }, [data, tableId]);

  return <ColumnsContext.Provider value={columns}>{children}</ColumnsContext.Provider>;
}

/**
 * Возвращает список для выбора колонки без дополнительных запросов.
 * @returns Колонки выбранной таблицы или пустой список
 */
export function useBotTableColumns() {
  return useContext(ColumnsContext);
}
