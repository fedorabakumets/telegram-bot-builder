/** @fileoverview Общий контракт ответа и ошибки ручной проверки HTTP-ноды в редакторе. */
import { z } from 'zod';

/** Последний полученный HTTP-ответ, доступный для просмотра и локального хранения. */
export const httpRequestTestResultSchema = z.object({
  /** Статус, полученный от проверяемого сервера. */
  status: z.number().int().min(100).max(599),
  /** Время выполнения запроса в миллисекундах. */
  durationMs: z.number().finite().nonnegative(),
  /** Уже очищенное сервером JSON-значение либо текст ответа. */
  body: z.unknown().refine(value => value !== undefined),
  /** Представление содержимого в панели проверки. */
  format: z.enum(['json', 'text']),
  /** Время получения в формате ISO 8601 с указанием часового пояса. */
  capturedAt: z.string().datetime({ offset: true }),
});

/** DTO последнего ответа между сервером, интерфейсом и локальным хранилищем. */
export type HttpRequestTestResult = z.infer<typeof httpRequestTestResultSchema>;

/** Безопасное описание ошибки проверки, пригодное для показа пользователю. */
export const httpRequestTestErrorSchema = z.object({
  /** Машиночитаемый код причины. */
  code: z.string(),
  /** Текст ошибки без реквизитов и содержимого исходящего запроса. */
  message: z.string(),
});
