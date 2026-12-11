/**
 * @fileoverview Параметры шаблона http-request — HTTP запрос к внешнему API.
 * @module templates/http-request/http-request.params
 */

import type { HTTP_REQUEST_METHODS } from '@shared/api-collections/types';

/** HTTP-метод исходящего запроса, выбранного вручную или из коллекции. */
export type HttpRequestMethod = (typeof HTTP_REQUEST_METHODS)[number];

/** Тип аутентификации */
export type HttpRequestAuthType = 'none' | 'basic' | 'bearer' | 'header' | 'query';

/** Формат тела запроса */
export type HttpRequestBodyFormat = 'json' | 'form-urlencoded' | 'raw';

/** Формат ответа: autodetect — автоопределение, json — JSON, text — текст, file — бинарный файл в base64, xml — XML→dict */
export type HttpRequestResponseFormat = 'autodetect' | 'json' | 'text' | 'file' | 'xml';

/** Происхождение фрагментов пути, которые редактор связал с полями HTTP-ноды. */
export interface HttpBoundPath {
  /** Исходная часть перед путём. */
  prefix: string;
  /** Неизменённые query и фрагмент после пути. */
  suffix: string;
  /** Части пути с источником каждого значения: текст URL, введённый литерал или переменная. */
  parts: Array<['text' | 'literal' | 'variable', string, 'token'?]>;
  /** Переменная текущего пользователя для исходного значения token. */
  tokenVariable?: string;
}

/** Параметры шаблона HTTP-запроса. */
export interface HttpRequestTemplateParams {
  /** Уникальный идентификатор узла */
  nodeId: string;
  /** Безопасное имя функции (без спецсимволов) */
  safeName: string;
  /** URL запроса, поддерживает переменные {var} */
  url?: string;
  /** Разметка явно привязанных полей в текущем исполняемом адресе. */
  boundPath?: HttpBoundPath;
  /** HTTP метод */
  method?: HttpRequestMethod;
  /** JSON строка с заголовками */
  headers?: string;
  /** JSON строка с телом запроса */
  body?: string;
  /** Таймаут в секундах */
  timeout?: number;
  /** Имя переменной для сохранения ответа */
  responseVariable?: string;
  /** Имя переменной для HTTP статус кода */
  statusVariable?: string;
  /** ID узла для автоперехода */
  autoTransitionTo?: string;
  /** Существует ли целевой узел автоперехода */
  autoTransitionTargetExists?: boolean;
  /** Для одиночного запроса разделяет основной успешный ответ и ошибку. */
  routingMode?: 'after_request' | 'success_error';
  /** Идентификатор узла при ошибке основного запроса. */
  errorTarget?: string;
  /** Присутствует ли ошибочная цель в генерируемом проекте. */
  errorTargetExists?: boolean;
  /** Тип аутентификации: none, basic, bearer, header, query */
  authType?: HttpRequestAuthType;
  /** Bearer токен */
  authBearerToken?: string;
  /** Basic auth логин */
  authBasicUsername?: string;
  /** Basic auth пароль */
  authBasicPassword?: string;
  /** Имя заголовка для header auth */
  authHeaderName?: string;
  /** Значение заголовка для header auth */
  authHeaderValue?: string;
  /** Имя query параметра для query auth */
  authQueryName?: string;
  /** Значение query параметра для query auth */
  authQueryValue?: string;
  /** Query параметры в формате JSON строки [{key, value}] */
  queryParams?: string;
  /** Формат тела запроса: json, form-urlencoded, raw */
  bodyFormat?: HttpRequestBodyFormat;
  /** Формат ответа: autodetect, json, text, file (base64-объект) или xml (XML→dict) */
  responseFormat?: HttpRequestResponseFormat;
  /** Не падать при HTTP ошибках 4xx/5xx */
  ignoreHttpErrors?: boolean;
  /** Игнорировать SSL сертификат */
  ignoreSsl?: boolean;
  /** Следовать редиректам */
  followRedirects?: boolean;
  /** Включить пагинацию */
  enablePagination?: boolean;
  /** Режим пагинации: interactive — кнопки Далее/Назад, fetch_all — собрать все страницы */
  paginationMode?: 'interactive' | 'fetch_all';
  /** Имя переменной offset для интерактивной пагинации */
  paginationOffsetVar?: string;
  /** Поле с общим количеством записей в ответе API */
  paginationTotalField?: string;
  /** Поле с массивом элементов в ответе API */
  paginationItemsField?: string;
  /** Количество элементов на страницу */
  paginationLimit?: number;
  /** Максимальное количество страниц для режима fetch_all */
  paginationMaxPages?: number;
  /** JSON-путь для извлечения значения из ответа (поддерживает {переменные}) */
  responseJsonPath?: string;
  /** Переменная куда сохранить извлечённое по пути значение */
  responseExtractTo?: string;
  /** Включить batch-режим */
  enableBatch?: boolean;
  /** Переменная-источник с массивом */
  batchSource?: string;
  /** Имя элемента массива */
  batchItemVar?: string;
  /** Переменная для массива результатов */
  batchResultVariable?: string;
  /** Поля результата: [{key, value}] */
  batchResultFields?: Array<{key: string; value: string}>;
}
