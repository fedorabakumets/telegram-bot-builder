/** @fileoverview Подтверждённое отключение или удаление Telegram-аккаунта из проекта. */
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { closeClient, DisconnectFailed } from './close-account-client';
import { cancelProjectTelegramPhoneAuth } from '../../bots/project-telegram-accounts/phone-auth';
import { disconnectProjectTelegramAccount, TelegramAccountBotsBusyError } from '../../database/disconnect-project-telegram-account';
import { ProjectTelegramAccountBindingLockedError, ProjectTelegramAccountCutoverActiveError } from '../../database/project-telegram-accounts-store';
import { reserveAccountOperation } from './account-operation';
import { personalAccountOwner } from './personal-account-request';

/** Удаление невозможно инициировать пустым телом или строковым флагом. */
const confirmation = z.object({ confirm: z.literal(true) }).strict();

/**
 * Проверяет личный вход и передаёт в транзакцию только идентификаторы из проверенного пути.
 * @param action - Операция из маршрута, не из пользовательского тела.
 * @returns Обработчик после общей проверки проекта и владельца.
 */
export function disconnectAccount(action: 'disconnect' | 'delete'): RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    const owner = personalAccountOwner(req);
    if (!owner) {
      res.status(403).json({ message: 'Требуется личный вход владельца проекта' });
      return;
    }
    if (!confirmation.safeParse(req.body).success) {
      res.status(400).json({ message: 'Подтвердите действие с аккаунтом' });
      return;
    }
    const projectId = Number(req.params.projectId);
    const accountId = Number(req.params.accountId);
    const release = reserveAccountOperation(projectId, accountId, res);
    if (!release) return;
    try {
      const changed = await disconnectProjectTelegramAccount(projectId, accountId, action, () => closeClient(accountId));
      if (!changed) {
        res.status(404).json({ message: 'Аккаунт не найден' });
        return;
      }
      cancelProjectTelegramPhoneAuth(`${owner}:${projectId}:${accountId}`);
      res.json({ success: true });
    } catch (error) {
      if (error instanceof DisconnectFailed) {
        res.status(503).json({ message: 'Не удалось подтвердить отключение клиента Telegram. Повторите позже.' });
      } else if (error instanceof TelegramAccountBotsBusyError) {
        res.status(409).json({ message: 'Остановите привязанных ботов и проверьте связь с исполнителем.' });
      } else if (error instanceof ProjectTelegramAccountCutoverActiveError || error instanceof ProjectTelegramAccountBindingLockedError) {
        res.status(409).json({ message: 'Из-за переноса Telegram-аккаунта действие недоступно.' });
      } else {
        res.status(500).json({ message: 'Не удалось завершить операцию с аккаунтом.' });
      }
    } finally {
      release();
    }
  };
}
