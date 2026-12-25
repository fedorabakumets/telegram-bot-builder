/** @fileoverview Удаление полей FSM из сериализованного словаря без округления чисел. */
import { isDeepStrictEqual } from 'node:util';

/** Node.js 24 сохраняет исходную точность чисел, которые могут превышать диапазон JS. */
const parser = JSON as JSON & {
  /** Вставляет исходное представление числа без округления. */
  rawJSON: (value: string) => unknown;
  /** Отличает сохранённое число от объекта диалога. */
  isRawJSON: (value: unknown) => boolean;
};

/**
 * Распознаёт словарь и его JSON-представление, оставляя строки текстом.
 * @param value - Исходное значение.
 * @returns Словарь либо null, если поле не структурировано.
 */
function dictionary(value: unknown): Record<string, unknown> | null {
  let obj = value;
  if (typeof value === 'string' && value.trimStart().startsWith('{')) {
    try {
      obj = parser.parse(value, (_key, item, context?: { /** Исходное значение. */ source: string }) =>
        typeof item === 'number' && context ? parser.rawJSON(context.source) : item);
    } catch { return null; }
  }
  return obj && typeof obj === 'object' && !Array.isArray(obj) && !parser.isRawJSON(obj)
    ? obj as Record<string, unknown> : null;
}

/**
 * Удаляет плоский ключ, одноимённый путь объекта и дубликаты его полей.
 * @param raw - Значение ключа Redis.
 * @param key - Имя переменной или null для набора ключей.
 * @param extra - Дополнительные поля, удалённые в PostgreSQL.
 * @returns Изменённый JSON без удаления других полей состояния диалога.
 */
export function filterFsmData(raw: string, key: string | null, extra: string[] = []) {
  const values = dictionary(raw);
  if (!values) throw new Error('Неверные данные диалога');
  const before = JSON.stringify(values);
  for (const name of extra) delete values[name];
  if (key !== null) {
    const obj = dictionary(values[key]);
    delete values[key];
    for (const name of Object.keys(values)) {
      if (obj && name.startsWith(key + '.')) {
        let field: unknown = obj;
        for (const part of name.slice(key.length + 1).split('.')) {
          const parent = dictionary(field);
          if (!parent || !Object.prototype.hasOwnProperty.call(parent, part)) { field = undefined; break; }
          field = parent[part];
        }
        if (isDeepStrictEqual(field, values[name])) delete values[name];
      } else if (key.startsWith(name + '.')) {
        const parts = key.slice(name.length + 1).split('.');
        const root = dictionary(values[name]);
        let node = root;
        for (const part of parts.slice(0, -1)) {
          if (!node || !Object.prototype.hasOwnProperty.call(node, part)) { node = null; break; }
          node = dictionary(node[part]);
        }
        if (node) {
          delete node[parts[parts.length - 1]];
          if (typeof values[name] === 'string') values[name] = JSON.stringify(root);
        }
      }
    }
  }
  const after = JSON.stringify(values);
  return after === before ? raw : after;
}
