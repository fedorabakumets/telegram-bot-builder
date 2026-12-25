/** @fileoverview Передаёт изолированному Redis настоящую команду панели из теста Python-воркера. */
import Redis from 'ioredis';
import { invalidateRedis } from '../invalidate-redis.ts';

const url = new URL(process.env.DEMAND_TEST_REDIS_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
  throw new Error('Для проверки цикла удаления нужен локальный Redis');
}
/** Не используем настройки панели и её подключение к базе данных. */
const redis = new Redis(url.toString(), { maxRetriesPerRequest: 1, connectTimeout: 3000 });
try {
  const result = await invalidateRedis(redis, JSON.parse(process.argv[2]));
  if (!result.invalidated) throw new Error('Redis не подтвердил удаление переменных');
} finally {
  redis.disconnect();
}
