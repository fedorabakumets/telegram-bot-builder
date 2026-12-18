/** @fileoverview Поля узла таблицы проекта. */
import { z } from 'zod';

/** Неизвестные устаревшие режимы, как и раньше, оставляют существующую строку без изменений. */
export const botTableConflictSchema = z.enum(['ignore', 'update', 'merge', 'patch']).catch('ignore');

/** Параметры операции сохраняются вместе с её условиями и ограничениями. */
export const botTableFields = {
  /** Имя таблицы проекта */
  tableName: z.string().optional(),
  /** Операция с таблицей */
  operation: z.string().optional(),
  /** Условия отбора строк */
  where: z.array(z.object({
    /** Имя колонки */
    column: z.string(),
    /** Оператор сравнения */
    operator: z.string().optional(),
    /** Шаблон сравниваемого значения */
    value: z.string(),
  })).optional(),
  /** Изменения для операции обновления */
  updates: z.array(z.object({
    /** Имя колонки */
    column: z.string(),
    /** Вид изменения */
    op: z.string(),
    /** Шаблон значения */
    value: z.string(),
  })).optional(),
  /** Возвращаемые колонки */
  returnColumns: z.array(z.string()).optional(),
  /** Колонка сортировки */
  orderBy: z.string().optional(),
  /** Направление сортировки */
  orderDirection: z.string().optional(),
  /** Ограничение количества строк */
  limit: z.number().optional(),
  /** Число пропускаемых строк */
  offset: z.number().optional(),
  /** Колонка для агрегации */
  aggregateColumn: z.string().optional(),
  /** Переданные колонки с шаблонами значений */
  row: z.record(z.string(), z.string()).optional(),
  /** Имя колонки для поиска существующей строки */
  key: z.string().optional(),
  /** Режим patch заменяет только явно переданные поля */
  onConflict: botTableConflictSchema.optional(),
  /** Сохранить идентификатор вставленной строки */
  returnInsertedId: z.boolean().optional(),
};
