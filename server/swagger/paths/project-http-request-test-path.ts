/** @fileoverview Контракт ручной проверки одной HTTP-ноды проекта из редактора. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { ErrorBodySchema, MessageErrorSchema, UnauthorizedSchema } from '../schemas/common';
import { DatabaseProjectIdParamsSchema } from '../schemas/database';
import { httpTestError, httpTestInput, httpTestResult } from '../schemas/project-http-request-test';

/**
 * Регистрирует пробный запрос и различает статусы API редактора и внешнего сервиса.
 * @param registry - Реестр документируемых маршрутов.
 * @param security - Доступные способы авторизации.
 */
export function registerProjectHttpRequestTestPath(registry: OpenAPIRegistry, security: Array<Record<string, string[]>>): void {
  /** Описывает JSON-тело результата или ошибки маршрута. */
  const response = (description: string, schema: z.ZodType) => ({
    description, content: { 'application/json': { schema } },
  });
  registry.registerPath({
    method: 'post', path: '/api/projects/{id}/http-request-test', tags: ['projects'], security,
    summary: 'Проверить HTTP-запрос ноды',
    description: 'Выполняет один реальный запрос к публичному адресу HTTP(S) с тестовыми переменными. Редактор передаёт текущие настройки HTTP-ноды. Проверка не продолжает сценарий и не записывает переменные бота. ' +
      'Перенаправления возвращаются как исходный ответ 3xx. Пакетный режим недоступен. При получении ответа сервис возвращает 200, а статус внешнего API помещает в поле status, в том числе для 4xx и 5xx. ' +
      'Для getMe укажите адрес https://api.telegram.org/bot{BOT_TOKEN}/getMe и ID бота проекта в tokenId. Из тела ответа убираются распознанные учётные данные. Последний результат хранится в браузере пользователя. ' +
      'Требуется доступ к проекту. Для PAT требуется scope write, для cookie-запроса действует проверка CSRF. Квота API — 12 проверок за 60 секунд на пользователя. Пределы внешнего запроса и ответа — по 128 КиБ, адреса — 8192 байта, заголовков запроса — 64 и 16 КиБ в сумме. Максимальное время проверки — 15 секунд.',
    request: { params: DatabaseProjectIdParamsSchema, body: { required: true,
      content: { 'application/json': { schema: httpTestInput, example: {
        nodeId: 'get-me', data: { httpRequestMethod: 'GET', httpRequestUrl: 'https://api.telegram.org/bot{BOT_TOKEN}/getMe' }, tokenId: 7,
      } } },
    } },
    responses: {
      200: response('Ответ проверяемого сервиса, включая его HTTP-статус, время получения и тело', httpTestResult),
      400: response('Неподдерживаемая конфигурация запроса или недопустимый адрес', httpTestError),
      401: response('Требуется авторизация', UnauthorizedSchema),
      403: response('Нет доступа к проекту, у PAT нет права записи или отклонён источник cookie-запроса', z.union([httpTestError, MessageErrorSchema, ErrorBodySchema])),
      404: response('Проект или выбранное подключение бота не найдено', z.union([httpTestError, MessageErrorSchema])),
      413: response('Ответ внешнего сервиса превышает 128 КиБ. Частичное тело не возвращается', httpTestError),
      429: response('Слишком много запросов к редактору', z.union([httpTestError, MessageErrorSchema, ErrorBodySchema])),
      500: response('Внутренняя ошибка редактора при проверке запроса', httpTestError),
      502: response('Не удалось получить ответ от внешнего сервиса', httpTestError),
      503: response('База проекта временно недоступна', MessageErrorSchema),
      504: response('Истекло время проверки', httpTestError),
    },
  });
}
