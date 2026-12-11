/** @fileoverview Общая схема снимка HTTP-ноды для пробного запроса и документации API. */
import { z } from 'zod';
import { nodeSchema } from '@shared/schema/tables/node-schema';

/** Собирает поля запроса без данных следующих нод и переменных сценария. */
const testData = nodeSchema.shape.data.pick({
  httpRequestUrl: true, httpRequestPathTemplate: true, httpRequestPathValues: true,
  httpRequestMethod: true, httpRequestOmittedParameters: true, httpCollectionOperation: true,
  httpRequestHeaders: true, httpRequestBody: true, httpRequestTimeout: true,
  httpRequestQueryParams: true, httpRequestBodyFormat: true, httpRequestAuthType: true,
  httpRequestAuthBearerToken: true, httpRequestAuthBasicUsername: true, httpRequestAuthBasicPassword: true,
  httpRequestAuthHeaderName: true, httpRequestAuthHeaderValue: true,
  httpRequestAuthQueryName: true, httpRequestAuthQueryValue: true, httpRequestBatchEnabled: true,
});

/** Проверяет снимок запроса, который открыт в панели, включая несохранённые поля. */
export const httpRequestTestInputSchema = z.object({
  /** Идентификатор ноды, открытой в редакторе. */
  nodeId: z.string().min(1).max(200),
  /** Снимок настроек отдельного HTTP-запроса. */
  data: testData,
  /** Временные значения для подстановки переменных сценария. */
  variables: z.record(z.string().min(1).max(200), z.unknown()).optional(),
  /** Идентификатор подключения Telegram внутри проекта. */
  tokenId: z.number().int().positive().max(2_147_483_647).optional(),
}).strict();
