/** @fileoverview Атомарное сохранение начальных полей операции в документе коллекции. */
import { and, eq } from 'drizzle-orm';
import { projectApiCollections } from '@shared/schema/tables/project-api-collections';
import { resolveOperationTemplate } from '@shared/api-collections/operation-template';
import { updateOperationVisibleFields } from '@shared/api-collections/operation-visibility';
import { db } from '../database/db';

/**
 * Блокирует одну запись на время изменения, сохраняя настройки параллельно редактируемых операций.
 * @param projectId - Проект с проверенными правами редактирования.
 * @param collectionId - Идентификатор коллекции внутри проекта.
 * @param path - Шаблон пути операции.
 * @param method - HTTP-метод.
 * @param fields - Список выбранных параметров, проверяемый по фактическому документу.
 * @returns Обновлённый шаблон, null при отсутствии операции или undefined при отсутствии коллекции.
 */
export function saveOperationVisibleFields(projectId: number, collectionId: string, path: string, method: string, fields: unknown) {
  const table = projectApiCollections;
  const scope = and(eq(table.projectId, projectId), eq(table.id, collectionId));
  return db.transaction(async tx => {
    const [row] = await tx.select({ document: table.document }).from(table).where(scope).for('update');
    if (!row) return undefined;
    const next = updateOperationVisibleFields(row.document, path, method, fields);
    if (!next) return null;
    const operation = resolveOperationTemplate(next, path, method);
    if (!operation) return null;
    if (next !== row.document) await tx.update(table).set({ document: { ...next } }).where(scope);
    return operation;
  });
}
