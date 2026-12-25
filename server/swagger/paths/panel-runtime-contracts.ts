/** @fileoverview Настройки запуска, защищённые поля, загрузки бота и вход через Telegram. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { ProjectRestartJobSchema } from '../schemas/project-restart-job';
import { binary, id, operations, project, type Security } from './operation-contract';

const token = project + '/tokens/{tokenId}';
const flag = z.union([z.literal(0), z.literal(1)]);
const mode = z.enum(['direct', 'ondemand', 'process']);
const launch = z.object({ launchMode: z.enum(['polling', 'webhook']) }).strict();
const runtime = z.object({ sleepMode: z.enum(['direct', 'process']).nullable(), autoRestart: flag,
  maxRestartAttempts: z.number().int().min(1).max(10) });
const settings = z.object({
  saveIncomingMedia: flag, messagesRetentionDays: z.number(), contentCache: flag,
  logLevel: z.enum(['DEBUG', 'INFO', 'WARNING', 'ERROR']), catchAllHandlers: flag,
  trackUserBlocks: flag, trackGroupMembership: flag, protectContent: flag, webhookBaseUrl: z.string().max(2048).nullable(),
});

/**
 * Регистрирует настройки панели и публичные точки входа без запуска сервера.
 * @param registry - Реестр спецификации.
 * @param security - Доступ к проекту.
 * @returns Завершение регистрации.
 */
export function registerPanelRuntime(registry: OpenAPIRegistry, security: Security) {
  const add = operations(registry, security, 'project-bot');
  const errors = [429];
  for (const [path, name, response, body] of [
    [token + '/runtime-settings', 'режим работы бота', z.object({ mode }).passthrough(),
      z.object({ mode: z.union([mode, z.literal('inherit')]) }).strict()],
    [project + '/bot/launch-default', 'способ запуска ботов', launch.extend({
      inheritedCount: z.number(), overrideCount: z.number() }), launch],
    [project + '/bot/runtime-defaults', 'параметры перезапуска и сна', runtime.passthrough(), runtime.partial().strict()],
    [project + '/bot/setting-defaults', 'общие настройки ботов', settings.passthrough(), settings.partial().strict()],
  ] as const) {
    add('get', path, 'Прочитать ' + name, response, { errors });
    add('put', path, 'Изменить ' + name, response, { body, errors: [409, 429] });
  }
  add('put', project + '/bot/launch-inheritance', 'Восстановить наследование настроек для выбранных ботов',
    z.object({ inheritedCount: z.number() }), { body: z.object({ tokenIds: z.array(id).min(1).max(1000),
      setting: z.enum(['auto-restart', 'all']).optional() }).strict(), errors });
  add('post', '/api/projects/{id}/bot/restart-all/jobs', 'Поставить перезапуск ботов в очередь',
    ProjectRestartJobSchema, { status: 202, errors: [409, 429, 503] });
  for (const [suffix, name] of [['', 'токен бота'], ['/webhook-secret', 'секрет вебхука']]) {
    add('get', token + suffix + '/reveal', 'Показать владельцу ' + name, z.object({ value: z.string() }));
  }
  const auth = operations(registry, security, 'auth');
  const redirect = { status: 302, security: [], output: ['text/plain', 'text/html'], errors };
  auth('get', '/api/auth/telegram/start', 'Перенаправить на вход через Telegram', z.string(),
    { ...redirect, query: z.object({ return_to: z.string().optional() }) });
  auth('get', '/api/auth/telegram/callback', 'Завершить вход и перенаправить в приложение', z.string(),
    { ...redirect, query: z.object({ code: z.string(), state: z.string(), error: z.string() }).partial() });

  registry.registerComponent('securitySchemes', 'mediaRuntimeBearer', { type: 'http', scheme: 'bearer',
    description: 'Служебный токен проекта для среды бота. Для входящих фотографий требуется право записи.' });
  const media = operations(registry, security, 'media');
  const access = { security: [{ mediaRuntimeBearer: [] }], query: z.object({ projectId: id }) };
  media('post', '/api/runtime/media/incoming-photo', 'Загрузить фотографию Telegram в формате JPEG до 20 МБ',
    z.object({ id, url: z.string(), quotaExceeded: z.boolean().nullable() }),
    { ...access, input: 'image/jpeg', body: binary, errors: [400, 401, 413, 429, 502] });
  media('post', '/api/runtime/media/invoice-link', 'Создать подписанную ссылку на изображение счёта',
    z.object({ url: z.string(), expiresAt: z.number() }),
    { ...access, body: z.object({ url: z.string().max(8192) }), empty: [400, 401], errors: [422, 503] });
  media('get', '/api/runtime/media/invoice/{projectId}/{mediaId}', 'Получить изображение счёта по подписи', binary,
    { security: [], query: z.object({ expires: id, signature: z.string() }),
      output: ['image/jpeg', 'image/png'], empty: [403, 404, 422, 503] });
}
