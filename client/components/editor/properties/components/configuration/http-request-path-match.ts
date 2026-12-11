/** @fileoverview Однозначное сопоставление сегментов сохранённого URL с параметрами пути операции. */
import { httpPathParameters, renderHttpPath } from '@shared/http-request-path';

/**
 * Проверяет, содержит ли сегмент постоянную часть, по которой можно опознать маршрут.
 * @param pattern - Сегмент пути операции.
 * @returns Признак наличия хотя бы одного символа вне места подстановки.
 */
export function hasPathLiteral(pattern: string) {
  return pattern.replace(/\{[^{}]*\}/g, '').length > 0;
}

/**
 * Извлекает буквальное значение из сегмента с единственным обозначением параметра.
 * @param pattern - Исходный сегмент маршрута.
 * @param segment - Соответствующий сегмент исполняемого URL.
 * @returns Значение, имя и признак неизменной части либо undefined при отсутствии совпадения.
 */
export function readPathSlot(pattern: string, segment: string) {
  const names = httpPathParameters(pattern);
  if (names.length !== 1) return undefined;
  const name = names[0], edges = pattern.split('{' + name + '}');
  if (edges.length !== 2) return undefined;
  const [left, right] = edges;
  if (!segment.startsWith(left) || !segment.endsWith(right)) return undefined;
  const text = segment.slice(left.length, segment.length - right.length);
  if (!text) return undefined;
  try {
    const value = decodeURIComponent(text);
    return /[{}]/.test(value) ? undefined : { name, value, anchored: Boolean(left || right) };
  } catch {
    return undefined;
  }
}

/**
 * Восстанавливает прежнее значение только при совпадении маршрута коллекции с концом пути.
 * @param operationPath - Путь операции OpenAPI, без префикса сервера.
 * @param pathname - Сохранённый путь HTTP-ноды, включая префикс сервера.
 * @returns Полный шаблон с извлечёнными значениями либо undefined при отсутствии совпадения.
 */
export function recoverCollectionPath(operationPath: string, pathname: string) {
  if (!operationPath.startsWith('/') || /[?#]/.test(operationPath) || !httpPathParameters(operationPath).length) return undefined;
  const route = operationPath.slice(1).split('/'), actual = pathname.split('/');
  const offset = actual.length - route.length;
  if (offset < 0) return undefined;
  const values = new Map<string, string>();
  let anchored = false;
  for (let i = 0; i < route.length; i++) {
    const pattern = route[i], segment = actual[offset + i];
    if (pattern === segment) {
      anchored ||= hasPathLiteral(pattern);
      continue;
    }
    const slot = readPathSlot(pattern, segment);
    if (!slot || (values.has(slot.name) && values.get(slot.name) !== slot.value)) return undefined;
    anchored ||= slot.anchored;
    values.set(slot.name, slot.value);
  }
  if (!anchored || !values.size) return undefined;
  const template = [...actual.slice(0, offset), ...route].join('/');
  const pairs = [...values].map(([name, value]) => ({ name, value }));
  if (renderHttpPath(template, pairs) !== pathname) return undefined;
  return { template, values: pairs };
}
