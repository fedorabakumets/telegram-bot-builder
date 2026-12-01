/**
 * @fileoverview Общее WebSocket-соединение к /api/terminal?projectId=0&tokenId=0
 * @module client/lib/shared-terminal-ws
 */

import { setSharedTerminalWsState, setSharedAnalyticsBridgeState } from './shared-terminal-ws-state';
import { createSharedTerminalWsRetry } from './shared-terminal-ws-retry';
export { getSharedTerminalWsState, getSharedAnalyticsBridgeState, subscribeSharedTerminalWsState } from './shared-terminal-ws-state';

/** Обработчик входящего сообщения Terminal WS */
type TerminalMessageListener = (data: unknown) => void;

/** Активное соединение */
let ws: WebSocket | null = null;
/** Число активных подписчиков */
let subscriberCount = 0;
/** Единственная ожидающая попытка с нарастающей задержкой. */
const reconnect = createSharedTerminalWsRetry();
/** Устойчивое открытие предотвращает перезапросы при кратковременном восстановлении сети. */
let stableTimer: ReturnType<typeof setTimeout> | null = null;
/** Таймер ping для удержания соединения */
let pingTimer: ReturnType<typeof setInterval> | null = null;
/** Таймер отложенного закрытия при падении числа подписчиков до 0 */
let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
/** Задержка перед закрытием сокета без подписчиков (мс), гасит быстрый churn 1↔0 */
const DISCONNECT_DELAY_MS = 400;
/** Подписчики на сообщения */
const listeners = new Set<TerminalMessageListener>();
/** Подписчики на переподключение (не первое открытие) */
const reconnectListeners = new Set<() => void>();
/** Было ли уже хотя бы одно успешное подключение */
let hasConnectedOnce = false;

/** Префикс логов ошибок общего Terminal WS */
const LOG_PREFIX = '[SharedTerminalWS]';

/**
 * Открывает WebSocket если ещё не подключён
 */
function ensureConnected(): void {
  if (typeof window === 'undefined') return;
  // Появился интерес к соединению — отменяем отложенное закрытие
  if (disconnectTimer) {
    clearTimeout(disconnectTimer);
    disconnectTimer = null;
  }
  /** Новые подписки не должны обходить задержку после сетевой ошибки. */
  if (reconnect.pending || subscriberCount === 0) return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${window.location.host}/api/terminal?projectId=0&tokenId=0`;
  setSharedTerminalWsState('connecting');
  const connection = new WebSocket(url);
  ws = connection;
  let stable = false;
  let ready = false;
  let notified = false;
  let restored = false;
  /** Подтверждает восстановление только после авторизации сервера и устойчивого транспорта. */
  const confirmRecovery = () => {
    if (!stable || !ready || notified || ws !== connection || connection.readyState !== WebSocket.OPEN) return;
    notified = true;
    reconnect.reset();
    if (restored) reconnectListeners.forEach((listener) => listener());
  };

  connection.onmessage = (event) => {
    if (ws !== connection) return;
    try {
      const msg = JSON.parse(event.data as string);
      /** Начальный статус приходит только после серверной авторизации, даже если аналитика недоступна. */
      if (msg?.type === 'analytics-status' && typeof msg.data?.connected === 'boolean') {
        ready = true;
        setSharedAnalyticsBridgeState(msg.data.connected);
      }
      listeners.forEach((listener) => listener(msg));
      confirmRecovery();
    } catch {
      // Игнорируем некорректные сообщения
    }
  };

  connection.onopen = () => {
    if (ws !== connection) return;
    setSharedTerminalWsState('connected');
    restored = hasConnectedOnce;
    hasConnectedOnce = true;
    stableTimer = setTimeout(() => {
      stableTimer = null;
      stable = true;
      confirmRecovery();
    }, 1500);
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ command: 'ping' }));
      }
    }, 20_000);
  };

  connection.onclose = (event) => {
    if (ws !== connection) return;
    setSharedTerminalWsState('disconnected');
    ws = null;
    if (stableTimer) clearTimeout(stableTimer);
    stableTimer = null;
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    /** Отказ авторизации требует новой подписки после входа, временный сбой допускает повтор. */
    if (subscriberCount > 0 && ![4003, 1008].includes(event?.code ?? 0)) {
      reconnect.schedule(ensureConnected);
    }
  };

  connection.onerror = (event) => {
    if (ws !== connection) return;
    console.error(`${LOG_PREFIX} Ошибка WebSocket-соединения:`, event);
    connection.close();
  };
}

/**
 * Немедленно закрывает соединение и сбрасывает все таймеры.
 * Вызывается только когда подтверждено, что подписчиков нет.
 */
function closeConnectionNow(): void {
  reconnect.cancel();
  if (stableTimer) clearTimeout(stableTimer);
  stableTimer = null;
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
  const closing = ws;
  ws = null;
  setSharedTerminalWsState('disconnected');
  closing?.close();
}

/**
 * Планирует отложенное закрытие соединения при отсутствии подписчиков.
 * Закрытие откладывается на DISCONNECT_DELAY_MS, чтобы быстрый churn подписчиков
 * (1↔0 при открытии/закрытии диалогов, React StrictMode в dev) не пересоздавал сокет.
 * Если за время задержки появится новый подписчик — ensureConnected отменит таймер.
 */
function maybeDisconnect(): void {
  if (subscriberCount > 0) return;
  if (disconnectTimer) return;
  disconnectTimer = setTimeout(() => {
    disconnectTimer = null;
    // Повторная проверка: за время задержки мог появиться подписчик
    if (subscriberCount > 0) return;
    closeConnectionNow();
  }, DISCONNECT_DELAY_MS);
}

/**
 * Подписывается на сообщения общего Terminal WebSocket
 * @param listener - Обработчик входящих сообщений
 * @returns Функция отписки
 */
export function subscribeSharedTerminalWs(listener: TerminalMessageListener): () => void {
  listeners.add(listener);
  subscriberCount += 1;
  ensureConnected();
  let subscribed = true;
  return () => {
    if (!subscribed) return;
    subscribed = false;
    listeners.delete(listener);
    subscriberCount -= 1;
    maybeDisconnect();
  };
}

/**
 * Подписывается на переподключение общего Terminal WebSocket
 * @param listener - Обработчик переподключения
 * @returns Функция отписки
 */
export function onSharedTerminalWsReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => reconnectListeners.delete(listener);
}
