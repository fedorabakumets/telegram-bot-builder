/** @fileoverview Проверки ранних ошибок сокета и удаления потерявших связь терминальных клиентов. */
import { EventEmitter } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import type { WebSocket, WebSocketServer } from 'ws';
import { installTerminalHeartbeat } from './terminal-heartbeat';
const mocks = vi.hoisted(() => ({ session: vi.fn(), authorize: vi.fn() }));
vi.mock('../websocket/applyWebSocketSession', () => ({ applyWebSocketSession: mocks.session }));
vi.mock('./terminal-access', () => ({ authorizeTerminal: mocks.authorize, sendAuthorizedTerminal: vi.fn() }));
vi.mock('./setupBotProcessListeners', () => ({ setupBotProcessListeners: vi.fn() }));
vi.mock('./botLogsBuffer', () => ({ startFlushTimer: vi.fn(), flushBuffer: vi.fn() }));
vi.mock('./terminal-history', () => ({ sendTerminalHistory: vi.fn() }));
vi.mock('../analytics/live-status', () => ({ analyticsTransportStatus: vi.fn() }));
import { initializeTerminalWebSocket } from './initializeTerminalWebSocket';

/**
 * Создаёт управляемый транспорт для проверки разрывов без сети.
 * @returns Событийный сокет и функции транспорта.
 */
function socketFixture() {
  return Object.assign(new EventEmitter(), { readyState: 1, ping: vi.fn(), terminate: vi.fn(), close: vi.fn() });
}
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.clearAllMocks(); });

it('удаляет клиента без pong, сохраняет ответившего и очищает таймер после закрытия сервера', () => {
  vi.useFakeTimers();
  const first = socketFixture();
  const second = socketFixture();
  const server = Object.assign(new EventEmitter(), { clients: new Set([first, second]) });
  installTerminalHeartbeat(server as unknown as WebSocketServer, 30_000);
  server.emit('connection', first); server.emit('connection', second);
  vi.advanceTimersByTime(30_000);
  expect(first.ping).toHaveBeenCalledTimes(1);
  first.emit('pong');
  vi.advanceTimersByTime(30_000);
  expect(first.terminate).not.toHaveBeenCalled();
  expect(second.terminate).toHaveBeenCalledTimes(1);
  server.emit('close');
  expect(vi.getTimerCount()).toBe(0);
});

it('обрабатывает ошибку во время загрузки сессии и не авторизует уже закрытый сокет', async () => {
  let finishSession: (() => void) | undefined;
  mocks.session.mockImplementationOnce(() => new Promise<void>(resolve => { finishSession = resolve; }));
  const server = initializeTerminalWebSocket();
  const socket = socketFixture();
  socket.terminate.mockImplementationOnce(() => { socket.readyState = 3; });
  try {
    server.emit('connection', socket as unknown as WebSocket, {});
    expect(() => socket.emit('error', new Error('Разрыв транспорта'))).not.toThrow();
    expect(socket.terminate).toHaveBeenCalledTimes(1);
    finishSession?.();
    await Promise.resolve();
    expect(mocks.authorize).not.toHaveBeenCalled();
  } finally { server.close(); }
});
