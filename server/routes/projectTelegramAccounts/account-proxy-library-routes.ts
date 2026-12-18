/** @fileoverview Личное управление списком прокси Telegram-аккаунта в пределах одного проекта. */
import type { Express, Request, RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ProjectTelegramInputError } from '../../bots/project-telegram-accounts/input';
import { normalizeProjectTelegramProxy, resolveProjectTelegramProxy } from '../../bots/project-telegram-accounts/proxy';
import {
  AccountProxyLibraryError, addAccountProxy, listAccountProxies, removeAccountProxy,
} from '../../database/account-proxy-library';
import { ProjectTelegramAccountCutoverActiveError } from '../../database/project-telegram-account-edit-lock';
import { selectAccountProxy } from '../../database/select-account-proxy';
import { reserveAccountOperation } from './account-operation';
import { handleProjectProxy } from './project-proxy-catalog';
import { personalAccountOwner } from './personal-account-request';
import { projectTelegramAccountProxy } from './project-telegram-account-input';

/** У ранее сохранённого одиночного прокси может ещё не быть UUID. */
const identifier = z.union([z.literal('legacy'), z.string().uuid()]);
const empty = z.object({}).strict();
type Action = 'list' | 'add' | 'remove' | 'select';

/**
 * Проверяет входные данные и возвращает список после изменения.
 * @param action - Операция из маршрута.
 * @param req - Личный запрос владельца.
 * @param project - Проект с проверенными правами.
 * @param account - Аккаунт в этом проекте.
 * @returns Публичные сведения о прокси.
 */
async function apply(action: Action, req: Request, project: number, account: number) {
  if (action === 'list') return listAccountProxies(project, account);
  if (action === 'add') {
    const body = projectTelegramAccountProxy.safeParse(req.body);
    const proxy = body.success && normalizeProjectTelegramProxy(body.data.proxy);
    if (!proxy) throw new ProjectTelegramInputError('Проверьте параметры прокси.');
    await resolveProjectTelegramProxy(proxy);
    return addAccountProxy(project, account, proxy);
  }
  const id = identifier.safeParse(req.params.proxyId);
  if (!id.success || !empty.safeParse(req.body).success) {
    throw new ProjectTelegramInputError('Выберите сохранённый прокси.');
  }
  if (action === 'remove') return removeAccountProxy(project, account, id.data);
  await selectAccountProxy(project, account, id.data);
  return listAccountProxies(project, account);
}

/**
 * Сериализует изменения с другими операциями карточки и отбирает публичные поля.
 * @param action - Разрешённая операция.
 * @returns Обработчик запроса без выдачи секретов.
 */
function handle(action: Action): RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    const project = Number(req.params.projectId), account = Number(req.params.accountId);
    const release = action === 'list' ? undefined : reserveAccountOperation(project, account, res);
    if (action !== 'list' && !release) return;
    try {
      const rows = await apply(action, req, project, account);
      const proxies = rows.map(({ id, active, type, host, port, hasPassword }) =>
        ({ id, active, type, host, port, hasPassword }));
      res.status(action === 'add' ? 201 : 200).json({ proxies });
    } catch (error) {
      if (error instanceof ProjectTelegramInputError) res.status(400).json({ message: error.message });
      else if (error instanceof AccountProxyLibraryError || error instanceof ProjectTelegramAccountCutoverActiveError) {
        res.status(409).json({ message: error.message });
      } else res.status(500).json({ message: 'Не удалось выполнить операцию с прокси' });
    } finally {
      release?.();
    }
  };
}

/**
 * Подключает список и действия владельца с отдельным лимитом на изменения.
 * @param app - Приложение Express.
 * @param access - Проверка доступа к проекту.
 * @param manager - Проверка прав владельца проекта.
 */
export function registerAccountProxyLibrary(app: Express, access: RequestHandler, manager: RequestHandler) {
  const path = '/api/projects/:projectId/telegram-accounts/:accountId/proxies';
  /** До учёта лимита отсекаем запросы без личного входа. */
  const personal: RequestHandler = (req, res, next) => {
    if (personalAccountOwner(req, req.method === 'GET')) next();
    else res.status(403).json({ message: 'Требуется личный вход владельца проекта' });
  };
  const limit = rateLimit({ windowMs: 60_000, limit: 20, keyGenerator: req => String(req.user?.id),
    message: { message: 'Подождите минуту перед повторной попыткой' }, standardHeaders: 'draft-8', legacyHeaders: false });
  app.get(path, access, manager, personal, handle('list'));
  /** Каталог доступен владельцу ещё до создания карточки аккаунта. */
  const catalog = '/api/projects/:projectId/telegram-accounts/proxy-catalog';
  app.get(catalog, access, manager, personal, handleProjectProxy);
  app.post(catalog, access, manager, personal, limit, handleProjectProxy);
  app.delete(`${catalog}/:proxyId`, access, manager, personal, limit, handleProjectProxy);
  app.put(`${path}/from-catalog`, access, manager, personal, limit, handleProjectProxy);
  app.post(path, access, manager, personal, limit, handle('add'));
  app.delete(`${path}/:proxyId`, access, manager, personal, limit, handle('remove'));
  app.post(`${path}/:proxyId/select`, access, manager, personal, limit, handle('select'));
}
