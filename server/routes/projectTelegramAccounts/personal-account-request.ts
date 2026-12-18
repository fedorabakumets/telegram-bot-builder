/** @fileoverview Личный браузерный вход для чувствительных операций с аккаунтом проекта. */
import type { Request } from 'express';
import { isSkipAuthEnabled } from '../auth/utils/isSkipAuthEnabled';

/**
 * Проверяет прямую сессию владельца после проверки его права управления проектом.
 * @param req - Защищённый запрос со страницы проекта.
 * @param allowGet - Разрешить чтение без тела методом GET в явно выбранном маршруте.
 * @returns Идентификатор владельца или отсутствие личного входа.
 */
export function personalAccountOwner(req: Request, allowGet = false): number | undefined {
  const owner = req.session?.telegramUser?.id;
  const local = process.env.NODE_ENV === 'development'
    && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    && /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.get('host') ?? '');
  if (!owner || req.user?.id !== owner || req.isAdminRequest || req.mcpAgentToken || req.agentScopes
    || req.get('sec-fetch-site') !== 'same-origin' || (!(allowGet && req.method === 'GET') && !req.is('application/json'))
    || (!local && isSkipAuthEnabled())) return undefined;
  return owner;
}
