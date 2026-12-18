/** @fileoverview Выдача одного поля подтверждённого Telegram-аккаунта его владельцу. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { personalAccountOwner } from './personal-account-request';
import { readProjectTelegramField } from '../../database/read-project-telegram-field';
import { readProjectProxyField } from '../../database/read-project-proxy-field';

/** Разрешено только одно поле; сессия и реквизиты прокси целиком не выдаются. */
const selection = z.object({ field: z.enum(['apiId', 'apiHash', 'sessionString', 'phone', 'proxyUsername', 'proxyPassword']) }).strict();

/**
 * После проверки прав на проект принимает только запрос из личной браузерной сессии.
 * @param req - Запрос со страницы проекта
 * @param res - Одно значение без кэширования
 */
export async function revealAccountField(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) {
    res.status(403).json({ message: 'Требуется личный вход владельца аккаунта' });
    return;
  }
  const input = selection.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ message: 'Выберите одно поле аккаунта' });
    return;
  }
  try {
    const field = input.data.field;
    const value = field === 'proxyUsername' || field === 'proxyPassword'
      ? await readProjectProxyField(Number(req.params.projectId), Number(req.params.accountId), owner, field)
      : await readProjectTelegramField(Number(req.params.projectId), Number(req.params.accountId), owner, field);
    if (value === undefined) {
      res.status(403).json({ message: 'Поле недоступно для этого аккаунта' });
      return;
    }
    res.type('application/json').end(JSON.stringify({ value }));
  } catch {
    res.status(500).json({ message: 'Не удалось прочитать данные подключения' });
  }
}
