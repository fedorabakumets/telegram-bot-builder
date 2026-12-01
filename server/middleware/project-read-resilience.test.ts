/** @fileoverview Отказы БД в чтении проектов и токенов не превращаются в пустые успешные ответы. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ projects: vi.fn(), tokens: vi.fn(), token: vi.fn(), fetch: vi.fn() }));
vi.mock('../storages/storage', () => ({ storage: {
  getUserBotProjects: mocks.projects, getBotTokensByProject: mocks.tokens, getBotToken: mocks.token,
} }));
vi.mock('../telegram/auth-middleware', () => ({ getOwnerIdFromRequest: () => 12 }));
vi.mock('../services/bot-token-fetch', () => ({ createBotTokenFetch: () => mocks.fetch }));
import { getAllProjectsHandler } from '../routes/projectRoutes/handlers/getAllProjectsHandler';
import { listBotTokensHandler } from '../routes/projectRoutes/handlers/listBotTokensHandler';
import { getBotInfoHandler } from '../routes/botIntegration/handlers/botInfo/getBotInfoHandler';

beforeEach(() => vi.resetAllMocks());
/**
 * Создаёт запрос проекта с выбранным токеном и управляемым ответом.
 * @returns Контекст обработчика Express.
 */
function context() {
  const req = { params: { id: '12', projectId: '12' }, query: { tokenId: '7' } } as unknown as Request;
  const res = { headersSent: false, set: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  return { req, res };
}
it.each([
  ['проекты', getAllProjectsHandler, mocks.projects],
  ['токены', listBotTokensHandler, mocks.tokens],
  ['профиль', getBotInfoHandler, mocks.token],
] as const)('возвращает 503 и Retry-After при отказе чтения: %s', async (_label, handler, read) => {
  read.mockRejectedValueOnce({ cause: { code: '53300', message: 'private SQL' } });
  const { req, res } = context();
  await handler(req, res);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.set).toHaveBeenCalledWith('Retry-After', '5');
  expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain('private');
});
it.each([[429, 503], [500, 502], [503, 502]])('профиль отличает отказ Telegram %s от неверного токена', async (upstream, status) => {
  mocks.token.mockResolvedValueOnce({ id: 7, projectId: 12, token: 'secret', isActive: 1 });
  mocks.fetch.mockResolvedValueOnce(globalThis.Response.json({ ok: false }, { status: upstream }));
  const { req, res } = context();
  await getBotInfoHandler(req, res);
  expect(res.status).toHaveBeenCalledWith(status);
  expect(res.set).toHaveBeenCalledWith('Retry-After', '5');
});
