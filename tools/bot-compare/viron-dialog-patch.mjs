/** @fileoverview Выбирает доступного провайдера VIRON без ограниченных ручных реквизитов. */

/**
 * Исправляет выбор провайдера в существующем сценарии сравнения.
 * @param data - Данные проекта с нодой опроса обменников.
 * @returns Копия проекта и идентификаторы изменённых нод.
 */
export function patchVironDialog(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const node = nodes.find(item => item.id === 'bot-code-all-exchangers');
  if (!node?.data?.code) throw new Error('Не найдена нода опроса обменников');
  const source = node.data.code;
  const config = source.match(/^\s*'viron':\s*\{[^\n]*\},?\s*$/m)?.[0];
  if (!config) throw new Error('Не найдена конфигурация VIRON');
  const provider = /\('prov',\s*(?:\([^\n]*?\)|'[^']*')\)/;
  if (!provider.test(config)) throw new Error('Не найден шаг выбора провайдера VIRON');
  const updated = config.replace(provider, "('prov', 'провайдер 1')");
  node.data.code = source.replace(config, updated);
  return { data: next, changed: updated === config ? [] : [node.id] };
}
