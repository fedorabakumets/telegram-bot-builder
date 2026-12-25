/** @fileoverview Единый формат запросов и ответов для маршрутов панели и среды бота. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import '../schemas/common';

export const project = '/api/projects/{projectId}';
export const id = z.number().int().positive();
export const binary = z.string().openapi({ format: 'binary' });
const failure = z.union([z.object({ message: z.string() }).passthrough(), z.object({ error: z.string() }).passthrough()])
  .openapi('PanelOperationError');
export type Security = Array<Record<string, string[]>>;

interface Options {
  /** Обязательное тело запроса. */
  body?: z.ZodType;
  /** Тип содержимого запроса. */
  input?: string;
  /** Параметры строки запроса. */
  query?: z.ZodObject;
  /** Код успеха. */
  status?: number;
  /** Возможные форматы результата. */
  output?: string[];
  /** Дополнительный поток результатов по одной записи на строку. */
  ndjson?: z.ZodType;
  /** Дополнительные ошибки JSON. */
  errors?: number[];
  /** Ошибки, завершающиеся без тела. */
  empty?: number[];
  /** Схемы авторизации вместо проектных. */
  security?: Security;
  /** Уточнение формата идентификаторов. */
  params?: Record<string, z.ZodType>;
}

/**
 * Создаёт регистратор для семейства маршрутов с одинаковой авторизацией.
 * @param registry - Реестр спецификации.
 * @param security - Схемы доступа.
 * @param tag - Название группы.
 * @returns Функция регистрации операции.
 */
export function operations(registry: OpenAPIRegistry, security: Security, tag: string) {
  return (method: 'get' | 'post' | 'put' | 'delete', path: string, summary: string, schema: z.ZodType, opts: Options = {}) => {
    const params = Object.fromEntries(Array.from(path.matchAll(/{(\w+)}/g), ([, name]) =>
      [name, opts.params?.[name] ?? (name === 'userId' ? z.string() : id)]));
    const input = opts.input ?? 'application/json';
    const content = Object.fromEntries((opts.output ?? ['application/json']).map(type => [type, { schema }]));
    if (opts.ndjson) content['application/x-ndjson'] = { schema: opts.ndjson };
    const responses = Object.fromEntries([
      ...[...(opts.security ? [] : [400, 401, 403, 404, 500]), ...(opts.errors ?? [])].map(code => [code,
        { description: 'Запрос отклонён', content: { 'application/json': { schema: failure } } }]),
      ...(opts.empty ?? []).map(code => [code, { description: 'Ошибка без тела ответа', 'x-response-body': 'none' }]),
      [opts.status ?? 200, { description: summary, content }],
    ]);
    registry.registerPath({
      method, path, summary, tags: [tag], security: opts.security ?? security,
      request: {
        ...(Object.keys(params).length ? { params: z.object(params) } : {}),
        ...(opts.query ? { query: opts.query } : {}),
        ...(opts.body ? { body: { required: true, content: { [input]: { schema: opts.body } } } } : {}),
      },
      responses,
    });
  };
}
