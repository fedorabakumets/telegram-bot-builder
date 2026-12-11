/** @fileoverview Ограниченное чтение исходного JSON коллекции после проверки прав пользователя. */
import express, { type RequestHandler } from 'express';
import { CollectionImportError, MAX_SPEC_BYTES } from '../../shared/api-collections/types';

/** Читает байты потока, в том числе при передаче файла без Content-Length. */
const readBytes = express.raw({ type: () => true, limit: MAX_SPEC_BYTES, inflate: false });

/**
 * Проверяет тип и кодировку тела, затем передаёт ограниченный буфер обработчику.
 * @param req - Запрос авторизованного участника проекта.
 * @param res - Ответ с ошибкой при неподдерживаемом формате или размере.
 * @param next - Следующий обработчик успешного импорта.
 */
export const readCollectionBody: RequestHandler = (req, res, next) => {
  const mediaType = req.get('content-type') ?? '';
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?\s*$/i.test(mediaType)
    || (req.get('content-encoding') ?? 'identity').toLowerCase() !== 'identity') {
    res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Отправьте несжатый файл application/json в UTF-8.' });
    return;
  }
  readBytes(req, res, (error?: { /** Код ошибки встроенного парсера. */ type?: string }) => {
    if (!error) { next(); return; }
    if (error.type === 'entity.too.large') {
      res.status(413).json({ code: 'FILE_TOO_LARGE', message: 'Размер файла превышает 2 МиБ.' });
      return;
    }
    res.status(400).json({ code: 'INVALID_BODY', message: 'Не удалось прочитать тело запроса.' });
  });
};

/**
 * Декодирует байты без замены ошибочных последовательностей и без включения тела в ошибку.
 * @param bytes - Исходный буфер из ограниченного парсера.
 * @returns Текст переданного файла.
 */
export function decodeCollectionBody(bytes: unknown): string {
  if (!Buffer.isBuffer(bytes) || !bytes.length) {
    throw new CollectionImportError(400, 'EMPTY_BODY', 'Выберите непустой файл OpenAPI JSON.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new CollectionImportError(400, 'INVALID_ENCODING', 'Файл должен иметь кодировку UTF-8.');
  }
}
