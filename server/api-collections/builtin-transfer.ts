/** @fileoverview Перенос проектных настроек встроенных операций без копирования документа API. */
import { sql } from 'drizzle-orm';
import { normalizeVisibleFields } from '@shared/api-collections/operation-fields';
import { readOperationParameters } from '@shared/api-collections/parser-operations';
import { isObject } from '@shared/api-collections/parser-tree';
import { CollectionImportError, HTTP_REQUEST_METHODS, type VisibleOperationField } from '@shared/api-collections/types';
import { db } from '../database/db';
import { builtinMeta, getBuiltinDocument } from './builtin-catalog';

/** Выбранные поля одной операции без значений и привязки к исходному проекту. */
export type BuiltinSetting = {
  /** Постоянный идентификатор встроенного ресурса. */
  collectionId: string;
  /** Шаблон пути. */
  path: string;
  /** Метод HTTP в верхнем регистре. */
  method: string;
  /** Необязательные параметры, видимые при добавлении операции. */
  fields: VisibleOperationField[];
};

/**
 * Читает настройки для экспорта или дублирования проекта.
 * @param projectId - Проверенный проект.
 * @returns Настройки в стабильном порядке.
 */
export async function exportBuiltinApiSettings(projectId: number) {
  const result = await db.execute<BuiltinSetting>(sql`
    SELECT collection_id AS "collectionId", path, method, fields
    FROM project_builtin_api_fields WHERE project_id = ${projectId}
    ORDER BY collection_id, path, method
  `);
  return result.rows;
}

/**
 * Извлекает и проверяет настройки по встроенному документу до создания проекта.
 * @param data - Сценарий из переносимого файла.
 * @returns Сценарий без служебного поля и проверенные настройки.
 */
export function extractBuiltinSettings(data: unknown) {
  if (!isObject(data) || !('builtinApiSettings' in data)) return { data, settings: [] as BuiltinSetting[] };
  const { builtinApiSettings, ...scenario } = data;
  const pointer = '/data/builtinApiSettings';
  if (!Array.isArray(builtinApiSettings) || builtinApiSettings.length > builtinMeta.operationCount) {
    throw new CollectionImportError(422, 'INVALID_VISIBLE_FIELDS', 'Ожидается список настроек встроенных операций.', pointer);
  }
  const seen = new Set<string>();
  const settings = builtinApiSettings.map((item: unknown, index: number) => {
    const location = pointer + '/' + index;
    if (!isObject(item) || typeof item.collectionId !== 'string' || item.collectionId !== builtinMeta.id || typeof item.path !== 'string'
        || !item.path.startsWith('/') || typeof item.method !== 'string'
        || !HTTP_REQUEST_METHODS.some(method => method === item.method)) {
      throw new CollectionImportError(422, 'INVALID_VISIBLE_FIELDS', 'Неверная встроенная операция.', location);
    }
    const { collectionId, path, method } = item;
    const key = method + ' ' + path;
    const document = getBuiltinDocument(collectionId);
    if (!document || seen.has(key)) {
      throw new CollectionImportError(422, 'INVALID_VISIBLE_FIELDS', 'Неизвестная или повторная операция.', location);
    }
    seen.add(key);
    const parameters = readOperationParameters(document, path, method);
    return { collectionId, path, method, fields: normalizeVisibleFields(item.fields, parameters, location) };
  });
  return { data: scenario, settings: settings.filter(item => item.fields.length) };
}

/**
 * Переносит проверенные настройки в транзакции создания проекта.
 * @param tx - Транзакция проекта.
 * @param projectId - Идентификатор нового проекта.
 * @param settings - Параметры встроенных операций.
 */
export async function insertBuiltinSettings(tx: Pick<typeof db, 'execute'>, projectId: number, settings: BuiltinSetting[]) {
  if (!settings.length) return;
  await tx.execute(sql`
    INSERT INTO project_builtin_api_fields (project_id, collection_id, path, method, fields)
    SELECT ${projectId}, "collectionId", path, method, fields
    FROM jsonb_to_recordset(${JSON.stringify(settings)}::jsonb)
      AS settings("collectionId" uuid, path text, method text, fields jsonb)
  `);
}
