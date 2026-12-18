/** @fileoverview Явная разовая проверка аккаунта через официальный SpamBot и общий клиент Telethon. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { personalAccountOwner } from './personal-account-request';
import { reserveAccountOperation } from './account-operation';
import { canManageTelegramAccount } from '../../database/can-manage-telegram-account';
import { getProjectTelegramAccountSecrets } from '../../database/project-telegram-accounts-store';
import { callProjectTelegramBroker, ProjectTelegramBrokerError } from '../../bots/project-telegram-broker-client';

const cooldowns = new Map<string, number>();
/** Принимаются только свежие входящие сообщения официального бота. */
const replySchema = z.object({ id: z.number().int().positive(), responses: z.array(z.object({
  id: z.number().int().positive(), sender_id: z.literal(178220800), out: z.literal(false), text: z.string().max(4096),
})).max(12) });

/**
 * Отправляет единственный /start в SpamBot и возвращает свежий ответ без нажатия кнопок.
 * @param req - Личный запрос владельца проекта.
 * @param res - Ответ бота или безопасное описание ошибки.
 */
export async function checkAccountSpam(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  const owner = personalAccountOwner(req);
  if (!owner) { res.status(403).json({ message: 'Требуется личный вход владельца проекта' }); return; }
  if (!z.object({}).strict().safeParse(req.body).success) {
    res.status(400).json({ message: 'Проверка отправляет только /start в @SpamBot' }); return;
  }
  const projectId = Number(req.params.projectId), accountId = Number(req.params.accountId);
  const release = reserveAccountOperation(projectId, accountId, res);
  if (!release) return;
  try {
    if (!await canManageTelegramAccount(projectId, accountId, owner)) {
      res.status(403).json({ message: 'Подтверждённый аккаунт недоступен в этом проекте' }); return;
    }
    const key = `${projectId}:${accountId}`;
    const now = Date.now();
    for (const [id, until] of cooldowns) if (until <= now) cooldowns.delete(id);
    if ((cooldowns.get(key) ?? 0) > now) {
      res.status(429).json({ message: 'Повторная проверка доступна через минуту' }); return;
    }
    const secrets = await getProjectTelegramAccountSecrets(projectId, accountId);
    if (!secrets?.session) { res.status(409).json({ message: 'Сначала подключите сессию Telegram' }); return; }
    cooldowns.set(key, now + 60000);
    const result = replySchema.safeParse(await callProjectTelegramBroker('execute', {
      accountId, apiId: Number(secrets.session.apiId), apiHash: secrets.session.apiHash,
      sessionString: secrets.session.sessionString, proxy: secrets.proxy, operation: 'send_message',
      args: { target: 'SpamBot', text: '/start', parse_mode: null, link_preview: false, wait_seconds: 12 },
    }));
    if (!result.success) { res.status(502).json({ message: 'Не удалось прочитать ответ @SpamBot' }); return; }
    const reply = result.data.responses.filter(message => message.id > result.data.id && message.text.trim()).sort((a, b) => b.id - a.id)[0];
    if (!reply) { res.status(504).json({ message: 'Команда отправлена, но @SpamBot пока не ответил. Проверьте чат в Telegram.' }); return; }
    const text = reply.text.trim();
    /** Распознаём только явное подтверждение отсутствия ограничений на аккаунте. */
    const clear = /^(Ваш аккаунт свободен от каких-либо ограничений\.|Good news, no limits are currently applied to your account\.?)(\s|$)/i.test(text)
      || /^¡?Buenas noticias, no existen limitaciones aplicadas a tu cuenta(?: actualmente)?[.!]?(?:\s|$)/i.test(text);
    res.json({ status: clear ? 'clear' : 'review', text, checkedAt: new Date().toISOString(), source: 'SpamBot' });
  } catch (error) {
    const limited = error instanceof ProjectTelegramBrokerError && error.status === 429;
    res.status(limited ? 429 : 502).json({ message: limited ? 'Telegram ограничил частоту запросов. Повторите позже.' : 'Не удалось проверить аккаунт. Проверьте сессию и прокси.' });
  } finally { release(); }
}
