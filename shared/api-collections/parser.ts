/** @fileoverview Единый разбор локального OpenAPI для предпросмотра, записи и восстановления проекта. */
import { CollectionImportError, MAX_SPEC_BYTES, type ParsedCollection } from './types';
import { checkTree, invalid, objectAt } from './parser-tree';
import { checkOperationPath } from './parser-url';
import { sanitizeDocument } from './parser-sanitize';
import { indexOperations } from './parser-operations';

/**
 * Проверяет файл OpenAPI и строит каталог, не открывая указанные в документе адреса.
 * @param text - Исходное содержимое однофайловой спецификации в UTF-8.
 * @returns Метаданные, операции и очищенный документ с локальными ссылками.
 */
export function parseOpenApi(text: string): ParsedCollection {
  if (text.length > MAX_SPEC_BYTES || new TextEncoder().encode(text).byteLength > MAX_SPEC_BYTES) {
    throw new CollectionImportError(413, 'SPEC_TOO_LARGE', 'Файл OpenAPI должен занимать не более 2 МиБ.');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new CollectionImportError(400, 'INVALID_JSON', 'Выберите корректный файл JSON в кодировке UTF-8. YAML не поддерживается.');
  }
  const input = objectAt(raw, '');
  if (typeof input.openapi !== 'string' || !/^3\.[01]\.(0|[1-9]\d*)$/.test(input.openapi)) {
    invalid('Поддерживаются однофайловые описания OpenAPI 3.0.x и 3.1.x в JSON.', '/openapi');
  }
  const info = objectAt(input.info, '/info');
  if (typeof info.title !== 'string' || !info.title.trim()) invalid('Укажите название API.', '/info/title');
  if (typeof info.version !== 'string' || !info.version.trim()) invalid('Укажите версию API.', '/info/version');
  for (const path of Object.keys(objectAt(input.paths, '/paths'))) {
    if (!path.startsWith('x-')) checkOperationPath(path);
  }
  checkTree(input);
  const servers = new Set<string>();
  const warnings = new Set<string>();
  const document = sanitizeDocument(input, servers);
  if (new TextEncoder().encode(JSON.stringify(document)).byteLength > MAX_SPEC_BYTES) {
    throw new CollectionImportError(413, 'SPEC_TOO_LARGE', 'Очищенное описание OpenAPI должно занимать не более 2 МиБ.');
  }
  checkTree(document);
  const operations = indexOperations(document, warnings);
  return {
    title: info.title.trim(), apiVersion: info.version.trim(), openapiVersion: input.openapi,
    operationCount: operations.length, servers: [...servers], operations, warnings: [...warnings], document,
  };
}
