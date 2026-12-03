/** @fileoverview Публичный шаблон одной операции коллекции для подготовки HTTP-запроса. */
import './common';
import { z } from 'zod';
import { safeOperationDocumentationUrl } from '../../../shared/api-collections/operation-documentation';
import { HTTP_REQUEST_METHODS, MAX_ENUM_OPTIONS, MAX_RESPONSE_DESCRIPTION_CHARS, MAX_VISIBLE_FIELDS } from '../../../shared/api-collections/types';

/** Методы исходящих операций в OpenAPI. */
export const collectionMethod = z.enum(HTTP_REQUEST_METHODS);

/** Общее описание поля параметра или тела запроса. */
const field = z.object({
  /** Имя из спецификации. */
  name: z.string(),
  /** Короткая подпись из title схемы, если она задана. */
  title: z.string().optional().openapi({ maxLength: 80, description: 'Короткая подпись из schema.title' }),
  /** Текстовое обозначение типа значения. */
  type: z.string(),
  /** Обязательно ли значение по схеме. */
  required: z.boolean().openapi({ description: 'Обязательность поля без учёта условных правил тела' }),
  /** Пояснение автора спецификации. */
  description: z.string().optional().openapi({ description: 'Пояснение из спецификации, если автор его указал' }),
  /** Признак чувствительного поля, распознанного при чтении спецификации. */
  sensitive: z.boolean().optional().openapi({ description: 'Поле распознано как чувствительное. Для такого query-параметра или заголовка API опускает список вариантов enumValues.', example: true }),
});

