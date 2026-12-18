/** @fileoverview Безопасная смена сохранённого прокси без выхода из сессии Telegram. */
import { projectTelegramAccountBots as bindings } from '@shared/schema';
import { ensureBotsStopped, TelegramAccountBotsBusyError } from './ensure-account-bots-stopped';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { ProjectTelegramAccountProxyInput } from '@shared/project-telegram-accounts';
import { testProxyConnection } from '../bots/project-telegram-accounts/test-proxy-connection';
import { callProjectTelegramBroker } from '../bots/project-telegram-broker-client';
import { AccountProxyLibraryError, activateSavedProxy } from './account-proxy-library';
import { db } from './db';
import { telegramCutoverLockNamespace } from './project-telegram-account-cutover-journal';
import { assertProjectTelegramAccountEditable } from './project-telegram-account-edit-lock';
import { lockTelegramAccountProject } from './project-telegram-accounts-queries';

/**
 * Проверяет публичный адрес и туннель до закрытия старого клиента без отзыва ключа.
 * @param accountId - Аккаунт, чей клиент обслуживает брокер.
 * @param candidate - Сохранённые реквизиты выбранного прокси.
 * @returns Подтверждение готовности к смене маршрута.
 */
async function prepareSwitch(accountId: number, candidate: ProjectTelegramAccountProxyInput): Promise<void> {
  try {
    await testProxyConnection(candidate);
  } catch {
    throw new AccountProxyLibraryError('Новый прокси не открыл соединение с Telegram. Настройки не изменены.');
  }
  try {
    /** Значение false означает, что клиент уже закрыт. */
    const result = await callProjectTelegramBroker('disconnect', { accountId });
    z.object({ disconnected: z.boolean() }).parse(result);
  } catch {
    throw new AccountProxyLibraryError('Не удалось подтвердить остановку клиента Telegram. Повторите позже.');
  }
}

/**
 * Меняет прокси с блокировкой запусков и привязок на время переключения.
 * @param projectId - Проверенный проект владельца.
 * @param accountId - Карточка с подтверждённой сессией.
 * @param proxyId - Идентификатор записи в списке этой карточки.
 * @returns Завершение транзакции без изменения самой сессии.
 */
export async function selectAccountProxy(projectId: number, accountId: number, proxyId: string): Promise<void> {
  await db.transaction(async tx => {
    const lock = await tx.execute<{ acquired: boolean }>(sql`
      SELECT pg_try_advisory_xact_lock(${telegramCutoverLockNamespace}::int, ${projectId}::int) AS acquired
    `);
    if (lock.rows[0]?.acquired !== true || !await lockTelegramAccountProject(tx, projectId)) {
      throw new AccountProxyLibraryError('Проект занят или недоступен. Повторите позже.');
    }
    await assertProjectTelegramAccountEditable(tx, projectId);
    /** Проверяем паузу под блокировкой до открытия тестового туннеля. */
    const verified = await tx.execute<{ paused: boolean }>(sql`
      SELECT paused FROM project_telegram_accounts
      WHERE project_id = ${projectId} AND id = ${accountId}
        AND session_verified IS TRUE AND session_secret IS NOT NULL FOR UPDATE
    `);
    if (!verified.rows.length) throw new AccountProxyLibraryError('Подключите аккаунт перед сменой прокси.');
    if (verified.rows[0].paused) throw new AccountProxyLibraryError('Возобновите сессию перед сменой прокси.');
    /** Привязки сохраняются. Завершённый перенос допускает смену маршрута без изменения связей. */
    const bots = await tx.select({ tokenId: bindings.botTokenId }).from(bindings)
      .where(and(eq(bindings.projectId, projectId), eq(bindings.accountId, accountId))).for('update');
    try {
      await ensureBotsStopped(tx, projectId, bots.map(bot => bot.tokenId));
    } catch (error) {
      if (!(error instanceof TelegramAccountBotsBusyError)) throw error;
      throw new AccountProxyLibraryError('Не удалось подтвердить остановку всех привязанных ботов. Остановите их перед сменой прокси. Отвязывать ботов не нужно.');
    }
    await activateSavedProxy(tx, projectId, accountId, proxyId, candidate => prepareSwitch(accountId, candidate));
  });
}
