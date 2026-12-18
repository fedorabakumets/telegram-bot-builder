/**
 * @fileoverview Функции рендеринга шаблона узла bot_table
 * @module templates/bot-table/bot-table.renderer
 */

import type { Node } from '@shared/schema';
import type { BotTableEntry } from './bot-table.params';
import { botTableEntrySchema } from './bot-table.schema';
import { renderPartialTemplate } from '../template-renderer';

/**
 * Собирает параметры для всех узлов типа bot_table
 * @param nodes - Массив узлов холста
 * @returns Массив BotTableEntry
 */
export function collectBotTableEntries(nodes: Node[]): BotTableEntry[] {
  return nodes
    .filter(n => n != null && (n.type as string) === 'bot_table')
    .map(node => ({
      nodeId: node.id,
      tableName: (node.data as any)?.tableName || '',
      operation: (node.data as any)?.operation || 'read',
      where: (node.data as any)?.where || [],
      updates: (node.data as any)?.updates || [],
      row: (node.data as any)?.row || {},
      key: (node.data as any)?.key || '',
      /** Для старых проектов без настройки оставляем строку без изменений. */
      onConflict: node.data?.onConflict || 'ignore',
      saveResultTo: (node.data as any)?.saveResultTo || '',
      resultFormat: (node.data as any)?.resultFormat || 'first_row',
      returnColumns: (node.data as any)?.returnColumns || [],
      orderBy: (node.data as any)?.orderBy || '',
      orderDirection: (node.data as any)?.orderDirection || 'desc',
      limit: (node.data as any)?.limit || 0,
      autoTransitionTo: (node.data as any)?.autoTransitionTo || '',
      aggregateColumn: (node.data as any)?.aggregateColumn || '',
      offset: (node.data as any)?.offset || 0,
      returnInsertedId: (node.data as any)?.returnInsertedId || false,
    }));
}

/**
 * Генерирует Python-код обработчиков для всех узлов bot_table
 * @param nodes - Массив узлов холста
 * @returns Сгенерированный Python-код или пустая строка
 */
export function generateBotTableHandlers(nodes: Node[]): string {
  const entries = collectBotTableEntries(nodes).filter(entry => entry.tableName);
  if (entries.length === 0) return '';

  /** Общую функцию разрешения подписей добавляем один раз на весь сценарий. */
  const resolver = renderPartialTemplate('bot-table/column-names.py.jinja2', {});
  return resolver + '\n\n' + entries
    .map(entry => {
      const validated = botTableEntrySchema.parse(entry);
      return renderPartialTemplate('bot-table/bot-table.py.jinja2', validated);
    })
    .join('\n');
}
