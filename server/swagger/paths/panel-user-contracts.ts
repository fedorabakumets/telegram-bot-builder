/** @fileoverview Контракты импорта, очистки аудитории, материалов диалога и проверок. */
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { importUsersBodySchema } from '../../../shared/import-users-schema';
import { binary, id, operations, project, type Security } from './operation-contract';

const count = z.number().int().nonnegative();
const counts = z.object({ people: count, botRecords: count }).strict();
const scope = z.object({ tokenId: id.optional() });
const profile = scope.extend({ isGroup: z.enum(['true', 'false']).optional() });
const timestamp = z.string().nullable();
const item = z.object({ messageId: id, tokenId: id.nullable(), createdAt: timestamp,
  photos: z.array(z.object({ id, name: z.string() })), links: z.array(z.string()) });

/**
 * Регистрирует действия с пользователями и проверками проекта.
 * @param registry - Реестр спецификации.
 * @param security - Доступ к проекту.
 * @returns Завершение регистрации.
 */
export function registerPanelUsers(registry: OpenAPIRegistry, security: Security) {
  const users = operations(registry, security, 'users');
  users('get', project + '/bot-audience-counts', 'Получить размер аудитории каждого бота',
    z.array(z.object({ token_id: id, total_users: count })), { errors: [429] });
  users('post', project + '/users/import', 'Проверить импорт пользователей или записать при apply=true',
    z.object({ total: count, created: count, updated: count, unchanged: count, applied: z.boolean() }),
    { body: importUsersBodySchema });
  for (const [filter, title] of [['without-private-messages', 'пользователей без личных сообщений'],
    ['deleted-accounts', 'удалённые аккаунты Telegram']]) {
    const path = project + '/users/' + filter;
    users('get', path, 'Подсчитать ' + title, counts, { query: scope });
    users('delete', path, 'Удалить ' + title + ' после подтверждения количества записей', counts,
      { query: scope, body: counts, errors: [409] });
  }
  const dialogs = operations(registry, security, 'dialogs');
  const content = project + '/dialog-profiles/{userId}/content';
  dialogs('get', content, 'Прочитать фотографии и ссылки профиля',
    z.object({ items: z.array(item), beforeId: id.nullable() }), { query: profile.extend({ beforeId: id.optional() }), errors: [429] });
  dialogs('get', content + '/media/{mediaId}', 'Скачать фотографию из профиля', binary,
    { output: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], query: profile,
      errors: [429], empty: [400, 404, 422, 500, 503] });
  dialogs('get', project + '/dialog-users/{userId}/profile-bots', 'Получить ботов пользователя и даты активности',
    z.object({ registeredAt: timestamp, lastInteraction: timestamp,
      botMemberships: z.array(z.object({ tokenId: id }).passthrough()) }), { errors: [429] });
  dialogs('get', project + '/users/{userId}/groups', 'Прочитать группы пользователя',
    z.object({ groups: z.array(z.object({ groupId: z.string(), name: z.string(), chatType: z.string(), tokenId: id.nullable() }).passthrough()) }));

  const check = operations(registry, security, 'checks');
  const history = project + '/check-history';
  const query = scope.extend({ kind: z.enum(['private-chats', 'telegram-bots']) });
  const run = z.object({ id: z.string(), kind: query.shape.kind }).passthrough();
  const records = z.array(z.object({}).passthrough());
  check('get', history, 'Прочитать историю проверок', z.object({ items: z.array(run), nextCursor: timestamp }),
    { query: query.partial().extend({ cursor: z.string().max(512).optional(), limit: id.max(50).default(20) }) });
  check('delete', history, 'Очистить историю выбранного вида проверок', z.object({ deleted: count }), { query });
  check('get', history + '/{runId}', 'Получить результаты проверки',
    z.object({ run, details: z.union([z.object({ items: records }), z.object({ jobs: records })]) }),
    { params: { runId: z.string().regex(/^(chat-job|chat-batch|telegram-bots):[1-9]\d*$/) } });
  const schedule = z.object({ enabled: z.boolean(), every: id.max(10080),
    unit: z.enum(['minute', 'hour', 'day', 'week', 'month']), firstAt: z.string().datetime({ offset: true }) });
  const current = z.object({ schedule: schedule.passthrough().nullable() });
  check('get', project + '/check-schedule', 'Прочитать расписание проверок', current, { query });
  check('put', project + '/check-schedule', 'Настроить расписание проверок', current, { query, body: schedule.strict() });
  const batches = project + '/chat-access-batches';
  const batch = z.object({ id, status: z.string() }).passthrough();
  check('post', batches, 'Запустить проверку чатов всех ботов', z.object({ batch }), { status: 201, errors: [409] });
  check('get', batches + '/active', 'Прочитать текущую проверку чатов', z.object({ batch: batch.nullable() }));
  check('post', batches + '/{batchId}/cancel', 'Остановить проверку чатов', z.object({ batch }));
  const bots = project + '/telegram-bot-checks';
  check('get', bots + '/active', 'Получить активную проверку ботов',
    z.object({ run: z.object({ id, total: count }).passthrough().nullable() }), { query: scope });
  const result = z.object({
    items: z.array(z.object({ tokenId: id, status: z.enum(['available', 'unavailable', 'error']) }).passthrough()),
    available: count, unavailable: count, errors: count,
  });
  check('post', bots, 'Проверить доступность ботов Telegram', result, {
    body: z.object({ tokenId: id.nullish() }).strict(), errors: [409],
    ndjson: z.object({ type: z.enum(['progress', 'complete']), result, total: count, runId: id }).passthrough(),
  });
}
