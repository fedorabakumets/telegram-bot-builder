/** @fileoverview Обнаружение оборванных терминальных соединений и очистка таймера сервера. */
import { WebSocket, type WebSocketServer } from 'ws';

/**
 * Проверяет транспорт нативным ping/pong без обращений к хранилищу сессий.
 * @param server - Сервер терминальных соединений.
 * @param intervalMs - Период проверки транспорта.
 * @returns Завершение регистрации обработчиков сервера.
 */
export function installTerminalHeartbeat(server: WebSocketServer, intervalMs = 30_000): void {
  const awaitingPong = new WeakSet<WebSocket>();
  server.on('connection', socket => {
    socket.on('pong', () => awaitingPong.delete(socket));
  });
  const timer = setInterval(() => {
    for (const socket of server.clients) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (awaitingPong.has(socket)) { socket.terminate(); continue; }
      awaitingPong.add(socket);
      socket.ping();
    }
  }, intervalMs);
  timer.unref();
  server.once('close', () => clearInterval(timer));
}
