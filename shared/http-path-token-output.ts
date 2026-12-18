/** @fileoverview Источник и имя переменной для запоминания параметра пути token в HTTP-ноде. */
import { httpPathParameters, renderHttpPath, splitHttpPathUrl, type HttpPathValue } from './http-request-path';
import { isHttpTokenVariableName } from './http-path-token-variable';

/** Сохранённые настройки, необходимые для определения источника токена. */
interface HttpTokenOutputData {
  /** Исполняемый адрес запроса. */
  httpRequestUrl?: string;
  /** Исходный шаблон пути, который редактор сохранил до подстановки. */
  httpRequestPathTemplate?: string;
  /** Исходные текстовые значения полей пути. */
  httpRequestPathValues?: readonly HttpPathValue[];
  /** Имя переменной текущего пользователя для результата подстановки. */
  httpRequestPathTokenVariable?: string;
}

/**
 * Находит назначение и исходный текст token, когда они относятся к действующему пути ноды.
 * @param data - Данные HTTP-ноды, включая ранее сохранённые проекты.
 * @returns Имя назначения и источник до кодирования либо undefined при отсутствии записи.
 */
export function readHttpPathTokenOutput(data: HttpTokenOutputData) {
  const name = data.httpRequestPathTokenVariable;
  if (!name || !isHttpTokenVariableName(name)) return undefined;
  const { pathname } = splitHttpPathUrl(data.httpRequestUrl ?? '');
  const template = data.httpRequestPathTemplate;
  const values = data.httpRequestPathValues ?? [];
  if (template) {
    if (!httpPathParameters(template).includes('token') || renderHttpPath(template, values) !== pathname) return undefined;
    const source = new Map(values.map(pair => [pair.name, pair.value])).get('token');
    return { name, source: source || '{token}' };
  }
  if (template === undefined && data.httpRequestPathValues === undefined && httpPathParameters(pathname).includes('token')) {
    return { name, source: '{token}' };
  }
  return undefined;
}
