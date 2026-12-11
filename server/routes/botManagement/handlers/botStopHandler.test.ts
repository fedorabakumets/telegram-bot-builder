/** @fileoverview Остановка разрешена независимо от ограничений Telegram и отключения токена. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
const mocks = vi.hoisted(() => ({ getToken: vi.fn(), getInstance: vi.fn(), stop: vi.fn(), desired: vi.fn(), requiresFence: vi.fn() }));
vi.mock('../../../storages/storage', () => ({ storage: {
  getBotToken: mocks.getToken, getBotInstanceByToken: mocks.getInstance,
} }));
vi.mock('../../../bots/stopBot', () => ({ stopBot: mocks.stop }));
vi.mock('../../../bots/setBotDesiredStatus', () => ({ setBotDesiredStatus: mocks.desired }));
vi.mock('../../../bots/resolveBotCommandFence', () => ({ requiresBotCommandFence: mocks.requiresFence }));
import { handleBotStop } from './botStopHandler';

/** Ограничение токена не отменяет право владельца остановить его процесс. */
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getInstance.mockResolvedValue({ id: 3 });
  mocks.desired.mockResolvedValue(7);
  mocks.stop.mockResolvedValue({ success: true });
  mocks.requiresFence.mockReturnValue(true);
});

/** У офлайн-бота без экземпляра сохранение токена не требует команды исполнителю. */
it.each([true, false])('обрабатывает остановку без экземпляра при обязательной версии команды %s', async requiresFence => {
  mocks.requiresFence.mockReturnValue(requiresFence);
  mocks.getToken.mockResolvedValue({ id: 10, projectId: 2 });
  mocks.getInstance.mockResolvedValue(undefined);
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await handleBotStop({ params: { id: '2' }, body: { tokenId: 10 } } as unknown as Request, res as unknown as Response);
  expect(mocks.desired).not.toHaveBeenCalled();
  if (requiresFence) expect(mocks.stop).not.toHaveBeenCalled();
  else expect(mocks.stop).toHaveBeenCalledWith(2, 10);
  expect(res.status).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith({ message: requiresFence ? 'Бот уже остановлен' : 'Бот успешно остановлен' });
});

it.each([
  { isActive: 1, frozen: true },
  { isActive: 0, authorizationError: null },
  { isActive: 0, authorizationError: 'unauthorized' },
])('останавливает процесс при ограничениях %j', async (restriction) => {
  mocks.getToken.mockResolvedValue({ id: 10, projectId: 2, ...restriction });
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await handleBotStop({ params: { id: '2' }, body: { tokenId: 10 } } as unknown as Request, res as unknown as Response);
  expect(mocks.desired).toHaveBeenCalledWith(3, 'stopped');
  expect(mocks.stop).toHaveBeenCalledWith(2, 10, { expectedDesiredGeneration: 7 });
  expect(res.json).toHaveBeenCalledWith({ message: 'Бот успешно остановлен' });
});

it('не отправляет остановку после исчезновения экземпляра до записи намерения', async () => {
  mocks.getToken.mockResolvedValue({ id: 10, projectId: 2 });
  mocks.desired.mockResolvedValueOnce(null);
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await handleBotStop({ params: { id: '2' }, body: { tokenId: 10 } } as unknown as Request, res as unknown as Response);
  expect(mocks.stop).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(409);
});

/** Строковый идентификатор передаётся в хранилище как число из её суффикса. */
it.each(['10', 'token_10', 'prefix_0010'])('извлекает идентификатор из строки %j', async tokenId => {
  mocks.getToken.mockResolvedValue({ id: 10, projectId: 2 });
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await handleBotStop({ params: { id: '2' }, body: { tokenId } } as unknown as Request, res as unknown as Response);
  expect(mocks.getToken).toHaveBeenCalledWith(10);
  expect(res.status).not.toHaveBeenCalled();
});

/** Цифры внутри строки и пробельный символ после цифр не образуют суффикс. */
it.each(['token_', 'token_10_extra', 'token_10\n'])('отклоняет строковый идентификатор без цифрового суффикса %j', async tokenId => {
  const res = { json: vi.fn(), status: vi.fn().mockReturnThis() };
  await handleBotStop({ params: { id: '2' }, body: { tokenId } } as unknown as Request, res as unknown as Response);
  expect(mocks.getToken).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(400);
});
