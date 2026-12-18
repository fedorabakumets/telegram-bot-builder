/** @fileoverview Подтверждённый отзыв сеансов только личным владельцем аккаунта. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { callProjectTelegramBroker, ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';
import { personalAccountOwner } from './personal-account-request';
import { reserveAccountOperation } from './account-operation';

/** Подтверждение обязательно; массовая операция не принимает идентификатор отдельного устройства. */
const selection = z.discriminatedUnion('scope', [
  z.object({ scope: z.literal('one'), sessionId: z.string().regex(/^[a-f0-9]{64}$/), confirm: z.literal(true) }).strict(),
  z.object({ scope: z.literal('all'), confirm: z.literal(true) }).strict(),
]);

/**
 * Проверяет владельца и передаёт ровно одну подтверждённую операцию без автоматических повторов.
 * @param req - Личный запрос из модального подтверждения
 * @param res - Подтверждение Telegram либо безопасное описание ограничения
 */
export async function revokeAccountAuthorizations(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца аккаунта' }); return; }
  const input = selection.safeParse(req.body);
  if (!input.success) { res.status(400).json({ message: 'Подтвердите завершение выбранных сеансов' }); return; }
  const projectId = Number(req.params.projectId), accountId = Number(req.params.accountId);
  const release = reserveAccountOperation(projectId, accountId, res);
  if (!release) return;
  try {
    if (!await canManageTelegramAccount(projectId, accountId, owner)) {
      res.status(403).json({ message: 'Управление сеансами недоступно для этого аккаунта' }); return;
    }
    const result = await callProjectTelegramBroker('revoke-authorizations', { accountId, ...input.data });
    if (!z.object({ success: z.literal(true) }).strict().safeParse(result).success) {
      res.status(502).json({ message: 'Telegram не подтвердил завершение. Обновите список перед повтором.' }); return;
    }
    res.json({ success: true });
  } catch (error) {
    const code = error instanceof ProjectTelegramBrokerError ? error.code : '';
    const message = code === 'FRESH_RESET_AUTHORISATION_FORBIDDEN'
      ? 'Telegram разрешает завершать другие сеансы только спустя 24 часа после входа. Используйте более старое устройство.'
      : code === 'SESSION_NOT_FOUND' ? 'Сеанс уже завершён или список устарел. Обновите список.'
        : code === 'CURRENT_SESSION_PROTECTED' ? 'Текущий сеанс конструктора нельзя завершить.'
          : 'Не удалось подтвердить завершение. Обновите список перед повтором.';
    res.status(error instanceof ProjectTelegramBrokerError ? error.status : 500).json({ message });
  } finally { release(); }
}
