/** @fileoverview Проверка сохранённого прокси по личному запросу владельца проекта. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { personalAccountOwner } from './personal-account-request';
import { reserveAccountOperation } from './account-operation';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';
import { getProjectTelegramAccountSecrets } from '../../database/project-telegram-accounts-store';
import { testProxyConnection } from '../../bots/project-telegram-accounts/test-proxy-connection';

/**
 * Проверяет авторизацию и TCP-туннель без отправки сообщений и запуска ключа Telegram.
 * @param req - Защищённый личный запрос с пустым телом.
 * @param res - Результат проверки без реквизитов доступа.
 */
export async function checkProxyConnection(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца проекта' }); return; }
  if (!z.object({}).strict().safeParse(req.body).success) {
    res.status(400).json({ message: 'Проверяются только сохранённые параметры прокси' }); return;
  }
  /** Не даём поставить сессию на паузу посреди проверки туннеля. */
  const projectId = Number(req.params.projectId), accountId = Number(req.params.accountId);
  const release = reserveAccountOperation(projectId, accountId, res);
  if (!release) return;
  try {
    if (!await canManageTelegramAccount(projectId, accountId, owner)) {
      res.status(403).json({ message: 'Аккаунт недоступен для проверки' }); return;
    }
    const secrets = await getProjectTelegramAccountSecrets(projectId, accountId);
    if (!secrets?.proxy) { res.status(409).json({ message: 'Для аккаунта не задан прокси' }); return; }
    const durationMs = await testProxyConnection(secrets.proxy);
    res.json({ success: true, durationMs, checkedAt: new Date().toISOString(),
      message: 'Прокси доступен: TCP-соединение с сервером Telegram открыто.' });
  } catch {
    res.status(502).json({ message: 'Прокси не открыл соединение с Telegram. Проверьте адрес, порт, логин и пароль.' });
  } finally { release(); }
}
