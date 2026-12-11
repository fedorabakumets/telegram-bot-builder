/** @fileoverview Единые правила имени пользовательской переменной для токена из пути HTTP-запроса. */
import { SYSTEM_VARIABLES } from './system-variables';

/** Имена, занятые контекстом генератора или влияющие на прототип объектов JavaScript. */
const reserved = new Set([
  ...SYSTEM_VARIABLES.map(variable => variable.name),
  'constructor', 'prototype', 'bot_token', 'project_id', 'token_id', 'is_bot', 'is_premium', '_variable_filters',
]);

/**
 * Проверяет простое имя без выражений и скобок, поддерживаемое обработкой Unicode-переменных в рантайме.
 * @param value - Имя в том виде, в котором его сохранит редактор.
 * @returns Можно ли использовать ключ для пользовательской переменной токена.
 */
export function isHttpTokenVariableName(value: string): boolean {
  return typeof value === 'string' && value.length <= 200 && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(value) &&
    !value.startsWith('__') && !reserved.has(value);
}
