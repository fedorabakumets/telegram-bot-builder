/** @fileoverview Доступ участников проекта к списку, просмотру, импорту и переносу API-коллекций. */
import { createHash } from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { parseOpenApi } from '../../shared/api-collections/parser';
import { CollectionImportError } from '../../shared/api-collections/types';
import { requireProjectAccess } from '../middleware/requireProjectAccess';
import { sendTemporaryDatabaseError } from '../middleware/temporary-database-error';
import { decodeCollectionBody, readCollectionBody } from './import-body';
import { createOperationHandler } from './operation-handler';
import { createVisibleFieldsHandler, requireCollectionWrite } from './operation-visibility-handler';
import { getCatalogDetail, listCatalog, readCatalogDocument, saveCatalogFields } from './catalog';
import { exportBuiltinApiSettings } from './builtin-transfer';
import { exportCollections, saveCollection } from './store';

/** UUID коллекции, записанной и возвращённой хранилищем. */
const collectionUuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Отклоняет неверный UUID перед чтением карточки или шаблона операции. */
const validateCollectionId: RequestHandler = (req, res, next) => {
  if (!collectionUuid.test(req.params.collectionId)) {
    res.status(400).json({ code: 'INVALID_COLLECTION_ID', message: 'Некорректный идентификатор коллекции.' });
    return;
  }
  next();
};

/** Проверяет целиком адрес проекта до обращения к общей проверке доступа. */
const validateProjectId: RequestHandler = (req, res, next) => {
  const id = req.params.id;
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2_147_483_647) {
    res.status(400).json({ code: 'INVALID_PROJECT_ID', message: 'Некорректный идентификатор проекта.' });
    return;
  }
  next();
};

/**
 * Формирует безопасный ответ об ошибке без SQL, тела файла и значений авторизации.
 * @param handler - Обработчик запроса к хранилищу.
 * @returns Обработчик Express с единым форматом ошибок.
 */
function safely(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof CollectionImportError) {
        res.status(error.status).json({ code: error.code, message: error.message, pointer: error.pointer });
      } else if (!sendTemporaryDatabaseError(error, res)) {
        res.status(500).json({ code: 'COLLECTION_STORAGE_ERROR', message: 'Не удалось выполнить операцию с коллекциями.' });
      }
    }
  };
}

/**
 * Регистрирует маршруты после авторизации, защиты CSRF и отключения кеширования API.
 * @param app - Приложение конструктора.
 * @param requireDbReady - Общая проверка готовности базы данных.
 */
export function registerApiCollectionRoutes(app: Express, requireDbReady: RequestHandler): void {
  const guard = [requireDbReady, validateProjectId, requireProjectAccess];
  app.get('/api/projects/:id/api-collections', ...guard, safely(async (req, res) => {
    res.json({ items: await listCatalog(Number(req.params.id)) });
  }));
  app.post('/api/projects/:id/api-collections', ...guard, requireCollectionWrite, readCollectionBody, safely(async (req, res) => {
    const parsed = parseOpenApi(decodeCollectionBody(req.body));
    const fingerprint = createHash('sha256').update(req.body).digest('hex');
    const { created, meta } = await saveCollection(Number(req.params.id), fingerprint, parsed);
    res.status(created ? 201 : 200).json(meta);
  }));
  app.get('/api/projects/:id/api-collections/export', ...guard, safely(async (req, res) => {
    /** Встроенные операции переносятся по ссылке с настройками проекта. */
    const id = Number(req.params.id);
    const [apiCollections, builtinApiSettings] = await Promise.all([exportCollections(id), exportBuiltinApiSettings(id)]);
    res.json({ apiCollections, builtinApiSettings });
  }));
  app.get('/api/projects/:id/api-collections/:collectionId/operation', ...guard, validateCollectionId,
    safely(createOperationHandler(readCatalogDocument)));
  app.put('/api/projects/:id/api-collections/:collectionId/operation/visible-fields', ...guard,
    validateCollectionId, requireCollectionWrite, readCollectionBody, safely(createVisibleFieldsHandler(saveCatalogFields)));
  app.get('/api/projects/:id/api-collections/:collectionId', ...guard, validateCollectionId, safely(async (req, res) => {
    const detail = await getCatalogDetail(Number(req.params.id), req.params.collectionId);
    if (!detail) {
      res.status(404).json({ code: 'COLLECTION_NOT_FOUND', message: 'Коллекция в этом проекте не найдена.' });
      return;
    }
    res.json(detail);
  }));
}
