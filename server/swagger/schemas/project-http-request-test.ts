/** @fileoverview Общие схемы тестирования HTTP-ноды с примерами для справочника API. */
import './common';
import { z } from 'zod';
import { httpRequestTestInputSchema } from '../../http-request-test/input';
import { httpRequestTestErrorSchema, httpRequestTestResultSchema } from '../../../shared/http-request-test';

/** Текущие настройки ноды, отдельный тестовый контекст и выбранное подключение Telegram. */
export const httpTestInput = z.object(httpRequestTestInputSchema.shape).openapi('HttpRequestTestInput', {
  description: 'nodeId обозначает ноду в редакторе, в том числе ещё не сохранённую. data — текущие настройки запроса. variables — JSON-объект тестовых переменных. tokenId — числовой ID подключения бота в этом проекте.',
});

/** Фактический результат одиночного HTTP-запроса, принятый от внешнего сервиса. */
export const httpTestResult = z.object(httpRequestTestResultSchema.shape).openapi('HttpRequestTestResult', {
  description: 'status — код внешнего сервиса, durationMs — длительность запроса в миллисекундах, capturedAt — время получения. Если тело удалось прочитать как JSON, format равен json, иначе text.',
  example: { status: 200, durationMs: 180, capturedAt: '2026-01-15T12:00:00.000Z', format: 'json',
    body: { ok: true, result: { id: 1001, is_bot: true, first_name: 'Демо', username: 'example_demo_bot' } } },
});

/** Ошибка проверки API редактора с публичным сообщением. */
export const httpTestError = z.object(httpRequestTestErrorSchema.shape).openapi('HttpRequestTestError');
