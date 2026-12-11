/** @fileoverview Представление сохранённых строк HTTP-ноды, которыми временно не пользуется запрос. */
import type { OperationParameter } from '@shared/api-collections/types';
import type { KeyValuePair } from '../common/key-value-editor';
import { projectParameterRows } from './http-parameter-rows';
import { mergeOmittedParameterRows, type OmittedParameter } from '@/components/editor/api-collections/http-omitted-order';

/**
 * Возвращает отключённые строки на их места перед добавлением полей первоначального показа.
 * @param stored - Пары, реально передаваемые в HTTP.
 * @param omitted - Отключённые строки текущей секции.
 * @param initial - Поля, которые показывает сама коллекция.
 * @param normalize - Правило сравнения ключей текущей секции.
 * @param remembered - Идентификаторы строк до редактирования.
 * @returns Все строки, их положение, отключённые идентификаторы и отправляемые пары.
 */
export function projectHttpRows(stored: KeyValuePair[], omitted: OmittedParameter[], initial: OperationParameter[],
    normalize: (name: string) => string, remembered: Map<string, string>) {
  const entries = mergeOmittedParameterRows(stored.map(row => ({ row, omitted: false })), omitted,
    entry => ({ row: { id: '', key: entry.name, value: '' }, omitted: true }));
  const view = projectParameterRows(entries.map(entry => entry.row), initial, normalize, remembered);
  const order = new Map(view.saved.map((row, i) => [row.id, i]));
  const omittedIds = new Set(view.saved.filter((_, i) => entries[i].omitted).map(row => row.id));
  return { ...view, order, omittedIds, saved: view.saved.filter(row => !omittedIds.has(row.id)) };
}
