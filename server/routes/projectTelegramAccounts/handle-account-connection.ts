/** @fileoverview Согласование запросов подключения с паузой и отключением Telegram-аккаунта. */
import type { Request, RequestHandler } from 'express';
import { ProjectTelegramInputError } from '../../bots/project-telegram-accounts/input';
import {
  DuplicateProjectTelegramSessionError, getProjectTelegramAccount, ProjectTelegramSessionReplacementError,
} from '../../database/project-telegram-accounts-store';
import { getOwnerIdFromRequest } from '../../telegram/auth-middleware';
import { reserveAccountOperation } from './account-operation';

/** Идентификаторы карточки и пользователя для этапов авторизации. */
export interface ConnectionScope {
  /** Проект, проверенный предварительным обработчиком. */
  projectId: number;
  /** Карточка в указанном проекте. */
  accountId: number;
  /** Ключ временной авторизации для текущего владельца. */
  key: string;
}

/**
 * Формирует изолированный ключ последовательности авторизации.
 * @param req - Запрос после проверки URL и прав владельца.
 * @returns Идентификаторы карточки и ключ последовательности.
 */
function connectionScope(req: Request): ConnectionScope {
  const projectId = Number(req.params.projectId);
  const accountId = Number(req.params.accountId);
  return { projectId, accountId, key: `${getOwnerIdFromRequest(req)}:${projectId}:${accountId}` };
}

/**
 * Проверяет существование карточки и преобразует только известные ошибки в ответы API.
 * @param run - Операция сессии или прокси.
 * @returns Обработчик защищённого маршрута.
 */
export function handleConnection(run: (scope: ConnectionScope, body: unknown) => Promise<unknown>): RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const scope = connectionScope(req);
    /** Удаление не должно опередить запись результата авторизации. */
    const release = reserveAccountOperation(scope.projectId, scope.accountId, res);
    if (!release) return;
    try {
      /** Проверяем состояние после резервирования, до чтения секретов и открытия соединения. */
      const account = await getProjectTelegramAccount(scope.projectId, scope.accountId);
      if (account?.paused) {
        res.status(409).json({ ok: false, message: 'Сессия на паузе. Сначала возобновите её.' });
        return;
      }
      const result = account ? await run(scope, req.body) : null;
      if (result === null) res.status(404).json({ ok: false, message: 'Аккаунт не найден' });
      else res.json(result);
    } catch (error) {
      if (error instanceof ProjectTelegramInputError) res.status(400).json({ ok: false, message: error.message });
      else if (error instanceof DuplicateProjectTelegramSessionError || error instanceof ProjectTelegramSessionReplacementError) {
        res.status(409).json({ ok: false, message: error.message });
      } else res.status(500).json({ ok: false, message: 'Не удалось завершить операцию с аккаунтом' });
    } finally { release(); }
  };
}
