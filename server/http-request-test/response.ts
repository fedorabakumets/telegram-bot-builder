/** @fileoverview Подготовка фактического HTTP-ответа к показу в редакторе. */

/** Названия полей, в которых обычно возвращаются учётные данные. */
const sensitiveField = /^(?:authorization|proxy[_-]?authorization|set[_-]?cookie|cookie|(?:x[_-]?)?api[_-]?key|(?:access|refresh|bot|id|secret)[_-]?token|token|password|passwd|client[_-]?secret|secret)$/i;
/** Метка скрытого значения без исходного секрета. */
const hidden = '[скрыто]';

/**
 * Убирает все буквальные совпадения с учётными данными запроса без зависимости от ES2021.
 * @param value - Строка из ответа.
 * @param secrets - Учётные данные, которые могли попасть в ответ.
 * @returns Текст с заменёнными секретами.
 */
function redactText(value: string, secrets: readonly string[]): string {
  for (const secret of secrets) value = value.split(secret).join(hidden);
  return value;
}

/**
 * Очищает JSON, сохраняя порядок массивов и структуру доступных полей.
 * @param value - Часть разобранного ответа.
 * @param secrets - Точное значение секрета и его представления.
 * @param depth - Текущая глубина дерева.
 * @returns Ответ, безопасный для предпросмотра.
 */
function redactJson(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (typeof value === 'string') return redactText(value, secrets);
  if (typeof value === 'number' && secrets.includes(String(value))) return hidden;
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 48) return '[вложенность превышена]';
  if (Array.isArray(value)) return value.map(item => redactJson(item, secrets, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    redactText(key, secrets), sensitiveField.test(key) ? hidden : redactJson(item, secrets, depth + 1),
  ]));
}

/**
 * Разбирает JSON, если сервис его прислал, и удаляет известные учётные данные.
 * @param body - Тело с ограниченным размером.
 * @param credentials - Учётные данные запроса для исключения из ответа.
 * @returns Тело и его формат для редактора.
 */
export function prepareHttpTestResponse(body: string, credentials: readonly string[]) {
  const distinct = new Set<string>();
  for (const credential of credentials) {
    if (!credential) continue;
    distinct.add(credential);
    try { distinct.add(encodeURIComponent(credential)); } catch { /* Сохраняем исходное значение для очистки. */ }
  }
  const secrets = [...distinct].sort((a, b) => b.length - a.length);
  let json: unknown;
  try { json = JSON.parse(body); } catch { return { format: 'text' as const, body: redactText(body, secrets) }; }
  return { format: 'json' as const, body: redactJson(json, secrets) };
}
