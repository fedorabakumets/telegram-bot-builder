/** @fileoverview Личное чтение метаданных сеансов Telegram без управления авторизациями. */
import type { Request, Response } from 'express';
import { isIP } from 'node:net';
import { z } from 'zod';
import { callProjectTelegramBroker, ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';
import { personalAccountOwner } from './personal-account-request';
import { reserveAccountOperation } from './account-operation';

/** Строгий ответ без хешей авторизаций и данных, позволяющих завершить сеанс. */
const session = z.object({
  id: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  current: z.boolean(), device: z.string().max(256), app: z.string().max(256), platform: z.string().max(256),
  country: z.string().max(256), region: z.string().max(256),
  ip: z.string().refine(value => !value.includes('%') && isIP(value) !== 0).nullable(),
  createdAt: z.string().datetime({ offset: true }).nullable(),
  lastActiveAt: z.string().datetime({ offset: true }).nullable(),
}).strict();
/** Поля времени относятся к получению списка, а не времени изменения сетевого адреса. */
const resultSchema = z.object({
  state: z.enum(['active', 'inactive', 'unavailable']), sessions: z.array(session).max(256),
  total: z.number().int().nonnegative(), checkedAt: z.string().datetime({ offset: true }).nullable(),
  source: z.literal('telegram'),
}).strict().refine(value => value.state === 'active'
  ? value.checkedAt !== null && value.total >= value.sessions.length
  : value.sessions.length === 0 && value.total === 0 && value.checkedAt === null);
/** Только явное обновление списка существующего подключения. */
const selection = z.object({ refresh: z.boolean().optional().default(false) }).strict();

/**
 * Выдаёт владельцу метаданные сеансов его подтверждённого аккаунта.
 * @param req - Защищённый личный запрос из карточки
 * @param res - Список без ключей и без возможности завершения сеансов
 */
export async function readAccountAuthorizations(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца аккаунта' }); return; }
  const input = selection.safeParse(req.body);
  if (!input.success) { res.status(400).json({ message: 'Проверьте параметры списка сеансов' }); return; }
  const projectId = Number(req.params.projectId), accountId = Number(req.params.accountId);
  const release = reserveAccountOperation(projectId, accountId, res);
  if (!release) return;
  try {
    if (!await canManageTelegramAccount(projectId, accountId, owner)) {
      res.status(403).json({ message: 'Сеансы недоступны для этого аккаунта' }); return;
    }
    const result = resultSchema.safeParse(await callProjectTelegramBroker('authorizations', {
      accountId, refresh: input.data.refresh,
    }));
    if (!result.success) { res.status(502).json({ message: 'Не удалось получить список сеансов' }); return; }
    res.json(result.data);
  } catch (error) {
    res.status(error instanceof ProjectTelegramBrokerError ? error.status : 500)
      .json({ message: 'Не удалось получить список сеансов. Проверьте подключение аккаунта.' });
  } finally { release(); }
}
