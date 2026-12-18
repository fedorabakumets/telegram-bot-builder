/** @fileoverview Закрытие локального клиента брокера без отзыва сеанса Telegram. */
import { z } from 'zod';
import { callProjectTelegramBroker } from '../../bots/project-telegram-broker-client';

/** Брокер не подтвердил завершение работы клиента. */
export class DisconnectFailed extends Error {}

/**
 * Проверяет ответ брокера. Значение false означает, что клиент уже закрыт.
 * @param accountId - Проверенный идентификатор карточки проекта.
 * @returns Завершение операции после подтверждения от брокера.
 */
export async function closeClient(accountId: number): Promise<void> {
  try {
    const result = await callProjectTelegramBroker('disconnect', { accountId });
    z.object({ disconnected: z.boolean() }).parse(result);
  } catch {
    throw new DisconnectFailed();
  }
}
