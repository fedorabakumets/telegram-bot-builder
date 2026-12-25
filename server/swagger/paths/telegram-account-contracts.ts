/** @fileoverview Операции владельца проекта с Telegram-аккаунтами и заданиями переноса. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { binary, id, operations, project, type Security } from './operation-contract';

/** Идентификаторы групп переноса и привязываемых ботов ограничены типом integer PostgreSQL. */
const botId = id.max(2_147_483_647);
const root = project + '/telegram-accounts';
const path = root + '/{accountId}';
const empty = z.object({}).strict();
const ok = z.object({ ok: z.literal(true) });
const success = z.object({ success: z.literal(true) });
const nullable = z.string().nullable();
const connection = z.object({ state: z.enum(['active', 'inactive', 'unavailable']),
  checkedAt: nullable, source: z.literal('telegram') });
const proxy = z.object({ type: z.enum(['socks5', 'http']), host: z.string().min(1).max(253), port: id.max(65535),
  username: z.string().max(255).optional(), password: z.string().max(255).optional() }).strict();
const account = z.object({ id, projectId: id, name: z.string(), maskedPhone: nullable, telegramUserId: nullable,
  telegramName: nullable, telegramUsername: nullable, status: z.enum(['connected', 'disconnected']),
  paused: z.boolean(), botIds: z.array(botId), sessionKind: nullable,
  proxy: proxy.omit({ username: true, password: true }).extend({ hasPassword: z.boolean() }).nullable() });
const credentials = z.object({ apiId: z.union([id, z.string()]), apiHash: z.string() });
const passcode = z.string().max(256).optional();
const importBody = z.union([
  credentials.extend({ kind: z.literal('string-session'), sessionString: z.string() }),
  credentials.extend({ kind: z.literal('session'), fileBase64: z.string() }),
  credentials.partial().extend({ kind: z.literal('session-json'), fileBase64: z.string(), metadata: z.object({}).passthrough() }),
  z.object({ kind: z.literal('tdata'), passcode, files: z.array(z.object({ name: z.string(), fileBase64: z.string() })).min(1).max(24) }),
]);

/**
 * Описывает маршруты аккаунтов без чтения секретов или загрузки брокера.
 * @param registry - Реестр спецификации.
 * @param security - Доступ к проекту.
 * @returns Завершение регистрации.
 */
