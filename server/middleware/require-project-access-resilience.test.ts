/** @fileoverview Ошибка БД при проверке проекта не даёт доступ и не остаётся необработанным отклонением. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ access: vi.fn(), project: vi.fn() }));
vi.mock('../storages/storage', () => ({ storage: { hasProjectAccess: mocks.access, getBotProject: mocks.project } }));
vi.mock('../telegram/auth-middleware', () => ({ getOwnerIdFromRequest: () => 12 }));
import { requireProjectAccess } from './requireProjectAccess';
beforeEach(() => vi.resetAllMocks());

/**
 * Создаёт минимальный HTTP-контекст без настоящего соединения с БД.
 * @returns Ответ, запрос и следующий обработчик.
 */
function context() {
  const req = { params: { projectId: '12' } } as unknown as Request;
  const res = { headersSent: false, set: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  return { req, res, next: vi.fn() };
}
it('сбой пула останавливает запрос безопасным временным ответом', async () => {
  mocks.access.mockRejectedValueOnce({ cause: { code: '53300' } });
  const { req, res, next } = context();
  await requireProjectAccess(req, res, next);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(next).not.toHaveBeenCalled();
});
it('постоянная ошибка передаётся обработчику API, а не теряется в async middleware', async () => {
  const error = new Error('Ошибка программы'); mocks.access.mockRejectedValueOnce(error);
  const { req, res, next } = context();
  await requireProjectAccess(req, res, next);
  expect(next).toHaveBeenCalledWith(error);
  expect(res.json).not.toHaveBeenCalled();
});
