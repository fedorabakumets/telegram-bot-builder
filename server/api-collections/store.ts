/** @fileoverview Чтение и атомарная запись схем API в пределах одного проекта. */
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { projectApiCollections as table } from '@shared/schema/tables/project-api-collections';
import type { CollectionDetail, CollectionMeta, ParsedCollection } from '@shared/api-collections/types';
import { sanitizeDocument } from '@shared/api-collections/parser-sanitize';
import { restoreOperationTags } from '@shared/api-collections/operation-tags';
import { db } from '../database/db';

/** Короткая проекция для списка без объёмного документа, операций и отпечатков. */
const fields = {
  id: table.id, title: table.title, apiVersion: table.apiVersion,
  openapiVersion: table.openapiVersion, operationCount: table.operationCount, createdAt: table.createdAt,
};

/**
 * Готовит строку для драйвера, которому нужен обычный объект для столбца JSONB.
 * @param projectId - Проект-владелец новой коллекции.
 * @param fingerprint - Серверный отпечаток импортируемого документа.
 * @param spec - Проверенная спецификация с безопасными словарями без прототипа.
 * @returns Значения для вставки с новым идентификатором.
 */
export function collectionValues(projectId: number, fingerprint: string, spec: ParsedCollection) {
  return { ...spec, document: { ...spec.document }, projectId, fingerprint, id: randomUUID() };
}

/**
 * Читает каталог проекта в стабильном порядке.
 * @param projectId - Проверенный проект.
 * @returns Метаданные сохранённых ресурсов.
 */
export async function listCollections(projectId: number): Promise<CollectionMeta[]> {
  const rows = await db.select(fields).from(table).where(eq(table.projectId, projectId))
    .orderBy(asc(table.createdAt), asc(table.id));
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

/**
 * Загружает выбранную коллекцию для просмотра.
 * @param projectId - Проверенный проект.
 * @param id - Идентификатор коллекции.
 * @returns Детали ресурса или null, если запись не принадлежит проекту.
 */
export async function getCollection(projectId: number, id: string): Promise<CollectionDetail | null> {
  const [row] = await db.select({ ...fields, servers: table.servers, warnings: table.warnings, operations: table.operations, document: table.document })
    .from(table).where(and(eq(table.projectId, projectId), eq(table.id, id)));
  if (!row) return null;
  /** Не передаёт исходный документ в ответ каталога. */
  const { document, ...detail } = row;
  return { ...detail, operations: restoreOperationTags(document, detail.operations), createdAt: detail.createdAt.toISOString() };
}

/**
 * Читает очищенную схему для построения шаблона одной операции.
 * @param projectId - Проверенный проект.
 * @param id - Идентификатор выбранной коллекции.
 * @returns Документ для внутреннего разбора или null, если записи в проекте нет.
 */
export async function getCollectionDocument(projectId: number, id: string): Promise<Record<string, unknown> | null> {
  const [row] = await db.select({ document: table.document }).from(table)
    .where(and(eq(table.projectId, projectId), eq(table.id, id)));
  return row?.document ?? null;
}

/**
 * Применяет текущие правила очистки и к схемам, сохранённым до их обновления.
 * @param projectId - Проверенный проект.
 * @returns Очищенные документы в порядке добавления, без идентификаторов БД.
 */
export async function exportCollections(projectId: number): Promise<Record<string, unknown>[]> {
  const rows = await db.select({ document: table.document }).from(table).where(eq(table.projectId, projectId))
    .orderBy(asc(table.createdAt), asc(table.id));
  return rows.map(row => sanitizeDocument(row.document, new Set<string>()));
}

/**
 * Сохраняет разбор одним INSERT и возвращает запись победившего запроса при конфликте.
 * @param projectId - Проверенный проект.
 * @param fingerprint - Отпечаток исходного файла, вычисленный сервером.
 * @param spec - Результат повторного серверного разбора.
 * @returns Признак вставки и подтверждённые базой метаданные.
 */
export async function saveCollection(projectId: number, fingerprint: string, spec: ParsedCollection) {
  const [inserted] = await db.insert(table).values(collectionValues(projectId, fingerprint, spec))
    .onConflictDoNothing({ target: [table.projectId, table.fingerprint] }).returning(fields);
  const row = inserted ?? (await db.select(fields).from(table)
    .where(and(eq(table.projectId, projectId), eq(table.fingerprint, fingerprint))))[0];
  if (!row) throw new Error('Не удалось подтвердить сохранение коллекции');
  return { created: Boolean(inserted), meta: { ...row, createdAt: row.createdAt.toISOString() } };
}