export function registerTelegramAccounts(registry: OpenAPIRegistry, security: Security) {
  const add = operations(registry, security, 'telegram-accounts');
  const errors = [409, 429];
  add('get', root, 'Получить аккаунты проекта', z.object({ enabled: z.literal(true), canManage: z.boolean(), accounts: z.array(account) }));
  add('post', root, 'Создать аккаунт проекта', account, { body: z.object({ name: z.string().min(1).max(100) }).strict(), status: 201, errors });
  add('delete', path, 'Удалить отключённый аккаунт', success, { errors });
  add('put', path + '/bots', 'Привязать ботов', account, { body: z.object({ botIds: z.array(botId).max(1000) }).strict(), errors });
  add('put', path + '/proxy', 'Заменить или отключить прокси', account, { body: z.object({ proxy: proxy.nullable() }).strict(), errors });
  for (const [action, title] of [['pause', 'Приостановить аккаунт'], ['resume', 'Возобновить работу аккаунта']]) {
    add('post', path + '/' + action, title, success, { body: empty, errors });
  }
  for (const [action, title] of [['disconnect', 'Отключить аккаунт'], ['delete', 'Удалить аккаунт вместе с сессией']]) {
    add('post', path + '/' + action, title, success, { body: z.object({ confirm: z.literal(true) }).strict(), errors: [...errors, 503] });
  }
  add('post', path + '/reveal', 'Показать владельцу одно поле подключения', z.object({ value: z.union([z.string(), id]) }),
    { body: z.object({ field: z.enum(['apiId', 'apiHash', 'sessionString', 'phone', 'proxyUsername', 'proxyPassword']) }).strict() });
  add('post', path + '/export-tdata', 'Выгрузить архив tdata', binary,
    { output: ['application/zip'], body: z.object({ passcode }).strict() });
  const refresh = { body: z.object({ refresh: z.boolean().default(false) }).strict(), errors: [...errors, 502] };
  add('post', path + '/connection-info', 'Проверить адрес подключения', connection.extend({ ip: nullable }), refresh);
  add('post', path + '/authorizations', 'Получить сеансы Telegram', connection.extend({ total: z.number(),
    sessions: z.array(z.object({ id: nullable, current: z.boolean(), device: z.string(), app: z.string(),
      platform: z.string(), ip: nullable, country: z.string(), region: z.string(), createdAt: nullable, lastActiveAt: nullable })) }), refresh);
  const confirm = z.literal(true);
  add('post', path + '/authorizations/revoke', 'Завершить выбранные сеансы', success,
    { body: z.union([z.object({ scope: z.literal('one'), sessionId: z.string().regex(/^[a-f0-9]{64}$/), confirm }).strict(),
      z.object({ scope: z.literal('all'), confirm }).strict()]), errors: [...errors, 502] });
  add('post', path + '/auth/send-code', 'Запросить код входа', ok.extend({ stage: z.literal('code') }),
    { body: credentials.extend({ phone: z.string() }), errors });
  const done = ok.extend({ stage: z.literal('done'), account });
  add('post', path + '/auth/sign-in', 'Подтвердить код входа', z.union([done, ok.extend({ stage: z.literal('password') })]),
    { body: z.object({ code: z.string().regex(/^\d{3,8}$/) }), errors });
  add('post', path + '/auth/sign-in-2fa', 'Завершить двухэтапный вход', done,
    { body: z.object({ password: z.string().min(1).max(1024) }), errors });
  const verified = z.union([done, ok.extend({ stage: z.literal('pending'), account, message: z.string() })]);
  add('post', path + '/import', 'Импортировать сессию', verified, { body: importBody, errors });
  add('post', path + '/auth/verify', 'Проверить сессию', verified, { errors });
  add('post', path + '/profile', 'Получить профиль Telegram', z.object({ phone: nullable }).passthrough(), { errors });
  add('post', path + '/spam-check', 'Проверить ограничения через SpamBot', z.object({ status: z.enum(['clear', 'review']),
    text: z.string(), checkedAt: z.string(), source: z.literal('SpamBot') }), { body: empty, errors });

  const proxies = path + '/proxies', catalog = root + '/proxy-catalog';
  const list = z.object({ proxies: z.array(z.object({ id: z.string() }).passthrough()) });
  const create = { body: z.object({ proxy }).strict(), status: 201, errors };
  add('get', proxies, 'Получить прокси аккаунта', list);
  add('post', proxies, 'Добавить прокси аккаунта', list, create);
  const selection = { body: empty, params: { proxyId: z.union([z.literal('legacy'), z.string().uuid()]) }, errors };
  add('delete', proxies + '/{proxyId}', 'Удалить прокси аккаунта', list, selection);
  add('post', proxies + '/{proxyId}/select', 'Выбрать прокси аккаунта', list, selection);
  add('get', catalog, 'Получить каталог прокси', list);
  add('post', catalog, 'Добавить прокси в каталог', z.object({ id: z.string() }), create);
  add('delete', catalog + '/{proxyId}', 'Удалить прокси из каталога', ok, { params: { proxyId: z.string() }, errors });
  add('put', proxies + '/from-catalog', 'Установить прокси из каталога', ok, { body: z.object({ id: z.string() }), errors });
  add('get', path + '/proxy-country', 'Определить страну прокси', z.object({ countryCode: nullable, source: z.string() }));
  add('post', path + '/proxy/check-connection', 'Проверить соединение с прокси',
    success.extend({ durationMs: z.number(), checkedAt: z.string() }).passthrough(), { body: empty, errors });
  add('post', path + '/proxy/test', 'Проверить публичный адрес без подключения', ok.extend({ message: z.string() }), { body: proxy, errors });

  const migration = root + '/migration/';
  const migrationId = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,127}$/i);
  const result = z.object({ migrationId, accountId: id, phase: z.string() });
  const records = z.array(z.object({}).passthrough());
  add('get', migration + 'preview', 'Просмотреть план переноса', z.object({ groups: records }).passthrough());
  add('get', migration + 'operations', 'Получить операции переноса', z.object({ canApply: z.boolean(),
    availabilityReason: z.string().optional(), operations: records }));
  add('post', migration + 'apply', 'Выполнить перенос', result, { body: z.object({ migrationId, groupId: botId }).strict(), errors });
  add('post', migration + 'rollback', 'Откатить перенос', result, { body: z.object({ migrationId }).strict(), errors });
}
