/** @fileoverview Единый каталог общих и импортированных операций после проверки доступа к проекту. */
import { builtinMeta, getBuiltinDetail, matchesBuiltin } from './builtin-catalog';
import { readBuiltinDocument, saveBuiltinFields } from './builtin-fields';
import { saveOperationVisibleFields } from './operation-visibility-store';
import { getCollection, getCollectionDocument, listCollections } from './store';

/**
 * Сохраняет идентификатор и настройки прежнего импорта при совпадении схем.
 * @param projectId - Проект с проверенными правами чтения.
 * @returns Список без повторного добавления встроенной схемы.
 */
export async function listCatalog(projectId: number) {
  const items = await listCollections(projectId);
  for (const item of items) {
    if (item.title !== builtinMeta.title || item.apiVersion !== builtinMeta.apiVersion
      || item.operationCount !== builtinMeta.operationCount) continue;
    const document = await getCollectionDocument(projectId, item.id);
    if (document && matchesBuiltin(document)) {
      return [{ ...item, builtin: true }, ...items.filter(other => other.id !== item.id)];
    }
  }
  return [builtinMeta, ...items];
}

/**
 * Читает карточку встроенной или проектной коллекции.
 * @param projectId - Проект с доступом к каталогу.
 * @param id - Идентификатор коллекции.
 * @returns Карточка без документа либо null.
 */
export async function getCatalogDetail(projectId: number, id: string) {
  return getBuiltinDetail(id) ?? getCollection(projectId, id);
}

/**
 * Подбирает схему с настройками текущего проекта.
 * @param projectId - Проект с доступом к каталогу.
 * @param id - Идентификатор коллекции.
 * @param path - Шаблон пути операции.
 * @param method - Метод HTTP.
 * @returns Схема для построения шаблона либо null.
 */
export function readCatalogDocument(projectId: number, id: string, path: string, method: string) {
  return id === builtinMeta.id
    ? readBuiltinDocument(projectId, id, path, method)
    : getCollectionDocument(projectId, id);
}

/**
 * Сохраняет выбор полей в пределах проекта с правом записи.
 * @param projectId - Идентификатор проекта.
 * @param id - Идентификатор коллекции.
 * @param path - Путь операции.
 * @param method - Метод HTTP.
 * @param fields - Выбор полей из запроса.
 * @returns Обновлённый шаблон или результат проверки существования операции.
 */
export function saveCatalogFields(projectId: number, id: string, path: string, method: string, fields: unknown) {
  return id === builtinMeta.id
    ? saveBuiltinFields(projectId, id, path, method, fields)
    : saveOperationVisibleFields(projectId, id, path, method, fields);
}