/** Обязательные параметры выбора операции из коллекции. */
export const operationQuery = z.object({
  /** Метод операции из списка каталога. */
  method: z.string().openapi({ description: `Допустимые методы без учёта регистра: ${HTTP_REQUEST_METHODS.join(', ')}`, example: 'GET' }),
  /** Исходный шаблон пути, включая фигурные скобки в именованных параметрах. */
  path: z.string().regex(/^\/[^?#]*$/).openapi({ description: 'Точный путь из схемы', example: '/stock' }),
});

/** Полный список необязательных полей, которые нужно сразу открыть в редакторе операции. */
export const initialFields = z.strictObject({
  /** Пустой список снимает все отметки. Обязательные поля всегда видны. */
  fields: z.array(z.strictObject({
    /** Расположение параметра в спецификации. */
    in: z.enum(['query', 'header']),
    /** Исходное имя параметра. */
    name: z.string().min(1).max(256),
  })).max(MAX_VISIBLE_FIELDS),
}).openapi('ApiCollectionVisibleFields');

/** Выбранная операция с унаследованными параметрами и описанием тела. */
export const operationTemplate = z.object({
  /** HTTP-метод в верхнем регистре. */
  method: collectionMethod,
  /** Шаблон пути из спецификации. */
  path: z.string(),
  /** Идентификатор операции у автора API. */
  operationId: z.string().optional(),
  /** Краткое описание операции. */
  summary: z.string().optional(),
  /** Внешняя документация операции, проверенная по общим правилам шаблона запроса. */
  documentationUrl: z.string().refine(value => safeOperationDocumentationUrl(value) !== undefined).optional().openapi({
    format: 'uri', description: 'Абсолютный адрес HTTP(S) из operation.externalDocs.url. Ссылки со встроенными учётными данными и распознанными секретами пропускаются.',
    example: 'https://docs.example.org/stock',
  }),
  /** Пояснение автора к ссылке на документацию операции. */
  documentationDescription: z.string().optional().openapi({
    description: 'Текст из operation.externalDocs.description, если он задан и доступен documentationUrl.',
    example: 'Как получить остаток товара по артикулу.',
  }),
  /** Шаблоны адресов серверов с учётом переопределений операции и пути. */
  servers: z.array(z.string()),
  /** Описания переменных шаблона, встречающихся в пути первого сервера. */
  serverPathParameters: z.array(z.object({
    /** Имя переменной из пути сервера. */
    name: z.string().min(1),
    /** Пояснение из описания этой переменной на сервере. */
    description: z.string().min(1),
  })).optional().openapi({ description: 'Подсказки из servers[].variables первого сервера для переменных его пути. Собственное описание параметра in: path имеет приоритет.', example: [{ name: 'token', description: 'Bot Token' }] }),
  /** Статусы выбранной операции в порядке сопоставления веток, включая диапазоны после точных кодов. */
  responseStatuses: z.array(z.string().regex(/^[1-5](?:[0-9]{2}|XX)$/)).min(1).max(505)
    .refine(statuses => new Set(statuses).size === statuses.length).optional().openapi({
      uniqueItems: true, description: 'Сначала по возрастанию идут объявленные коды 100–599, затем диапазоны 1XX–5XX. Ключ default пропускается. При отсутствии кодов и диапазонов поле опускается.',
      example: ['200', '204', '404', '4XX'],
    }),
  /** Краткие подписи ответов из OpenAPI для соответствующих веток условия, в том числе «Иначе». */
  responseDescriptions: z.record(z.string().regex(/^(?:[1-5](?:[0-9]{2}|XX)|default)$/),
    z.string().min(1).refine(text => text.trim() !== '' && Array.from(text).length <= MAX_RESPONSE_DESCRIPTION_CHARS)
      .openapi({ maxLength: MAX_RESPONSE_DESCRIPTION_CHARS }))
    .refine(descriptions => Object.keys(descriptions).length > 0).optional().openapi({
      minProperties: 1, maxProperties: 506,
      description: 'Описания объявленных ответов для точных кодов 100–599, диапазонов 1XX–5XX и default. При отсутствии описаний поле опускается.',
      example: { '404': 'Товар не найден', '4XX': 'Проверьте параметры запроса', default: 'Другой ответ' },
    }),
  /** Краткая справка об одном объявленном успешном ответе исходного API. */
  successResponse: z.object({
    /** Код или диапазон кода из OpenAPI, например 200 или 2XX. */
    status: z.string().regex(/^2(?:\d{2}|XX)$/).openapi({ example: '200', description: 'Код из схемы исходного API' }),
    /** Пояснение автора спецификации. */
    description: z.string().optional().openapi({ maxLength: 256 }),
    /** Описанный тип содержимого ответа. */
    mediaType: z.string().optional(),
    /** Имена до пяти полей верхнего уровня JSON. */
    fields: z.array(z.string().openapi({ maxLength: 256 })).max(5).optional(),
  }).optional().openapi({ description: 'Ожидаемый ответ по спецификации. Внешний запрос при чтении этой справки не выполняется.' }),
  /** Параметры выбранной операции с учётом параметров пути. */
  parameters: z.array(field.extend({
    /** Место передачи значения. */
    in: z.enum(['query', 'path', 'header', 'cookie']),
    /** Полный набор допустимых значений безопасного query-параметра или заголовка. */
    enumValues: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).max(MAX_ENUM_OPTIONS).optional().openapi({
      description: 'Полный список вариантов со скалярными JSON-типами. Для чувствительных значений или вариантов, которые передаются одинаковой строкой, список опускается.',
      /** В OpenAPI 3.0 null разрешается через nullable на схеме конкретного типа. */
      items: { anyOf: [{ type: 'string', nullable: true }, { type: 'number' }, { type: 'boolean' }] },
    }),
    /** Необязательное поле, видимое сразу при открытии свойств. */
    showInitially: z.literal(true).optional().openapi({ description: 'Появляется только у выбранного необязательного query-параметра или заголовка' }),
  })),
  /** Сведения о формате тела и полях верхнего уровня. */
  requestBody: z.object({
    /** Требует ли операция тело запроса. */
    required: z.boolean(),
    /** Пояснение ко всему телу запроса. */
    description: z.string().optional(),
    /** Доступные форматы тела. */
    mediaTypes: z.array(z.string()),
    /** Формат, выбранный для подготовки полей. */
    mediaType: z.string().optional(),
    /** Поля верхнего уровня выбранной схемы тела. */
    fields: z.array(field),
    /** Условия обязательности полей первого уровня JSON. */
    requiredRules: z.array(z.object({
      /** Имя проверяемого свойства. */
      field: z.string(),
      /** Скалярное значение, с которым сравнивается свойство. */
      equals: z.union([z.string(), z.number(), z.boolean()]).nullable().openapi({
        anyOf: [{ type: 'string', nullable: true }, { type: 'number' }, { type: 'boolean' }],
      }),
      /** Выбор ветки при отсутствии свойства в теле запроса. */
      matchesWhenMissing: z.boolean().openapi({ description: 'При отсутствии свойства true выбирает thenRequired, false — elseRequired' }),
      /** Имена дополнительных обязательных полей при совпадении. */
      thenRequired: z.array(z.string()),
      /** Имена дополнительных обязательных полей при несовпадении. */
      elseRequired: z.array(z.string()),
    })).optional(),
  }).optional(),
}).refine(operation => operation.documentationDescription === undefined || operation.documentationUrl !== undefined, {
  path: ['documentationDescription'], message: 'Пояснение к внешней документации требует ссылки на неё.',
}).openapi('ApiCollectionOperationTemplate', {
  /** OpenAPI 3.0 выражает зависимость одного поля от другого через альтернативы. */
  anyOf: [{ required: ['documentationUrl'] }, { not: { required: ['documentationDescription'] } }],
});
