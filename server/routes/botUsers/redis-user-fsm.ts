/** @fileoverview Точечное обновление данных диалога без изменения его шага и времени жизни. */
import { filterFsmData } from './filter-fsm-data';
import type { getRedisPublisher } from '../../redis/redisClient';

/** Достаточный набор команд, доступный также на изолированном тестовом соединении. */
export type DeletionRedis = Pick<NonNullable<ReturnType<typeof getRedisPublisher>>, 'eval' | 'get' | 'del' | 'publish'>;

/** Изменяет данные, только если с момента чтения бот не обновил их сам. */
const compareAndSet = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
  return 1
`;

/**
 * Очищает данные диалога указанного контакта либо отдельные пользовательские поля.
 * @param redis - Соединение платформы.
 * @param tokenId - Внутренний идентификатор бота.
 * @param userId - Идентификатор контакта.
 * @param key - Ключ переменной, null для очистки или false для удаления диалога.
 * @param extra - Список дополнительных совпадающих ключей из базы.
 */
export async function clearFsm(redis: DeletionRedis, tokenId: number, userId: string, key: string | null | false, extra?: string[]) {
  const name = `fsm:data:${tokenId}:${userId}`;
  if (key === false) {
    await redis.del(name, `fsm:state:${tokenId}:${userId}`);
    return;
  }
  if (key === null && !extra?.length) return;
  for (let attempt = 0; attempt < 4; attempt++) {
    const raw = await redis.get(name);
    if (!raw) return;
    const updated = filterFsmData(raw, key, extra);
    if (updated === raw || await redis.eval(compareAndSet, 1, name, raw, updated)) return;
  }
  throw new Error('Состояние диалога изменилось во время удаления');
}

/**
 * Удаляет все личные состояния бота, включая контакты без строки PostgreSQL.
 * @param redis - Соединение платформы.
 * @param tokenId - Внутренний идентификатор бота.
 */
export async function clearBotFsm(redis: DeletionRedis, tokenId: number) {
  for (const type of ['state', 'data']) {
    const prefix = `fsm:${type}:${tokenId}:`;
    let cursor = '0';
    do {
      const result = await redis.eval("return redis.call('SCAN',ARGV[1],'MATCH',ARGV[2],'COUNT',200)",
        0, cursor, prefix + '*') as [string, string[]];
      cursor = String(result[0]);
      const keys = result[1].filter(key => key.startsWith(prefix) && /^[1-9]\d*$/.test(key.slice(prefix.length)));
      if (keys.length) await redis.del(...keys);
    } while (cursor !== '0');
  }
}
