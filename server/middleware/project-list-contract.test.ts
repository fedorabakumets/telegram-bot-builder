/** @fileoverview Контракты лёгкого списка и полных снимков проекта для безопасной оптимизации загрузки редактора. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ projects: vi.fn(), project: vi.fn(), owner: vi.fn(), archived: vi.fn(), counts: vi.fn() }));
vi.mock('../storages/storage', () => ({ storage: {
  getUserBotProjects: mocks.projects, getBotProject: mocks.project, isProjectArchivedForUser: mocks.archived,
} }));
vi.mock('../telegram/auth-middleware', () => ({ getOwnerIdFromRequest: mocks.owner }));
vi.mock('../routes/projectRoutes/project-bot-counts', () => ({ getProjectBotCounts: mocks.counts }));
import { listProjectsHandler } from '../routes/projectRoutes/handlers/listProjectsHandler';
import { getAllProjectsHandler } from '../routes/projectRoutes/handlers/getAllProjectsHandler';
import { getProjectHandler } from '../routes/projectRoutes/handlers/getProjectHandler';

/** Подробный снимок содержит конфигурацию и сценарий, отсутствующие в лёгком списке. */
const project = {
  id: 28, ownerId: 12, name: 'Проверка', description: 'Сценарий', userDatabaseEnabled: 1,
  sortOrder: 2, adminIds: '12', createdAt: new Date(0), updatedAt: new Date(1000), revision: 17,
  defaultLaunchMode: 'webhook', defaultSleepMode: 'shared', botSettingDefaults: { value: true },
  botToken: 'секрет', sessionId: 'приватная сессия',
  data: { activeSheetId: 'first', sheets: [
    { id: 'first', name: 'Первый', nodes: [{ id: 'a', type: 'delay', position: { x: 0.25, y: 1.75 }, data: { buttons: [] } }] },
    { id: 'second', name: 'Второй', nodes: [{ id: 'b' }, { id: 'c' }] },
  ] },
};
beforeEach(() => {
  vi.resetAllMocks(); mocks.owner.mockReturnValue(12);
  mocks.projects.mockResolvedValue([project]); mocks.project.mockResolvedValue(project);
  mocks.archived.mockResolvedValue(false); mocks.counts.mockResolvedValue(new Map([[28, 67]]));
});

/**
 * Вызывает настоящий HTTP-хендлер без сети и возвращает его JSON-ответ.
 * @param handler - Обработчик лёгкого списка либо полного снимка.
 * @param query - Параметры запроса.
 * @returns Полученное тело ответа.
 */
async function request(handler: (req: Request, res: Response) => Promise<void>, query: Record<string, string> = {}) {
  const req = { params: { id: '28' }, query } as unknown as Request;
  const res = { headersSent: false, set: vi.fn(), setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handler(req, res as unknown as Response);
  expect(res.status).not.toHaveBeenCalled();
  return res.json.mock.calls[0][0];
}
it('лёгкий список возвращает безопасные метаданные и счётчики вместо данных холста и секретов', async () => {
  const [item] = await request(listProjectsHandler);
  expect(item).toMatchObject({ id: 28, name: 'Проверка', nodeCount: 3, sheetsCount: 2, isArchivedForMe: false });
  for (const field of ['data', 'revision', 'defaultLaunchMode', 'defaultSleepMode', 'botSettingDefaults', 'botToken', 'sessionId']) {
    expect(item).not.toHaveProperty(field);
  }
});
it('полный список сохраняет сценарий и ревизию, необходимые прежним потребителям', async () => {
  const [item] = await request(getAllProjectsHandler);
  expect(item.data).toEqual(project.data); expect(item.revision).toBe(17);
  expect(item.defaultLaunchMode).toBe('webhook'); expect(item.isArchivedForMe).toBe(false);
});
it('GET без archived и GET archived=false имеют один полный активный контракт для общего кэша', async () => {
  const implicit = await request(getAllProjectsHandler);
  const explicit = await request(getAllProjectsHandler, { archived: 'false' });
  expect(explicit).toEqual(implicit);
  expect(mocks.projects.mock.calls).toEqual([[12, { archived: false }], [12, { archived: false }]]);
  expect(explicit[0].data).toEqual(project.data); expect(explicit[0].revision).toBe(17);
});
it('отдельный проект остаётся полным нормализованным снимком для загрузки редактора и CAS сохранения', async () => {
  const item = await request(getProjectHandler);
  expect(item.revision).toBe(17); expect(item.defaultLaunchMode).toBe('webhook');
  expect(item.data.activeSheetId).toBe('first');
  expect(item.data.sheets[0].nodes[0].position).toEqual({ x: 0.25, y: 1.75 });
  expect(mocks.archived).toHaveBeenCalledWith(12, 28);
});
it.each([listProjectsHandler, getAllProjectsHandler])('лёгкий и полный списки одинаково ограничивают личный архив владельца', async handler => {
  const [item] = await request(handler, { archived: 'true' });
  expect(mocks.projects).toHaveBeenCalledExactlyOnceWith(12, { archived: true });
  expect(item.isArchivedForMe).toBe(true);
});
it('добавление счётчиков ботов не расширяет выдачу за пределы уже доступных проектов', async () => {
  const [item] = await request(listProjectsHandler, { includeBotCounts: 'true' });
  expect(item.botCount).toBe(67); expect(mocks.counts).toHaveBeenCalledExactlyOnceWith([28]);
});
