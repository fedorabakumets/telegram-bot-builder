/** @fileoverview Изолированные каналы для регрессий синхронизации канваса без доступа к сети. */
import { vi } from 'vitest';

/** Управляемый межвкладочный канал. */
export class CanvasTestChannel {
  /** Каналы текущего теста. */
  static instances: CanvasTestChannel[] = [];
  /** Обработчик доставки удалённого сообщения. */
  onmessage?: (event: { /** Сообщение другой вкладки. */ data: unknown }) => void;
  /** Отправки локального снимка. */
  postMessage = vi.fn();
  /** Завершение работы канала. */
  close = vi.fn();
  /** Регистрирует канал без подключения к другим окнам. */
  constructor() { CanvasTestChannel.instances.push(this); }
  /**
   * Доставляет пакет от другого клиента.
   * @param data - Сообщение протокола синхронизации.
   */
  receive(data: unknown): void { this.onmessage?.({ data }); }
}

/** Открытый сокет без реального сетевого транспорта. */
export class CanvasTestSocket {
  /** Код открытого соединения WebSocket. */
  static OPEN = 1;
  /** Сокеты текущего теста. */
  static instances: CanvasTestSocket[] = [];
  /** Текущее состояние соединения. */
  readyState = CanvasTestSocket.OPEN;
  /** Обработчик подключения. */
  onopen?: () => void;
  /** Обработчик закрытия. */
  onclose?: () => void;
  /** Обработчик входящего пакета. */
  onmessage?: (event: { /** Пакет в формате JSON. */ data: string }) => void;
  /** Обработчик ошибки транспорта. */
  onerror?: () => void;
  /** Запись пакетов протокола. */
  send = vi.fn();
  /** Завершение сокета без доставки побочных событий. */
  close = vi.fn();
  /** Регистрирует экземпляр без открытия сети. */
  constructor() { CanvasTestSocket.instances.push(this); }
}

/** Устанавливает независимые от сети транспорты перед тестом. */
export function installCanvasTestTransport(): void {
  CanvasTestChannel.instances = [];
  CanvasTestSocket.instances = [];
  vi.stubGlobal('BroadcastChannel', CanvasTestChannel);
  vi.stubGlobal('WebSocket', CanvasTestSocket);
}
