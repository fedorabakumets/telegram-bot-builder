/** @fileoverview Сопоставляет введённые параметры с исполняемым путём для генерации HTTP-запроса. */
import type { Node } from '@shared/schema';
import { renderHttpPathParts, splitHttpPathUrl } from '@shared/http-request-path';
import { readHttpPathTokenOutput } from '@shared/http-path-token-output';
import type { HttpBoundPath } from './http-request.params';

/**
 * Помечает участки фактического адреса, сохраняя первоначальный источник каждого параметра.
 * @param data - Сохранённые настройки HTTP-ноды.
 * @returns Разметка действующего пути или undefined для обычной подстановки.
 */
export function boundHttpPath(data: Node['data']): HttpBoundPath | undefined {
  if (typeof data?.httpRequestUrl !== 'string') return;
  if (data.httpRequestPathTemplate !== undefined && typeof data.httpRequestPathTemplate !== 'string') return;
  const { prefix, pathname, suffix } = splitHttpPathUrl(data.httpRequestUrl);
  const saved = data.httpRequestPathValues ?? [];
  if (!Array.isArray(saved) || !saved.every(row => row && typeof row.name === 'string' && typeof row.value === 'string')) return;
  const output = readHttpPathTokenOutput(data);
  const template = data.httpRequestPathTemplate || pathname;
  const values = data.httpRequestPathTemplate ? saved : [];
  if (!values.length && !output) return;
  const parts: HttpBoundPath['parts'] = [];
  /**
   * Переносит фрагмент схемы в представление рантайма.
   * @param text - Участок исходного шаблона.
   * @param token - Относится ли он к запоминаемому параметру пути.
   */
  function append(text: string, token = false) {
    for (const part of renderHttpPathParts(text, values)) {
      const kind = part.variable ? 'variable' : part.bound ? 'literal' : 'text';
      parts.push(token ? [kind, part.text, 'token'] : [kind, part.text]);
    }
  }
  if (output) {
    const position = template.indexOf('{token}');
    append(template.slice(0, position));
    append('{token}', true);
    append(template.slice(position + '{token}'.length));
  } else {
    append(template);
  }
  if (!output && !parts.some(([kind]) => kind !== 'text')) return;
  if (parts.map(([, text]) => text).join('') !== pathname) return;
  return { prefix, suffix, parts, tokenVariable: output?.name };
}
