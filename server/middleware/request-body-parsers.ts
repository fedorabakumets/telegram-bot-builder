/** @fileoverview Общий разбор тел запросов с отдельным потоком импорта OpenAPI после авторизации. */
import express, { type RequestHandler } from 'express';
import { captureAgentBody } from '../auth/agent/signature';

/**
 * Настраивает стандартные парсеры и оставляет импорт и настройки коллекций их ограниченному парсеру.
 * @returns Общий обработчик тел JSON, форм и текстовых проектов.
 */
export function createRequestBodyParsers(): RequestHandler {
  const standard = express.Router();
  standard.use(express.json({ limit: '50mb', verify: captureAgentBody }));
  standard.use(express.urlencoded({ extended: false, limit: '50mb' }));
  standard.use(express.text({ limit: '50mb', type: 'text/plain' }));
  /** Для пробного запроса не требуется общий предел размера проекта. */
  const testRequest = express.json({ limit: '64kb', verify: captureAgentBody });
  return (req, res, next) => {
    if (req.method === 'POST' && /^\/api\/projects\/[^/]+\/http-request-test\/?$/i.test(req.path)) {
      testRequest(req, res, error => {
        /** Ошибка JSON-парсера может содержать фрагмент тестовых данных. */
        if (error) {
          const tooLarge = error.status === 413;
          res.status(tooLarge ? 413 : 400).json({
            code: tooLarge ? 'REQUEST_TOO_LARGE' : 'INVALID_HTTP_CONFIG',
            message: tooLarge ? 'Настройки запроса превышают допустимый размер.' : 'Настройки запроса должны быть корректным JSON.',
          });
          return;
        }
        next();
      });
      return;
    }
    const isImport = req.method === 'POST' && /^\/api\/projects\/[^/]+\/api-collections\/?$/i.test(req.path);
    const isFieldSettings = req.method === 'PUT' && /^\/api\/projects\/[^/]+\/api-collections\/[^/]+\/operation\/visible-fields\/?$/i.test(req.path);
    if (isImport || isFieldSettings) {
      next();
      return;
    }
    standard(req, res, next);
  };
}
