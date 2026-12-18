/** @fileoverview Схемы справочника для импорта OpenAPI и чтения коллекций проекта. */
import './common';
import { z } from 'zod';
import { collectionMethod } from './api-collection-operation';

/** Формат файла, который пользователь выбирает в панели элементов. */
export const collectionDocument = z.looseObject({
  /** Версия спецификации OpenAPI. */
  openapi: z.string().regex(/^3\.[01]\.(0|[1-9]\d*)$/),
  /** Паспорт описанного сервиса. */
  info: z.looseObject({
    /** Название коллекции. */
    title: z.string().min(1),
    /** Версия описываемого API. */
    version: z.string().min(1),
  }),
  /** Пути с операциями и общими параметрами. */
  paths: z.record(z.string(), z.looseObject({})),
}).openapi('ApiCollectionDocument');

/** Краткое описание записи в списке коллекций. */
export const collectionMeta = z.object({
  /** Встроенная коллекция из общей библиотеки. */
  builtin: z.boolean().optional(),
  /** Идентификатор записи проекта. */
  id: z.string().uuid(),
  /** Название сервиса из описания. */
  title: z.string(),
  /** Версия описываемого API. */
  apiVersion: z.string(),
  /** Версия формата OpenAPI. */
  openapiVersion: z.string(),
  /** Количество пар метода и пути. */
  operationCount: z.number().int().positive(),
  /** Время создания по UTC. */
  createdAt: z.string().datetime(),
}).openapi('ApiCollectionMeta');

/** Подробное представление коллекции для экрана каталога. */
export const collectionDetail = collectionMeta.extend({
  /** Адреса и шаблоны серверов. */
  servers: z.array(z.string()),
  /** Замечания к полноте описания. */
  warnings: z.array(z.string()),
  /** Операции, доступные в каталоге. */
  operations: z.array(z.looseObject({
    /** HTTP-метод. */
    method: collectionMethod,
    /** Шаблон пути. */
    path: z.string(),
    /** Идентификатор из загруженного описания. */
    operationId: z.string().optional(),
    /** Краткое описание из загруженного файла. */
    summary: z.string().optional(),
  })),
}).openapi('ApiCollectionDetail');

/** JSON-ошибка импорта или чтения коллекции. */
export const collectionError = z.object({
  /** Машиночитаемый код. */
  code: z.string(),
  /** Причина отказа в безопасном для отображения виде. */
  message: z.string(),
  /** Положение ошибки в исходном документе. */
  pointer: z.string().optional(),
}).openapi('ApiCollectionError');

/** Однофайловое описание API, пригодное для пробного импорта. */
export const collectionExample = {
  openapi: '3.1.0',
  info: { title: 'Склад', version: '1.0' },
  paths: { '/stock': { get: {
    operationId: 'getStock', summary: 'Получить остаток',
    parameters: [{ in: 'query', name: 'sku', required: true, description: 'Артикул товара', schema: { type: 'string' } }],
    responses: { '200': { description: 'Количество единиц в наличии' } },
  } } },
};
