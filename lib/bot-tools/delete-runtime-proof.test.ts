/**
 * @fileoverview Проверяет запрет удаления данных при неподтверждённой остановке бота.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ getBotToken: vi.fn(), getBotInstanceByToken: vi.fn(), deleteBotToken: vi.fn(), getBotInstancesByProject: vi.fn(), getBotTokensByProject: vi.fn(), desired: vi.fn(), stop: vi.fn(), broadcast: vi.fn() }));
vi.mock('../../server/storages/storage', () => ({ storage: mock }));
/** Фиксируем требуемую остановку в том же изолированном хранилище, что и экземпляры. */
vi.mock('../../server/bots/setBotDesiredStatus', () => ({ setBotDesiredStatus: mock.desired }));
vi.mock('../../server/bots/stopBot', () => ({ stopBot: mock.stop }));
vi.mock('../../server/terminal/broadcastProjectEvent', () => ({ broadcastProjectEvent: mock.broadcast }));
import { deleteProjectTokenHandler } from '../../server/routes/botTokens/handlers/deleteProjectTokenHandler';
import { stopProjectBot } from '../../server/routes/projectManagement/utils/botStopper';
describe('остановка перед удалением', () => {
 beforeEach(() => { vi.clearAllMocks(); mock.desired.mockResolvedValue(1); mock.getBotInstanceByToken.mockResolvedValue({ id: 12, tokenId: 2 }); mock.getBotToken.mockResolvedValue({ id: 2, projectId: 1, name: 'Бот' }); mock.broadcast.mockResolvedValue(undefined); mock.getBotTokensByProject.mockResolvedValue([]); });
 it('не удаляет токен при success:false результата остановки', async () => {
  mock.stop.mockResolvedValue({ success: false }); const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  await deleteProjectTokenHandler({ params: { tokenId: '2', projectId: '1' } } as never, res);
  expect(mock.desired).toHaveBeenCalledWith(12, 'stopped');
  expect(mock.stop).toHaveBeenCalledWith(1, 2);
  expect(res.status).toHaveBeenCalledWith(409); expect(mock.deleteBotToken).not.toHaveBeenCalled();
 });
 it('проверяет ноль удалённых строк после подтверждённой остановки', async () => {
  mock.stop.mockResolvedValue({ success: true }); mock.deleteBotToken.mockResolvedValue(false);
  const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() }; await deleteProjectTokenHandler({ params: { tokenId: '2', projectId: '1' } } as never, res);
  expect(mock.deleteBotToken).toHaveBeenCalledWith(2);
  expect(res.status).toHaveBeenCalledWith(404);
 });
 it('останавливает все известные экземпляры проекта, а не только первый', async () => {
  mock.getBotInstancesByProject.mockResolvedValue([{ id: 12, tokenId: 2, status: 'running' }, { id: 13, tokenId: 3, status: 'running' }, { id: 14, tokenId: 4, status: 'stopped' }]);
  mock.stop.mockResolvedValue({ success: true }); await stopProjectBot(1);
  expect(mock.desired.mock.calls).toEqual([[12, 'stopped'], [13, 'stopped'], [14, 'stopped']]);
  expect(mock.stop.mock.calls).toEqual([[1, 2], [1, 3], [1, 4]]);
 });
 it('прерывает удаление проекта при неподтверждённой остановке одного экземпляра', async () => {
  mock.getBotInstancesByProject.mockResolvedValue([{ id: 12, tokenId: 2, status: 'running' }]); mock.stop.mockResolvedValue({ success: false });
  await expect(stopProjectBot(1)).rejects.toThrow('не подтверждена');
 });
 it('отменяет queued/starting запуски и токены без runtime-строки', async () => {
  mock.getBotInstancesByProject.mockResolvedValue([{ id: 17, tokenId: 7, status: 'starting' }]);
  mock.getBotTokensByProject.mockResolvedValue([{ id: 2, isDefault: 1 }, { id: 3, isDefault: 0 }]);
  mock.stop.mockResolvedValue({ success: true }); await stopProjectBot(1);
  expect(mock.desired.mock.calls).toEqual([[17, 'stopped']]);
  expect(mock.stop.mock.calls).toEqual([[1, 2], [1, 3], [1, 7]]);
 });
 it('при сбое записи статуса прерывает удаление до остановки', async () => {
  mock.getBotInstancesByProject.mockResolvedValue([{ id: 12, tokenId: 2, status: 'running' }]);
  mock.desired.mockRejectedValueOnce(new Error('Ошибка изменения статуса'));
  await expect(stopProjectBot(1)).rejects.toThrow('Ошибка изменения статуса');
  expect(mock.stop).not.toHaveBeenCalled();
 });

});
