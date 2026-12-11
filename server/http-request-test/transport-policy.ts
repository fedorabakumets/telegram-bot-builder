/** @fileoverview Проверка назначения, размера и HTTP-заголовков ручного тестового запроса. */
import dns from 'node:dns/promises';
import { validateHeaderName, validateHeaderValue } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { HTTP_REQUEST_METHODS } from '@shared/api-collections/types';
import { isPublicAddress } from '../utils/safe-external-request';
import { validateExternalUrl } from '../utils/validateExternalUrl';

/** Верхняя граница размера одного тела в байтах. */
export const HTTP_TEST_BODY_LIMIT = 128 * 1024;
/** Верхняя граница объёма заголовков в байтах. */
export const HTTP_TEST_HEADER_LIMIT = 16 * 1024;
/** Сообщения, которые можно показывать пользователю без адреса, тела и реквизитов доступа. */
const messages = {
  DESTINATION_BLOCKED: 'Для теста доступен только публичный адрес HTTP или HTTPS.',
  INVALID_REQUEST: 'Метод, заголовки или размер тестового запроса недопустимы.',
  TIMEOUT: 'Истекло время ожидания ответа.',
  ABORTED: 'Тестовый запрос отменён.',
  NETWORK_ERROR: 'Не удалось получить ответ от сервера.',
};

/** Ошибка транспорта со стабильным кодом и безопасным пояснением. */
export class HttpTestTransportError extends Error {
  /** Строит ошибку из заранее определённого публичного сообщения. */
  constructor(readonly code: keyof typeof messages) { super(messages[code]); }
}

/** Служебные диапазоны, дополнительно исключённые из глобального unicast. */
const excluded = new BlockList();
excluded.addSubnet('198.18.0.0', 15);
excluded.addAddress('168.63.129.16');
excluded.addSubnet('2001::', 23, 'ipv6');
excluded.addSubnet('2001:db8::', 32, 'ipv6');
excluded.addSubnet('2002::', 16, 'ipv6');
excluded.addSubnet('3fff::', 20, 'ipv6');

/** Заголовки маршрутизации, управления соединением и оформления тела выставляет сам клиент. */
const reservedHeaders = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'upgrade', 'trailer', 'te', 'expect', 'keep-alive']);

/**
 * Проверяет транспортные ограничения до DNS и нормализует заголовки без подмены Host.
 * @param input - Конечный URL, метод, заголовки и тело запроса.
 * @returns Адрес, имя хоста и заголовки, готовые для одного HTTP-запроса.
 */
export function prepareHttpTest(input: { url: string; method: string; headers?: Readonly<Record<string, string>>; body?: string }) {
  if (typeof input.url !== 'string' || Buffer.byteLength(input.url) > 8192 || !validateExternalUrl(input.url).valid) {
    throw new HttpTestTransportError('DESTINATION_BLOCKED');
  }
  const url = new URL(input.url);
  if (url.username || url.password) throw new HttpTestTransportError('DESTINATION_BLOCKED');
  if (!HTTP_REQUEST_METHODS.some(method => method === input.method) ||
      (input.body !== undefined && (typeof input.body !== 'string' || Buffer.byteLength(input.body) > HTTP_TEST_BODY_LIMIT))) {
    throw new HttpTestTransportError('INVALID_REQUEST');
  }
  const entries = Object.entries(input.headers ?? {});
  const headers: Record<string, string> = Object.create(null);
  if (entries.length > 64) throw new HttpTestTransportError('INVALID_REQUEST');
  let bytes = 0;
  for (const [name, value] of entries) {
    const key = name.toLowerCase();
    if (typeof value !== 'string' || reservedHeaders.has(key) || key.startsWith('proxy-') || Object.prototype.hasOwnProperty.call(headers, key)) {
      throw new HttpTestTransportError('INVALID_REQUEST');
    }
    try { validateHeaderName(name); validateHeaderValue(name, value); } catch { throw new HttpTestTransportError('INVALID_REQUEST'); }
    bytes += Buffer.byteLength(name) + Buffer.byteLength(value) + 4;
    if (bytes > HTTP_TEST_HEADER_LIMIT) throw new HttpTestTransportError('INVALID_REQUEST');
    headers[key] = value;
  }
  headers.host = url.host;
  headers['accept-encoding'] = 'identity';
  return { url, hostname: url.hostname.replace(/^\[|\]$/g, ''), headers };
}

/**
 * Разрешает имя один раз и запрещает весь запрос, если среди ответов есть непубличный адрес.
 * @param hostname - Домен либо числовой адрес без квадратных скобок.
 * @returns Числовой адрес и семейство для соединения без повторного DNS.
 */
export async function resolveHttpTestAddress(hostname: string) {
  const family = isIP(hostname);
  const records = family ? [{ address: hostname, family }] : await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some(({ address, family }) => {
    if (isIP(address) !== family || !isPublicAddress(address) || address.includes('%')) return true;
    if (family === 6 && !/^[23][\da-f]{3}:/i.test(address)) return true;
    return excluded.check(address, family === 6 ? 'ipv6' : 'ipv4');
  })) throw new HttpTestTransportError('DESTINATION_BLOCKED');
  return records[0];
}
