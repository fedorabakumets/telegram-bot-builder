/** @fileoverview Личное чтение IP существующего подключения без запуска Telegram-сессии. */
import type { Request, Response } from 'express';
import { isIP } from 'node:net';
import { z } from 'zod';
import { callProjectTelegramBroker, ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';
import { reserveAccountOperation } from './account-operation';
import { personalAccountOwner } from './personal-account-request';

/** Принудительное обновление разрешено только для уже работающего клиента. */
const selection = z.object({ refresh: z.boolean().optional().default(false) }).strict();
/** Разрешён только проверенный адрес; служебные поля и остальные устройства не принимаются. */
const connectionInfo = z.object({
  state: z.enum(['active', 'inactive', 'unavailable']),
  ip: z.string().max(45).refine(value => !value.includes('%') && isIP(value) !== 0).nullable(),
  checkedAt: z.string().datetime({ offset: true }).nullable(),
  source: z.literal('telegram'),
}).strict().refine(value => value.state === 'active'
  ? value.ip !== null && value.checkedAt !== null
  : value.ip === null && (value.state !== 'inactive' || value.checkedAt === null));

/**
 * Выдаёт только IP текущей авторизации после личной проверки владельца.
 * @param req - Запрос после проверок функции, проекта и прав управления
 * @param res - Снимок подключения без ключей и без возможности открыть новую сессию
 */
export async function readAccountConnectionInfo(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца аккаунта' }); return; }
  const input = selection.safeParse(req.body);
  if (!input.success) { res.status(400).json({ message: 'Проверьте параметры обновления IP' }); return; }
  const projectId = Number(req.params.projectId), accountId = Number(req.params.accountId);
  const release = reserveAccountOperation(projectId, accountId, res);
  if (!release) return;
  try {
    const permitted = await canManageTelegramAccount(projectId, accountId, owner);
    if (!permitted) {
      res.status(403).json({ message: 'Данные подключения недоступны для этого аккаунта' });
      return;
    }
    const result = connectionInfo.safeParse(await callProjectTelegramBroker('connection-info', {
      accountId, refresh: input.data.refresh,
    }));
    if (!result.success) { res.status(502).json({ message: 'Не удалось получить IP подключения' }); return; }
    res.json(result.data);
  } catch (error) {
    const status = error instanceof ProjectTelegramBrokerError ? error.status : 500;
    const message = status === 429 ? 'Подождите перед повторной проверкой IP'
      : status === 409 ? 'Подключение аккаунта недоступно. Проверьте сессию Telegram.'
      : 'Не удалось получить IP подключения';
    res.status(status).json({ message });
  } finally { release(); }
}
