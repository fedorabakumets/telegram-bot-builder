/** @fileoverview Представление сохранённых и виртуальных параметров HTTP-запроса без изменения его данных. */
import type { OperationParameter } from '@shared/api-collections/types';
import type { KeyValuePair } from '../common/key-value-editor';

/** Учитывает возможные повторяющиеся query-ключи в порядке ввода. */
function rowKeys(rows: KeyValuePair[], normalize: (name: string) => string) {
  const counts = new Map<string, number>();
  return rows.map(({ key }) => {
    const name = normalize(key);
    const count = counts.get(name) ?? 0;
    counts.set(name, count + 1);
    return JSON.stringify([name, count]);
  });
}

/**
 * Запоминает идентичность полей при ручном переименовании и появлении метаданных.
 * @param rows - Строки после ввода пользователя.
 * @param normalize - Правило сравнения имён в данной секции.
 * @returns Соответствие ключей запроса и идентификаторов полей ввода.
 */
export function rememberParameterRows(rows: KeyValuePair[], normalize: (name: string) => string) {
  return new Map(rowKeys(rows, normalize).map((key, index) => [key, rows[index].id]));
}

/**
 * Ставит поля первоначального показа в порядке схемы, сохраняя порядок остальных пар.
 * @param stored - Пары из настроек запроса.
 * @param initial - Обязательные и выбранные автором коллекции поля.
 * @param normalize - Правило сопоставления query-параметров или заголовков.
 * @param remembered - Идентификаторы строк после предыдущего ввода.
 * @returns Строки формы, сохранённые пары и их фиксированные имена.
 */
export function projectParameterRows(stored: KeyValuePair[], initial: OperationParameter[],
    normalize: (name: string) => string, remembered: Map<string, string>) {
  const keys = rowKeys(stored, normalize);
  const used = new Set(remembered.values());
  /** Выдаёт новой строке идентификатор, свободный после ручного переименования. */
  function idFor(key: string) {
    const existing = remembered.get(key);
    if (existing) return existing;
    let id = key;
    while (used.has(id)) id += '#';
    used.add(id);
    return id;
  }
  const saved = stored.map((row, i) => ({ ...row, id: idFor(keys[i]) }));
  const first = new Map<string, KeyValuePair>();
  for (const row of saved) {
    const key = normalize(row.key);
    if (!first.has(key)) first.set(key, row);
  }
  const fixed = new Map<string, OperationParameter>();
  const rows = initial.map(parameter => {
    const name = normalize(parameter.name);
    const row = first.get(name) ?? { id: idFor(JSON.stringify([name, 0])), key: parameter.name, value: '' };
    fixed.set(row.id, parameter);
    return row;
  });
  return { rows: [...rows, ...saved.filter(row => !fixed.has(row.id))], saved, fixed };
}

/**
 * Возвращает пары в исходном порядке и включает виртуальные поля только после заполнения.
 * @param updated - Текущее содержимое формы после ввода.
 * @param saved - Пары из запроса до ввода.
 * @param fixed - Обязательность полей первоначального показа.
 * @param editedValueId - Строка с явно выбранным значением, включая пустой вариант enum.
 * @returns Данные для сериализации в HTTP-ноду.
 */
export function persistParameterRows(updated: KeyValuePair[], saved: KeyValuePair[], fixed: Map<string, OperationParameter>, editedValueId?: string) {
  const before = new Map(saved.map(row => [row.id, row]));
  const after = new Map(updated.map(row => [row.id, row]));
  const ordered = [...saved.flatMap(row => after.get(row.id) ?? []), ...updated.filter(row => !before.has(row.id))];
  return ordered.filter(row => {
    const hint = fixed.get(row.id);
    if (!hint || row.value !== '') return true;
    if (row.id === editedValueId && hint.enumValues?.includes('')) return true;
    const prior = before.get(row.id);
    return !!prior && (hint.required || prior.value === '');
  });
}
