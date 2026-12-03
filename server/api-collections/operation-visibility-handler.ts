/** @fileoverview Проверка доступа на запись и тела настроек видимых параметров операции. */
import type { Request, RequestHandler, Response } from 'express';
import { isObject, owns } from '../../shared/api-collections/parser-tree';
import { CollectionImportError } from '../../shared/api-collections/types';
import { decodeCollectionBody } from './import-body';
import { readOperationTarget, sendOperation } from './operation-handler';
import type { saveOperationVisibleFields } from './operation-visibility-store';

/** У пользователя с персональным токеном дополнительно проверяет право записи. */
export const requireCollectionWrite: RequestHandler = (req, res, next) => {
  if (req.agentScopes !== undefined && !req.agentScopes.split(',').some(scope => scope.trim() === 'write')) {
    res.status(403).json({ code: 'AGENT_WRITE_REQUIRED', message: 'Для изменения коллекции требуется право записи.' });
    return;
  }
  next();
};

/**
 * Принимает только объект с одним полем fields, сами имена проверяются под блокировкой коллекции.
 * @param bytes - Ограниченный буфер тела запроса.
 * @returns Массив выбранных полей для проверки по спецификации.
 */
function parseVisibleFields(bytes: unknown): unknown[] {
  const text = decodeCollectionBody(bytes);
  let value: unknown;
  try { value = JSON.parse(text); }
  catch { throw new CollectionImportError(400, 'INVALID_JSON', 'Тело запроса должно содержать корректный JSON.'); }
  if (!isObject(value) || Object.keys(value).length !== 1 || !owns(value, 'fields') || !Array.isArray(value.fields)) {
    throw new CollectionImportError(422, 'INVALID_VISIBLE_FIELDS', 'Передайте объект со списком fields.', '/fields');
  }
  return value.fields;
}

/**
 * Сохраняет список начальных полей и возвращает ту же форму операции, что и при просмотре.
 * @param saveFields - Транзакционная запись в пределах текущего проекта.
 * @returns Обработчик маршрута с проверенными правами и ограниченным телом.
 */
export function createVisibleFieldsHandler(saveFields: typeof saveOperationVisibleFields) {
  return async (req: Request, res: Response): Promise<void> => {
    const target = readOperationTarget(req, res);
    if (!target) return;
    const fields = parseVisibleFields(req.body);
    const operation = await saveFields(Number(req.params.id), req.params.collectionId, target.path, target.method, fields);
    sendOperation(res, operation);
  };
}
