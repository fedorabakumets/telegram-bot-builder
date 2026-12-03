/** @fileoverview Проверка адреса внешней документации без открытия страницы и обращения к серверу. */
import { sensitiveName } from './operation-credentials';
import { privateEnumString } from './enum-privacy';

/**
 * Нормализует абсолютный HTTP(S)-адрес, исключая учётные данные и неразрешимые относительные ссылки.
 * @param value - Значение externalDocs.url из спецификации или полученной формы операции.
 * @param credentialNames - Дополнительные имена ключей из схем авторизации импортированного API.
 * @returns Адрес, который можно сохранить и показать как ссылку, либо undefined.
 */
export function safeOperationDocumentationUrl(value: unknown, credentialNames?: ReadonlySet<string>): string | undefined {
  if (typeof value !== 'string' || /[\u0000-\u001F\u007F\\]/u.test(value)) return;
  const address = value.trim();
  const authority = /^https?:\/\/([^/?#\s]+)/i.exec(address)?.[1];
  if (!authority || authority.includes('@')) return;
  try {
    const url = new URL(address);
    const decoded = decodeURIComponent(address);
    if (url.username || url.password || /[\u0000-\u001F\u007F\\]/u.test(decoded) ||
        /\/bot\d+:[\w-]{15,}/i.test(decoded) || privateEnumString(decoded)) return;
    // У некоторых справочников параметры страницы лежат после #, в том числе внутри маршрута вида #/docs?...
    const fragment = url.hash.slice(1);
    for (const params of [url.searchParams, new URLSearchParams(fragment.slice(fragment.indexOf('?') + 1))]) {
      for (const [name, content] of params) {
        if (content && (sensitiveName.test(name) || credentialNames?.has(name.toLowerCase()))) return;
      }
    }
    return url.href;
  } catch { return undefined; }
}
