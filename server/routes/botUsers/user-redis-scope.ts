/** @fileoverview Сопоставление записи токена с очередью Telegram в Redis панели. */
import { resolveBotEnvVariables } from '../../bots/resolveBotEnvReference';
import { isRailwayProject, railwayBotEnvDefaults } from '../../bots/railway/railwayConfig';

/**
 * Проверяет область инвалидации без подключения к пользовательским адресам.
 * @param projectId - Проект после проверки прав.
 * @param tokenId - Внутренний идентификатор записи токена.
 * @returns Идентификаторы Telegram и владельца для учёта снимков старых групп воркеров.
 */
export async function userRedisScope(projectId: number, tokenId: number) {
  const panel = process.env.REDIS_URL;
  if (!panel) return null;
  const { storage } = await import('../../storages/storage');
  const token = await storage.getBotToken(tokenId);
  if (!token || token.projectId !== projectId) return null;
  const telegramId = Number(/^([1-9]\d*):/.exec(token.token)?.[1]);
  if (!Number.isSafeInteger(telegramId)) return null;

  /** Приоритет источников соответствует формированию окружения в buildBotEnvContent. */
  const overrides = resolveBotEnvVariables(await storage.getEnvVariables(tokenId))
    .filter(variable => variable.key === 'REDIS_URL');
  const fallback = isRailwayProject(projectId) ? railwayBotEnvDefaults().REDIS_URL : undefined;
  const address = overrides[0]?.value ?? fallback ?? panel;
  if (address !== panel || overrides.some(variable => variable.value !== panel)) return null;
  /** Читаем только ID владельца без содержимого сценария и настроек проекта. */
  const { pool } = await import('../../database/db');
  const owner = await pool.query('SELECT owner_id FROM bot_projects WHERE id=$1', [projectId]);
  if (!owner.rows.length) return null;
  const ownerId = owner.rows[0].owner_id == null ? null : Number(owner.rows[0].owner_id);
  if (ownerId !== null && !Number.isSafeInteger(ownerId)) return null;
  return { telegramBotId: telegramId, ownerId };
}
