/** @fileoverview Получение полей выбранной операции из локального описания OpenAPI для HTTP-ноды. */
import type { Request, Response } from 'express';
import { resolveOperationTemplate } from '../../shared/api-collections/operation-template';
import { HTTP_REQUEST_METHODS, type OperationTemplate } from '../../shared/api-collections/types';

/**
 * Читает один метод и шаблон пути, общие для просмотра и настройки операции.
 * @param req - Исходный запрос.
 * @param res - Ответ с ошибкой при некорректном выборе операции.
 * @returns Адрес операции либо null, если ответ уже отправлен.
 */
export function readOperationTarget(req: Request, res: Response) {
  const { path } = req.query;
  const method = typeof req.query.method === 'string' ? req.query.method.toUpperCase() : '';
  if (!HTTP_REQUEST_METHODS.some(allowed => allowed === method)
    || typeof path !== 'string' || !path.startsWith('/') || /[?#]/.test(path)) {
    res.status(400).json({ code: 'INVALID_OPERATION_QUERY', message: 'Укажите один HTTP-метод и шаблон пути из коллекции.' });
    return null;
  }
  return { path, method };
}

/**
 * Возвращает единую публичную проекцию для чтения и обновления полей.
 * @param res - Ответ Express.
 * @param operation - Шаблон, null при отсутствии операции или undefined при отсутствии коллекции.
 */
export function sendOperation(res: Response, operation: OperationTemplate | null | undefined): void {
  if (operation === undefined) {
    res.status(404).json({ code: 'COLLECTION_NOT_FOUND', message: 'Коллекция в этом проекте не найдена.' });
  } else if (operation === null) {
    res.status(404).json({ code: 'OPERATION_NOT_FOUND', message: 'Операция в этой коллекции не найдена.' });
  } else {
    res.json(operation);
  }
}

/**
 * Создаёт обработчик выбора операции по HTTP-методу и шаблону пути.
 * @param readDocument - Загружает схему с настройками выбранной операции проекта.
 * @returns Обработчик маршрута с предварительно проверенным доступом к проекту.
 */
export function createOperationHandler(readDocument: (
  projectId: number, id: string, path: string, method: string,
) => Promise<Record<string, unknown> | null>) {
  return async (req: Request, res: Response): Promise<void> => {
    const target = readOperationTarget(req, res);
    if (!target) return;
    const document = await readDocument(Number(req.params.id), req.params.collectionId, target.path, target.method);
    sendOperation(res, document ? resolveOperationTemplate(document, target.path, target.method) : undefined);
  };
}
