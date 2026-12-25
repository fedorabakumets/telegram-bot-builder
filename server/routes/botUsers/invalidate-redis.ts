/** @fileoverview Согласованное уведомление работающего бота и отметка удаления для его снимка. */
import { randomUUID } from 'node:crypto';
import { clearBotFsm, clearFsm, type DeletionRedis } from './redis-user-fsm';

/** Параметры удаления только в подтверждённой области проекта и бота. */
export interface RedisDeletion {
  /** Идентификатор проекта. */
  projectId: number;
  /** Идентификатор записи токена в PostgreSQL. */
  tokenId: number;
  /** Числовой идентификатор Telegram, определяющий слот очереди. */
  telegramBotId: number;
  /** Владелец группы исполнителя в прежнем формате ключей. */
  ownerId?: number | null;
  /** Контакт или явная очистка всех пользователей бота. */
  userId: string;
  /** Строка для одного поля, null для всех переменных, отсутствие для удаления карточки. */
  key?: string | null;
  /** Имена удалённых переменных, которые могли попасть и в данные диалога. */
  deletedKeys?: string[];
}

/** Для существующего снимка отметка бессрочна. Без снимка сутки покрывают первую запись активного бота. */
const markDeletion = `
  local found = false
  for i = 1, #KEYS, 2 do
    if redis.call('EXISTS', KEYS[i]) == 1 then
      found = true
      redis.call('HSET', KEYS[i + 1], ARGV[1], ARGV[2])
      redis.call('PERSIST', KEYS[i + 1])
    end
  end
  redis.call('HSET', KEYS[2], ARGV[1], ARGV[2])
  if found then
    redis.call('PERSIST', KEYS[2])
  else
    redis.call('EXPIRE', KEYS[2], 86400)
  end
  return 1
`;

/**
 * Записывает намерение до отправки события, даже если подписчика сейчас нет.
 * @param redis - Соединение с той же базой Redis, что использует бот.
 * @param command - Идентификаторы и область удаления.
 * @returns Отдельные признаки записи и доставки подписчику.
 */
export async function invalidateRedis(redis: DeletionRedis, command: RedisDeletion) {
  const { projectId, tokenId, telegramBotId, userId, deletedKeys } = command;
  const key = command.key === undefined ? false : command.key;
  if (![projectId, tokenId, telegramBotId].every(id => Number.isSafeInteger(id) && id > 0) ||
      !(userId === '*' && key === false || /^[1-9]\d*$/.test(userId) && Number.isSafeInteger(Number(userId)))) {
    throw new Error('Некорректная область удаления');
  }
  /** Старые воркеры записывали идентификатор группы вместо номера проекта. */
  const groups = new Set([projectId, 0, -projectId]);
  if (command.ownerId && Number.isSafeInteger(command.ownerId)) groups.add(command.ownerId);
  const states = [...groups].map(group => `tbb:demand:{${telegramBotId}}:state:${group}:${tokenId}`);
  const id = randomUUID();
  /** Дубли из БД могут отсутствовать в снимке как объект, но остаться в нём плоскими ключами. */
  const extra = deletedKeys?.filter(name => name !== key);
  const event = { id, userId, key, ...(extra?.length ? { deletedKeys: extra } : {}) };
  const field = JSON.stringify(extra?.length ? [userId, key, extra] : [userId, key]);
  /** Каждый найденный снимок получает тот же UUID до возможного переноса в другую группу. */
  const keys = states.flatMap(state => [state, state + ':deletions']);
  const marked = await redis.eval(markDeletion, keys.length, ...keys, field, id);
  if (marked !== 1) throw new Error('Не удалось записать удаление в Redis');
  const results = await Promise.allSettled([
    userId === '*' ? clearBotFsm(redis, tokenId) :
      clearFsm(redis, tokenId, userId, key, extra),
    redis.publish(`variables:delete:${projectId}:${tokenId}`, JSON.stringify(event)),
  ]);
  const [fsm, sent] = results;
  return { invalidated: fsm.status === 'fulfilled' && sent.status === 'fulfilled',
    notified: sent.status === 'fulfilled' && sent.value > 0 };
}
