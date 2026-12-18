/** @fileoverview Проектные настройки видимости полей общих встроенных API. */
import { sql } from 'drizzle-orm';
import { resolveOperationTemplate } from '../../shared/api-collections/operation-template';
import { updateOperationVisibleFields } from '../../shared/api-collections/operation-visibility';
import { CollectionImportError } from '../../shared/api-collections/types';
import { db } from '../database/db';
import { getBuiltinDocument } from './builtin-catalog';

/**
 * Накладывает выбор проекта на одну операцию, сохраняя исходную схему общей.
 * @param projectId - Проект с проверенными правами чтения.
 * @param id - Идентификатор встроенной коллекции.
 * @param path - Шаблон пути операции.
 * @param method - HTTP-метод.
 * @returns Документ для построения шаблона либо null для неизвестной коллекции.
 */
export async function readBuiltinDocument(projectId: number, id: string, path: string, method: string) {
  const document = getBuiltinDocument(id);
  if (!document) return null;
  const result = await db.execute(sql`
    SELECT fields FROM project_builtin_api_fields
    WHERE project_id = ${projectId} AND collection_id = ${id}
      AND path = ${path} AND method = ${method.toUpperCase()}
  `);
  const row = result.rows[0];
  if (!row) return document;
  try {
    return updateOperationVisibleFields(document, path, method, row.fields) ?? document;
  } catch (error) {
    /** После удаления параметров из новой версии схемы доступен исходный шаблон. */
    if (error instanceof CollectionImportError && error.code === 'INVALID_VISIBLE_FIELDS') return document;
    throw error;
  }
}

/**
 * Проверяет выбор по общей схеме и атомарно заменяет настройку одной операции.
 * @param projectId - Проект с проверенными правами записи.
 * @param id - Идентификатор встроенной коллекции.
 * @param path - Шаблон пути операции.
 * @param method - HTTP-метод.
 * @param fields - Имена и расположения выбранных полей без пользовательских значений.
 * @returns Шаблон, null для неизвестной операции или undefined для неизвестной коллекции.
 */
export async function saveBuiltinFields(projectId: number, id: string, path: string, method: string, fields: unknown) {
  const document = getBuiltinDocument(id);
  if (!document) return undefined;
  const next = updateOperationVisibleFields(document, path, method, fields);
  if (!next) return null;
  const operation = resolveOperationTemplate(next, path, method);
  if (!operation) return null;
  const selected = operation.parameters.filter(field => field.showInitially)
    .map(field => ({ in: field.in, name: field.name }));
  if (selected.length) {
    await db.execute(sql`
      INSERT INTO project_builtin_api_fields (project_id, collection_id, path, method, fields)
      VALUES (${projectId}, ${id}, ${path}, ${operation.method}, ${JSON.stringify(selected)}::jsonb)
      ON CONFLICT (project_id, collection_id, path, method)
      DO UPDATE SET fields = EXCLUDED.fields
    `);
  } else {
    await db.execute(sql`
      DELETE FROM project_builtin_api_fields
      WHERE project_id = ${projectId} AND collection_id = ${id}
        AND path = ${path} AND method = ${operation.method}
    `);
  }
  return operation;
}
