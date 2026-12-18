/** @fileoverview Публичный контракт защищённых API-коллекций проекта. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { ErrorBodySchema, MessageErrorSchema, UnauthorizedSchema } from '../schemas/common';
import { DatabaseProjectIdParamsSchema } from '../schemas/database';
import { collectionDetail, collectionDocument, collectionError, collectionExample, collectionMeta } from '../schemas/api-collections';
import { initialFields, operationQuery, operationTemplate } from '../schemas/api-collection-operation';

/**
 * Описывает ответ с JSON-телом.
 * @param description - Результат запроса.
 * @param schema - Схема тела.
 * @returns Контракт ответа.
 */
function jsonResponse(description: string, schema: z.ZodType) {
  return { description, content: { 'application/json': { schema } } };
}

/**
 * Регистрирует каталог, импорт, просмотр операций и экспорт в файл проекта.
 * @param registry - Реестр Swagger приложения.
 * @param security - Способы авторизации в API проекта.
 * @returns Ничего.
 */
export function registerApiCollectionsPaths(registry: OpenAPIRegistry, security: Array<Record<string, string[]>>): void {
  const path = '/api/projects/{id}/api-collections';
  const request = { params: DatabaseProjectIdParamsSchema };
  const collectionParams = DatabaseProjectIdParamsSchema.extend({
    /** UUID коллекции внутри проекта. */
    collectionId: z.string().uuid().openapi({ description: 'UUID из ответа на импорт или списка коллекций' }),
  });
  const common = { tags: ['api-collections'], security };
  const errors = {
    400: jsonResponse('Неверный идентификатор', collectionError),
    401: jsonResponse('Требуется авторизация', UnauthorizedSchema),
    403: jsonResponse('Нет доступа к проекту', MessageErrorSchema),
    404: jsonResponse('Проект не найден при административном доступе', MessageErrorSchema),
    500: jsonResponse('Ошибка хранилища коллекций', collectionError),
    503: jsonResponse('Временная недоступность сервиса', MessageErrorSchema),
  };
  registry.registerPath({
    ...common, method: 'get', path, request,
    summary: 'Список API-коллекций проекта',
    description: 'Для нового проекта возвращается пустой массив items.',
    responses: { ...errors, 200: jsonResponse('Метаданные коллекций', z.object({
      /** Сохранённые в данном проекте коллекции. */
      items: z.array(collectionMeta),
    })) },
  });
  registry.registerPath({
    ...common, method: 'post', path,
    summary: 'Импортировать документ OpenAPI',
    description: 'Передайте один JSON-файл OpenAPI 3.0.x или 3.1.x в UTF-8. Лимиты включительны: 2 МиБ, 2 000 операций, глубина 64 и 100 000 элементов дерева. Ссылки должны разрешаться внутри файла. Суммарный размер карточек операций после раскрытия ссылок ограничен 16 МиБ. Подтверждение в интерфейсе вызывает этот POST после локального предпросмотра. Для PAT требуется право write. При входе по cookie действуют права участника проекта и проверка CSRF.\n\n' +
      '```bash\ncurl -b cookies.txt "http://localhost:5000/api/projects/42/api-collections" -H "Content-Type: application/json" --data-binary @stock.json\n```',
    request: { ...request, body: { required: true, content: { 'application/json': { schema: collectionDocument, example: collectionExample } } } },
    responses: { ...errors,
      200: jsonResponse('Этот файл уже сохранён в проекте, возвращён тот же ID', collectionMeta),
      201: jsonResponse('Коллекция создана', collectionMeta),
      400: jsonResponse('Неверный идентификатор, пустое тело, некорректный JSON или повреждённый UTF-8', collectionError),
      403: jsonResponse('Нет доступа к проекту, у PAT нет права write (AGENT_WRITE_REQUIRED) или отклонён источник cookie-запроса', z.union([collectionError, MessageErrorSchema, ErrorBodySchema])),
      413: jsonResponse('Тело превышает 2 МиБ', collectionError),
      415: jsonResponse('Требуется application/json с необязательным charset=utf-8 и без сжатия', collectionError),
      422: jsonResponse('Недопустимый документ, ссылка или превышен лимит структуры', collectionError),
    },
  });
  registry.registerPath({
    ...common, method: 'get', path: path + '/export', request,
    summary: 'Прочитать коллекции для экспорта проекта',
    description: 'Возвращает переносимые документы для поля apiCollections в JSON проекта.',
    responses: { ...errors, 200: jsonResponse('Пакет очищенных документов', z.object({
      /** Документы для импорта коллекций в целевой проект. */
      apiCollections: z.array(collectionDocument),
      /** Настройки отображения общих операций без значений параметров. */
      builtinApiSettings: z.array(z.object({
        /** Постоянный идентификатор встроенного API. */
        collectionId: z.string().uuid(),
        /** Шаблон пути операции. */
        path: z.string(),
        /** Метод HTTP. */
        method: z.string(),
        /** Имена и расположение выбранных полей. */
        fields: z.array(z.object({
          /** Источник параметра. */
          in: z.string(),
          /** Имя параметра. */
          name: z.string(),
        })),
      })),
    })) },
  });
  registry.registerPath({
    ...common, method: 'get', path: path + '/{collectionId}',
    summary: 'Прочитать операции API-коллекции',
    request: { params: collectionParams },
    responses: { ...errors, 200: jsonResponse('Коллекция с операциями и предупреждениями', collectionDetail),
      404: jsonResponse('В проекте нет этой коллекции либо администратор запросил отсутствующий проект', z.union([collectionError, MessageErrorSchema])) },
  });
  registry.registerPath({
    ...common, method: 'get', path: path + '/{collectionId}/operation',
    summary: 'Получить шаблон одной операции',
    description: 'Передайте метод и точный шаблон пути из коллекции, например ?method=GET&path=%2Fstock. parameters описывает расположение, тип, обязательность и доступные пояснения полей. Для query-параметров и заголовков enumValues при наличии содержит полный список вариантов со скалярными типами исходной схемы. ' +
      'В documentationUrl возвращается абсолютная HTTP(S)-ссылка из operation.externalDocs.url без встроенных учётных данных и распознанных секретов. Вместе с ней может приходить documentationDescription из operation.externalDocs.description. Если подходящей ссылки нет, оба поля опускаются. Получение шаблона не обращается к сайту документации. ' +
      'В serverPathParameters возвращаются доступные пояснения к переменным пути первого сервера, например Bot Token для {token} в /bot{token}. ' +
      'Массив responseStatuses содержит статусы выбранной операции для ветвления. Сначала идут точные коды 100–599 по возрастанию, затем диапазоны 1XX–5XX. Ключ default пропускается. Если кодов и диапазонов нет, поле опускается. ' +
      'В необязательном словаре responseDescriptions ключом служит точный код, диапазон или default, а значением — описание ответа из OpenAPI. Ключ default даёт подпись для «Иначе». Записи без описания пропускаются. ' +
      'Для выбранного формата тела requestBody содержит поля первого уровня и пояснение автора, если оно есть. Для поддерживаемых условных схем requiredRules задаёт дополнительные обязательные поля по значению другого свойства. В необязательном successResponse видны код ожидаемого успешного ответа, доступные описание, тип содержимого и до пяти имён полей JSON. Шаблон строится из сохранённого в проекте OpenAPI.',
    request: { params: collectionParams, query: operationQuery },
    responses: { ...errors,
      200: jsonResponse('Операция с типами полей, доступными enumValues для query и заголовков и справкой об успешном ответе', operationTemplate),
      400: jsonResponse('Неверный ID, метод или шаблон пути', collectionError),
      404: jsonResponse('Коллекция, операция либо административно запрашиваемый проект отсутствует', z.union([collectionError, MessageErrorSchema])),
    },
  });
  registry.registerPath({
    ...common, method: 'put', path: path + '/{collectionId}/operation/visible-fields',
    summary: 'Задать необязательные поля, видимые сразу',
    description: 'Передайте метод и точный шаблон пути в query. Например, ?method=POST&path=%2FsendMessage. Поле fields заменяет весь выбор для одной операции. Пустой список снимает выбор. Обязательные параметры видны всегда. В ответе у выбранных необязательных параметров появляется showInitially: true. При переносе проекта выбор сохраняется в x-botcraft-visible-fields на объекте операции OpenAPI. При входе по PAT требуется право write, а для cookie действует проверка CSRF.',
    request: { params: collectionParams, query: operationQuery, body: { required: true, content: {
      'application/json': { schema: initialFields, example: { fields: [{ in: 'query', name: 'chat_id' }] } },
    } } },
    responses: { ...errors,
      200: jsonResponse('Обновлённый шаблон операции с необязательным описанием успешного ответа в successResponse', operationTemplate),
      400: jsonResponse('Неверные идентификаторы, метод, путь или JSON', collectionError),
      403: jsonResponse('Нет доступа к проекту, у PAT нет права write (AGENT_WRITE_REQUIRED) или отклонён источник cookie-запроса', z.union([collectionError, MessageErrorSchema, ErrorBodySchema])),
      404: jsonResponse('Коллекция, операция либо административно запрашиваемый проект отсутствует', z.union([collectionError, MessageErrorSchema])),
      413: jsonResponse('Тело запроса или итоговый документ коллекции превышает 2 МиБ', collectionError),
      415: jsonResponse('Требуется несжатый application/json в UTF-8', collectionError),
      422: jsonResponse('Некорректный список, обязательный, повторяющийся или неизвестный параметр', collectionError),
    },
  });
}
