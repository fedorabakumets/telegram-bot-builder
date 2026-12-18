/** @fileoverview Защищённая выдача архива сессии Telegram Desktop владельцу. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { readOwnTelegramField } from '../../database/read-own-telegram-field';
import { exportTdata } from '../../bots/project-telegram-accounts/tdata-export';
import { ProjectTelegramInputError } from '../../bots/project-telegram-accounts/input';
import { personalAccountOwner } from './personal-account-request';
import { reserveAccountOperation } from './account-operation';

/** Принимается только необязательный локальный пароль. */
const input = z.object({ passcode: z.string().max(256).optional().default('') }).strict();

/**
 * Проверяет личный вход и принадлежность сессии перед выдачей ZIP без кэширования.
 * @param req - Запрос после проверок функции и прав владельца проекта
 * @param res - Бинарный архив либо безопасная ошибка JSON
 */
export async function exportAccountTdata(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца аккаунта' }); return; }
  const parsed = input.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: 'Локальный пароль должен содержать не более 256 символов' }); return; }
  const project = Number(req.params.projectId), account = Number(req.params.accountId);
  const release = reserveAccountOperation(project, account, res);
  if (!release) return;
  try {
    const session = await readOwnTelegramField(project, account, owner, 'sessionString');
    if (!session) { res.status(403).json({ message: 'Сессия недоступна для этого аккаунта' }); return; }
    const archive = await exportTdata(session, String(owner), parsed.data.passcode);
    res.set('Content-Disposition', 'attachment; filename="tdata.zip"');
    res.type('application/zip').send(archive);
  } catch (error) {
    res.status(error instanceof ProjectTelegramInputError ? 400 : 500).json({ message: 'Не удалось создать архив tdata' });
  } finally { release(); }
}
