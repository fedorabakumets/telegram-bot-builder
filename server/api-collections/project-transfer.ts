/** @fileoverview Проверка переносимых коллекций и атомарное создание их проекта. */
import { createHash } from 'node:crypto';
import { parseOpenApi } from '@shared/api-collections/parser';
import { CollectionImportError, type ParsedCollection } from '@shared/api-collections/types';
import { botProjects, projectApiCollections } from '@shared/schema';
import { db } from '../database/db';
import type { StorageBotProjectInput } from '../storages/storageTypes';
import { collectionValues } from './store';
import { extractBuiltinSettings, insertBuiltinSettings, type BuiltinSetting } from './builtin-transfer';

/** Схема для записи вместе с вычисленным на сервере отпечатком. */
interface TransferCollection {
  /** Очищенное и проверенное описание коллекции. */
  spec: ParsedCollection;
  /** Отпечаток копии в новом проекте. */
  fingerprint: string;
}

/**
 * Извлекает коллекции из оболочки экспорта или из самостоятельной схемы редактора.
 * @param data - Сценарий проекта.
 * @param collections - Поле верхнего уровня при импорте оболочки.
 * @returns Сценарий без дублирующей копии коллекций и проверенные ресурсы.
 */
export function prepareProjectTransfer(data: unknown, collections: unknown) {
  let pointer = '/apiCollections';
  if (data && typeof data === 'object' && !Array.isArray(data) && Object.prototype.hasOwnProperty.call(data, 'apiCollections')) {
    if (collections !== undefined) {
      throw new CollectionImportError(422, 'ambiguous_collections', 'Массив коллекций передан дважды.', pointer);
    }
    const { apiCollections, ...scenario } = data as Record<string, unknown>;
    data = scenario;
    collections = apiCollections;
    pointer = '/data/apiCollections';
  }
  /** Выбор полей переносится и в проектах без импортированных файлов. */
  const transfer = extractBuiltinSettings(data);
  if (collections === undefined) return { ...transfer, collections: [] as TransferCollection[] };
  if (!Array.isArray(collections)) {
    throw new CollectionImportError(422, 'invalid_collections', 'Ожидается массив документов OpenAPI.', pointer);
  }
  const occurrences = new Map<string, number>();
  const parsed = collections.map((document: unknown, index: number) => {
    const location = `${pointer}/${index}`;
    if (!document || typeof document !== 'object' || Array.isArray(document)) {
      throw new CollectionImportError(422, 'invalid_document', 'Ожидается объект OpenAPI.', location);
    }
    let text: string;
    try {
      text = JSON.stringify(document);
    } catch {
      throw new CollectionImportError(422, 'invalid_document', 'Документ слишком глубоко вложен.', location);
    }
    let spec: ParsedCollection;
    try {
      spec = parseOpenApi(text);
    } catch (error) {
      if (!(error instanceof CollectionImportError)) throw error;
      throw new CollectionImportError(error.status, error.code, error.message, location + (error.pointer ?? ''));
    }
    const digest = createHash('sha256').update(text).digest('hex');
    const occurrence = occurrences.get(digest) ?? 0;
    occurrences.set(digest, occurrence + 1);
    // Разные исходные файлы после очистки могут дать одинаковые переносимые документы.
    const fingerprint = occurrence ? createHash('sha256').update(`${digest}:${occurrence}`).digest('hex') : digest;
    return { spec, fingerprint };
  });
  return { ...transfer, collections: parsed };
}

/**
 * Сохраняет проект и его заново проверенные коллекции в одной транзакции.
 * @param input - Данные с установленным сервером владельцем.
 * @param collections - Результат проверки подготовленного пакета.
 * @param settings - Выбор начальных полей встроенных операций.
 * @returns Новый проект с подтверждённым базой идентификатором.
 */
export async function createProjectWithCollections(input: StorageBotProjectInput, collections: TransferCollection[], settings: BuiltinSetting[] = []) {
  return db.transaction(async tx => {
    const [project] = await tx.insert(botProjects).values({ ...input, data: input.data ?? {} }).returning();
    // Драйвер сериализует индекс операций одной схемы за раз, даже при большом экспорте.
    for (const { spec, fingerprint } of collections) {
      await tx.insert(projectApiCollections).values(collectionValues(project.id, fingerprint, spec));
    }
    await insertBuiltinSettings(tx, project.id, settings);
    return project;
  });
}
