/** @fileoverview Общий порядок передаваемых и отключённых параметров для формы HTTP-запроса и холста. */
import type { Node } from '@shared/schema';

/** Место и имя отключённой строки, сохранённые в настройках редактора. */
export type OmittedParameter = NonNullable<Node['data']['httpRequestOmittedParameters']>[number];

/**
 * Вставляет отключённые строки между передаваемыми парами в порядке их исходных позиций.
 * @param stored - Передаваемые параметры в исходном порядке.
 * @param omitted - Отключённые строки одного расположения запроса.
 * @param asItem - Создаёт представление отключённой строки для формы или карточки.
 * @returns Совместный список строк без изменений во входных коллекциях.
 */
export function mergeOmittedParameterRows<T>(stored: T[], omitted: OmittedParameter[], asItem: (field: OmittedParameter) => T): T[] {
  const rows = [...stored];
  const byIndex = [...omitted].sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity));
  for (const entry of byIndex) rows.splice(entry.index ?? rows.length, 0, asItem(entry));
  return rows;
}
