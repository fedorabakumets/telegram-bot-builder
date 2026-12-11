/** @fileoverview Сборка конкретного URL с разделением привязок пути и зарезервированного токена проекта. */
import { randomUUID } from 'node:crypto';
import type { Node } from '../../shared/schema/tables/node-schema';
import { splitHttpPathUrl, renderHttpPathParts } from '../../shared/http-request-path';
import { HttpTestConfigError, type HttpTestBindings } from './request-bindings';

/** Экранирует одно значение сегмента; двоеточие допустимо в токене Telegram. */
function encodeSegment(value: string) {
  return encodeURIComponent(value).replace(/[!'()]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%3A/gi, ':');
}

/**
 * Восстанавливает исполняемый путь; для старых нод подставляет переменные в записанный URL.
 * @param data - Только конфигурация выбранной HTTP-ноды.
 * @param bindings - Подстановки для теста без привилегированных переменных в общей области.
 * @param projectBotToken - Проверенный вызывающим кодом токен этого проекта.
 * @param secrets - Данные для сокрытия ответа.
 * @returns Итоговый адрес; права доступа к сети проверит транспорт.
 */
export function httpTestUrl(data: Partial<Node['data']>, bindings: HttpTestBindings, projectBotToken: string | undefined, secrets: Set<string>) {
  const { prefix, pathname, suffix } = splitHttpPathUrl(data.httpRequestUrl ?? '');
  const marker = 'tbbtest' + randomUUID().replace(/-/g, '');
  /** Распознаёт стандартный параметр пути Telegram только в первом сегменте фиксированного HTTPS-адреса. */
  let telegramAlias = /^https:\/\/api\.telegram\.org(?::443)?$/i.test(prefix) && /^\/bot\{token\}\//.test(pathname);
  const bindPath = (text: string) => bindings.text(text.replace(/\{token\}/, match => {
    if (!telegramAlias) return match;
    telegramAlias = false;
    return '{bot_token}';
  }), marker);
  const parts = renderHttpPathParts(data.httpRequestPathTemplate || pathname, data.httpRequestPathValues ?? []);
  let path: string;
  if (parts.some(part => part.bound) && parts.map(part => part.text).join('') === pathname) {
    let segment = 0;
    const bound = new Set<number>();
    path = parts.map(part => {
      if (part.bound) bound.add(segment);
      const value = part.variable ? encodeSegment(bindPath(part.text)) : part.bound ? part.text : bindPath(part.text);
      segment += value.split('/').length - 1;
      return value;
    }).join('');
    if (path.split(/[?#]/, 1)[0].split('/').some((part, i) => bound.has(i) && /^(?:\.|%2e){1,2}$/i.test(part))) throw new HttpTestConfigError();
  } else path = bindPath(pathname);
  const raw = bindings.text(prefix) + path + bindings.text(suffix);
  if (!/^https?:\/\//i.test(raw) || /[\\\u0000-\u001f\u007f]/.test(raw)) throw new HttpTestConfigError();
  let url: URL;
  try { url = new URL(raw); } catch { throw new HttpTestConfigError(); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new HttpTestConfigError();
  if (raw.includes(marker)) {
    if (url.origin !== 'https://api.telegram.org' || url.pathname.split(marker).length !== raw.split(marker).length)
      throw new HttpTestConfigError('BOT_TOKEN_DESTINATION');
    if (!projectBotToken) throw new HttpTestConfigError('BOT_TOKEN_REQUIRED');
    secrets.add(projectBotToken);
    url.pathname = url.pathname.split(marker).join(encodeSegment(projectBotToken));
  }
  /** Собирает буквальный токен из двух частей независимо от кодировки разделителя. */
  const literal = /\/bot(\d+)(?::|%3a)([\w-]+)(?:\/|$)/i.exec(url.pathname);
  if (literal) secrets.add(literal[1] + ':' + literal[2]);
  return url;
}
