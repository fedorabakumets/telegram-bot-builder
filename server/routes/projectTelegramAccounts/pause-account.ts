/** @fileoverview Пауза и возобновление работы подтверждённой сессии без удаления данных. */
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { TelegramAccountBotsBusyError } from '../../database/ensure-account-bots-stopped';
import { setTelegramAccountPaused } from '../../database/set-telegram-account-paused';
import {
  ProjectTelegramAccountAuthorizationRequiredError, ProjectTelegramAccountCutoverActiveError,
} from '../../database/project-telegram-accounts-store';
import { reserveAccountOperation } from './account-operation';
import { closeClient, DisconnectFailed } from './close-account-client';
import { personalAccountOwner } from './personal-account-request';

/** Целевое состояние определяет маршрут, клиент передаёт пустой объект. */
const empty = z.object({}).strict();

/**
 * Меняет доступность сессии только для лично вошедшего владельца проекта.
 * @param paused - Признак паузы после успешной операции.
 * @returns Обработчик запроса без выдачи реквизитов аккаунта.
 */
export function pauseAccount(paused: boolean): RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (!personalAccountOwner(req)) {
      res.status(403).json({ message: 'Требуется личный вход владельца проекта' });
      return;
    }
    if (!empty.safeParse(req.body).success) {
      res.status(400).json({ message: 'Отправьте пустой объект без дополнительных параметров' });
      return;
    }
    const project = Number(req.params.projectId), account = Number(req.params.accountId);
    const release = reserveAccountOperation(project, account, res);
    if (!release) return;
    try {
      const found = await setTelegramAccountPaused(project, account, paused, () => closeClient(account));
      if (found) res.json({ success: true });
      else res.status(404).json({ message: 'Аккаунт не найден' });
    } catch (error) {
      if (error instanceof DisconnectFailed) {
        res.status(503).json({ message: 'Не удалось подтвердить остановку клиента Telegram. Повторите позже.' });
      } else if (error instanceof TelegramAccountBotsBusyError || error instanceof ProjectTelegramAccountAuthorizationRequiredError) {
        res.status(409).json({ message: error.message });
      } else if (error instanceof ProjectTelegramAccountCutoverActiveError) {
        res.status(409).json({ message: 'Выполняется перенос Telegram-аккаунтов, повторите позже' });
      } else {
        res.status(500).json({ message: 'Не удалось изменить состояние сессии Telegram' });
      }
    } finally {
      release();
    }
  };
}
