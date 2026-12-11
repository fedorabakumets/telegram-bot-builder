/** @fileoverview Предупреждения для будущей формы параметров при неполном описании входов. */
import { referenceTarget, isObject, type Fields } from './parser-tree';

/** Возвращает анализатор форм коллекции с общим набором уже просмотренных схем. */
export function inputWarnings(document: Fields, warnings: Set<string>) {
  const inspected = new WeakSet<Fields>();
  const message = 'У некоторых параметров отсутствуют описания вложенных полей. Для них потребуется ввод JSON.';
  /** Проверяет структуру полей, проходя по рекурсивным моделям и ссылкам не более одного раза. */
  function schema(value: unknown): void {
    const stack = [value];
    while (stack.length) {
      const current = stack.pop();
      if (!isObject(current)) {
        if (current !== false) warnings.add(message);
        continue;
      }
      if (inspected.has(current)) continue;
      inspected.add(current);
      if (typeof current.$ref === 'string') stack.push(referenceTarget(document, current.$ref, ''));
      if (isObject(current.properties)) {
        for (const field of Object.values(current.properties)) stack.push(field);
      }
      for (const key of ['allOf', 'oneOf', 'anyOf', 'prefixItems']) {
        const branches = current[key];
        if (Array.isArray(branches)) for (const branch of branches) stack.push(branch);
      }
      if (current.items !== undefined) stack.push(current.items);
      const isUnspecified = Object.keys(current).length === 0;
      const isLooseObject = current.type === 'object' && !current.properties && !current.$ref &&
        !current.allOf && !current.oneOf && !current.anyOf;
      const isLooseArray = current.type === 'array' && !current.items && !current.prefixItems;
      const telegramType = current['x-telegram-type'];
      if (isUnspecified || isLooseObject || isLooseArray || (typeof telegramType === 'string' &&
        !['String', 'Integer', 'Boolean', 'Float', 'Integer or String'].includes(telegramType))) warnings.add(message);
    }
  }
  /** Проверяет все форматы тела без раскрытия значений в диагностике. */
  function content(value: unknown): void {
    if (!isObject(value) || !Object.keys(value).length) { warnings.add(message); return; }
    for (const media of Object.values(value)) schema(isObject(media) ? media.schema : undefined);
  }
  return { schema, content };
}
