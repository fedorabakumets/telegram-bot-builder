/** @fileoverview Личный каталог прокси проекта и выбор прокси до авторизации аккаунта. */
import type { RequestHandler } from 'express';
import { normalizeProjectTelegramProxy, resolveProjectTelegramProxy } from '../../bots/project-telegram-accounts/proxy';
import { ProjectTelegramInputError } from '../../bots/project-telegram-accounts/input';
import { projectTelegramAccountPathId, projectTelegramAccountProxy } from './project-telegram-account-input';
import { reserveAccountOperation } from './account-operation';

/** Выдаёт только адреса и ключи, копирует выбранные реквизиты внутри сервера. */
export const handleProjectProxy: RequestHandler = async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const project = Number(req.params.projectId);
  const account = Number(req.params.accountId);
  const release = account ? reserveAccountOperation(project, account, res) : undefined;
  if (account && !release) return;
  try {
    const store = await import('../../database/project-proxy-catalog');
    if (req.method === 'GET') {
      const entries = await store.projectProxyCatalog(project);
      const proxies = Array.from(entries, ([id, { type, host, port }]) => ({ id, type, host, port }));
      res.json({ proxies });
    } else if (req.method === 'DELETE') {
      const id = projectTelegramAccountPathId.safeParse(req.params.proxyId);
      if (!id.success) throw new ProjectTelegramInputError('Выберите прокси проекта.');
      await store.deleteProjectProxy(project, id.data);
      res.json({ ok: true });
    } else if (account) {
      const entries = await store.projectProxyCatalog(project);
      const proxy = entries.get(req.body?.id);
      if (!proxy) throw new ProjectTelegramInputError('Прокси больше недоступен. Обновите список.');
      await resolveProjectTelegramProxy(proxy);
      const { setProjectTelegramAccountProxy } = await import('../../database/project-telegram-accounts-store');
      const saved = await setProjectTelegramAccountProxy(project, account, proxy);
      if (!saved) res.status(404).json({ message: 'Аккаунт не найден' });
      else res.json({ ok: true });
    } else {
      const parsed = projectTelegramAccountProxy.safeParse(req.body);
      const proxy = parsed.success && normalizeProjectTelegramProxy(parsed.data.proxy);
      if (!proxy) throw new ProjectTelegramInputError('Проверьте параметры прокси.');
      await resolveProjectTelegramProxy(proxy);
      res.status(201).json({ id: await store.addProjectProxy(project, proxy) });
    }
  } catch (error) {
    if (error instanceof ProjectTelegramInputError) res.status(400).json({ message: error.message });
    else res.status(500).json({ message: 'Не удалось выполнить операцию с прокси проекта' });
  } finally {
    release?.();
  }
};
