/** @fileoverview Проверки позднего подтверждения аналитики и изоляции событий закрытого общего сокета. */
import { afterEach, expect, it, vi } from 'vitest';
/** Управляемое соединение без сети и реальных серверных событий. */
class TestSocket {
  /** Состояние открытого соединения. */ static OPEN = 1;
  /** Состояние соединяющегося сокета. */ static CONNECTING = 0;
  /** Созданные соединения теста. */ static instances: TestSocket[] = [];
  /** Текущее состояние. */ readyState = 0;
  /** Обработчик открытия. */ onopen: (() => void) | null = null;
  /** Обработчик закрытия с необязательным кодом для старых сценариев теста. */ onclose: ((event?: { /** Код закрытия сервера. */ code: number }) => void) | null = null;
  /** Обработчик ошибки. */ onerror: ((event: unknown) => void) | null = null;
  /** Обработчик сообщения. */ onmessage: ((event: { /** Сериализованный пакет. */ data: string }) => void) | null = null;
  /** Запоминает созданное соединение. */ constructor() { TestSocket.instances.push(this); }
  /** Переводит соединение в состояние ожидания закрытия. */ close() { this.readyState = 2; }
  /** Фиксирует служебную отправку. */ send = vi.fn();
  /** Открывает соединение с вызовом подписчиков. */ open() { this.readyState = 1; this.onopen?.(); }
  /** Доставляет подтверждение канала аналитики. */ status(connected: boolean) { this.onmessage?.({ data: JSON.stringify({ type: 'analytics-status', projectId: 0, data: { connected } }) }); }
}
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); TestSocket.instances = []; });
it('не переносит поздние события старого сокета на новое соединение и его статус', async () => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  const shared = await import('./shared-terminal-ws');
  const offFirst = shared.subscribeSharedTerminalWs(() => {});
  const first = TestSocket.instances[0];
  first.open(); first.status(true);
  expect(shared.getSharedAnalyticsBridgeState()).toBe(true);
  const offLate = shared.subscribeSharedTerminalWs(() => {});
  expect(shared.getSharedAnalyticsBridgeState()).toBe(true);
  offFirst(); offLate();
  await vi.advanceTimersByTimeAsync(401);
  expect(shared.getSharedAnalyticsBridgeState()).toBeNull();
  const offNext = shared.subscribeSharedTerminalWs(() => {});
  const next = TestSocket.instances[1];
  next.open(); next.status(true);
  first.onclose?.(); first.status(false);
  expect(shared.getSharedTerminalWsState()).toBe('connected');
  expect(shared.getSharedAnalyticsBridgeState()).toBe(true);
  next.onclose?.();
  expect(shared.getSharedAnalyticsBridgeState()).toBeNull();
  offNext(); await vi.advanceTimersByTimeAsync(401);
});

it('новые подписки не обходят задержку, которая растёт после повторного обрыва', async () => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  vi.spyOn(Math, 'random').mockReturnValue(1);
  const shared = await import('./shared-terminal-ws');
  const offFirst = shared.subscribeSharedTerminalWs(() => {});
  TestSocket.instances[0].onclose?.();
  const offSecond = shared.subscribeSharedTerminalWs(() => {});
  expect(TestSocket.instances).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(2999);
  expect(TestSocket.instances).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(TestSocket.instances).toHaveLength(2);
  TestSocket.instances[1].onclose?.();
  await vi.advanceTimersByTimeAsync(5999);
  expect(TestSocket.instances).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(TestSocket.instances).toHaveLength(3);
  offFirst(); offSecond(); await vi.advanceTimersByTimeAsync(401);
});

it('краткие открытия не запускают инвалидацию, устойчивое восстановление уведомляет один раз', async () => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  vi.spyOn(Math, 'random').mockReturnValue(1);
  const shared = await import('./shared-terminal-ws');
  const notify = vi.fn();
  const offReconnect = shared.onSharedTerminalWsReconnect(notify);
  const off = shared.subscribeSharedTerminalWs(() => {});
  TestSocket.instances[0].open(); TestSocket.instances[0].onclose?.();
  await vi.advanceTimersByTimeAsync(3000);
  TestSocket.instances[1].open();
  await vi.advanceTimersByTimeAsync(500);
  TestSocket.instances[1].onclose?.();
  expect(notify).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(6000);
  TestSocket.instances[2].open(); TestSocket.instances[2].status(false);
  await vi.advanceTimersByTimeAsync(1499);
  expect(notify).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(notify).toHaveBeenCalledTimes(1);
  TestSocket.instances[2].onclose?.();
  await vi.advanceTimersByTimeAsync(3000);
  expect(TestSocket.instances).toHaveLength(4);
  offReconnect(); off(); await vi.advanceTimersByTimeAsync(401);
});

it('ожидает авторизацию сервера после open, начальный статус false подтверждает готовность', async () => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  vi.spyOn(Math, 'random').mockReturnValue(1);
  const shared = await import('./shared-terminal-ws');
  const notify = vi.fn();
  const receive = vi.fn();
  const offReconnect = shared.onSharedTerminalWsReconnect(notify);
  const off = shared.subscribeSharedTerminalWs(receive);
  TestSocket.instances[0].open(); TestSocket.instances[0].onclose?.();
  await vi.advanceTimersByTimeAsync(3000);
  TestSocket.instances[1].open();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(shared.getSharedTerminalWsState()).toBe('connected');
  expect(notify).not.toHaveBeenCalled();
  TestSocket.instances[1].status(false);
  expect(receive).toHaveBeenCalledWith({ type: 'analytics-status', projectId: 0, data: { connected: false } });
  expect(shared.getSharedAnalyticsBridgeState()).toBe(false);
  expect(notify).toHaveBeenCalledTimes(1);
  TestSocket.instances[1].status(true);
  expect(notify).toHaveBeenCalledTimes(1);
  offReconnect(); off(); await vi.advanceTimersByTimeAsync(401);
});

it('после последней отписки отменяет ожидающую попытку и допускает повторную отписку', async () => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  const shared = await import('./shared-terminal-ws');
  const off = shared.subscribeSharedTerminalWs(() => {});
  TestSocket.instances[0].onclose?.();
  off(); off();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(TestSocket.instances).toHaveLength(1);
  const offNext = shared.subscribeSharedTerminalWs(() => {});
  expect(TestSocket.instances).toHaveLength(2);
  offNext(); await vi.advanceTimersByTimeAsync(401);
});

it.each([4003, 1008])('не повторяет постоянный отказ %s, новая подписка после входа подключается', async code => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  const shared = await import('./shared-terminal-ws');
  const off = shared.subscribeSharedTerminalWs(() => {});
  TestSocket.instances[0].onclose?.({ code });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(TestSocket.instances).toHaveLength(1);
  const offAfterLogin = shared.subscribeSharedTerminalWs(() => {});
  expect(TestSocket.instances).toHaveLength(2);
  off(); offAfterLogin(); await vi.advanceTimersByTimeAsync(401);
});

it.each([1006, 1013])('повторяет временный отказ %s с запланированной задержкой', async code => {
  vi.useFakeTimers(); vi.resetModules(); vi.stubGlobal('WebSocket', TestSocket);
  vi.spyOn(Math, 'random').mockReturnValue(1);
  const shared = await import('./shared-terminal-ws');
  const off = shared.subscribeSharedTerminalWs(() => {});
  TestSocket.instances[0].onclose?.({ code });
  await vi.advanceTimersByTimeAsync(2999);
  expect(TestSocket.instances).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(TestSocket.instances).toHaveLength(2);
  off(); await vi.advanceTimersByTimeAsync(401);
});
