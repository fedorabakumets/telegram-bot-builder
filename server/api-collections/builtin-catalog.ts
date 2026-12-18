/** @fileoverview Общий каталог Telegram Bot API без копирования спецификации в проекты. */
import { isDeepStrictEqual } from 'node:util';
import { VISIBLE_FIELDS_EXTENSION } from '../../shared/api-collections/operation-fields';
import { parseOpenApi } from '../../shared/api-collections/parser';
import { isObject } from '../../shared/api-collections/parser-tree';
import type { CollectionDetail, CollectionMeta } from '../../shared/api-collections/types';
import { telegramDocument } from './telegram-spec';

/** Разбираем документ один раз тем же валидатором, что и при импорте в проект. */
const { document, operations, servers, warnings, ...info } = parseOpenApi(JSON.stringify(telegramDocument));

/** Постоянный идентификатор сохраняет ссылки на операции между перезапусками сервера. */
export const builtinMeta: CollectionMeta = {
  ...info,
  id: '57d4289f-6aec-4be7-8474-da48cb7a5201',
  builtin: true,
  createdAt: '2026-12-18T00:00:00.000Z',
};

/**
 * Возвращает общую схему для чтения шаблонов операций.
 * @param id - Идентификатор из каталога.
 * @returns Документ встроенной коллекции либо null для проектной.
 */
export function getBuiltinDocument(id: string): Record<string, unknown> | null {
  return id === builtinMeta.id ? document : null;
}

/**
 * Формирует карточку без исходной спецификации.
 * @param id - Идентификатор из каталога.
 * @returns Карточка встроенной коллекции либо null для проектной.
 */
export function getBuiltinDetail(id: string): CollectionDetail | null {
  if (id !== builtinMeta.id) return null;
  return { ...builtinMeta, operations, servers, warnings };
}

/**
 * Приводит словари парсера и JSONB к одному прототипу, исключая настройки только у операций.
 * @param source - Документ для сравнения.
 * @returns Копия без проектных настроек видимости.
 */
function comparableDocument(source: Record<string, unknown>) {
  const copy = structuredClone(source);
  /** В прежнем описании авторизации после имени BotFather стоял пример токена. */
  const schemes = isObject(copy.components) ? copy.components.securitySchemes : undefined;
  const token = isObject(schemes) ? schemes.botToken : undefined;
  if (isObject(token) && typeof token.description === 'string') {
    token.description = token.description.replace(
      /^Bot token from @BotFather \(e\.g\. \d+:[\w.-]+…\)\./,
      'Bot token from @BotFather.',
    );
  }
  if (!isObject(copy.paths)) return copy;
  for (const { path, method } of operations) {
    const item = copy.paths[path];
    if (!isObject(item)) continue;
    const operation = item[method.toLowerCase()];
    if (isObject(operation)) delete operation[VISIBLE_FIELDS_EXTENSION];
  }
  return copy;
}

/** Эталон для сравнения с импортированными ранее документами. */
const reference = comparableDocument(document);

/**
 * Сопоставляет полный документ с эталоном независимо от порядка ключей JSONB.
 * @param candidate - Сохранённая спецификация проекта.
 * @returns Совпадение данных с учётом старой подсказки токена и настроек видимости.
 */
export function matchesBuiltin(candidate: Record<string, unknown>): boolean {
  return isDeepStrictEqual(reference, comparableDocument(candidate));
}
