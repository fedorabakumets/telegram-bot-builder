/** @fileoverview Адреса серверов операции и пояснения к переменным пути первого сервера. */
import { httpPathParameters, splitHttpPathUrl } from '../http-request-path';
import { isObject, owns, type Fields } from './parser-tree';
import type { OperationParameter, OperationTemplate } from './types';

/** Запись сервера, у которой известен исходный адрес. */
interface OperationServer extends Fields {
  /** Шаблон URL без подстановки переменных. */
  url: string;
}

/**
 * Находит подсказки для переменных пути выбранного сервера, сохраняя приоритет собственных описаний операции.
 * @param list - Эффективный список серверов операции после наследования.
 * @param parameters - Объявленные OpenAPI-параметры, включая унаследованные параметры пути.
 * @param hintFor - Общий бюджет текста для ответа по данной операции.
 * @returns Адреса серверов в исходном порядке и доступные описания из первого сервера.
 */
export function operationServers(list: unknown, parameters: OperationParameter[], hintFor: (value: unknown) => string | undefined):
    Pick<OperationTemplate, 'servers' | 'serverPathParameters'> {
  const entries = Array.isArray(list)
    ? list.filter((entry: unknown): entry is OperationServer => isObject(entry) && typeof entry.url === 'string') : [];
  const result: Pick<OperationTemplate, 'servers' | 'serverPathParameters'> = { servers: entries.map(entry => entry.url) };
  const first = entries[0];
  if (!first || !isObject(first.variables)) return result;
  const { pathname } = splitHttpPathUrl(first.url.trim());
  const documented = new Set(parameters.filter(field => field.in === 'path' && field.description?.trim()).map(field => field.name));
  for (const name of httpPathParameters(pathname)) {
    if (documented.has(name) || !owns(first.variables, name)) continue;
    const variable = first.variables[name];
    if (!isObject(variable) || typeof variable.description !== 'string') continue;
    const description = hintFor(variable.description.trim());
    if (description) (result.serverPathParameters ??= []).push({ name, description });
  }
  return result;
}
