/** @fileoverview Проверка сессии и области каждого терминального соединения. */
import type { IncomingMessage } from 'http';
import type { Session, SessionData } from 'express-session';
import { WebSocket } from 'ws';
import { storage } from '../storages/storage';
/** Запрос с загруженной сессией. */
export type TerminalRequest = IncomingMessage & { /** Сессия пользователя. */ session?: Session & Partial<SessionData> };
/** Авторизованная область соединения. */
interface TerminalScope {
  /** Исходный запрос с возможностью перечитать сессию. */ request: TerminalRequest;
  /** Личность при подключении. */ userId: number;
  /** Проект либо общая подписка. */ projectId: number;
  /** Бот либо все боты. */ tokenId: number;
}
/** Контексты не переживают уничтожение соединений. */
const scopes = new WeakMap<WebSocket, TerminalScope>();
/** Одновременные проверки одной области разделяют запрос к сессии и БД без хранения результата. */
const pendingChecks = new WeakMap<WebSocket, Map<string, Promise<boolean>>>();
/** Параллельные события разных ботов также разделяют одну загрузку сессии соединения. */
const pendingSessions = new WeakMap<TerminalScope, Promise<boolean>>();
/** Отклоняет неполные, дробные и отрицательные идентификаторы. */
export function terminalScopeIds(url: string): { projectId: number; tokenId: number } | null {
  const params = new URLSearchParams(url.split('?')[1]);
  const project = params.get('projectId'), token = params.get('tokenId');
  if (!project || !token || !/^\d+$/.test(project) || !/^\d+$/.test(token)) return null;
  const projectId = Number(project), tokenId = Number(token);
  if (!Number.isSafeInteger(projectId) || !Number.isSafeInteger(tokenId) || (!projectId && tokenId)) return null;
  return { projectId, tokenId };
}
/** Проверяет проект и принадлежность бота без доверия клиентским идентификаторам. */
async function scopeAllowed(scope: TerminalScope, projectId: number, tokenId: number): Promise<boolean> {
  if (!(await storage.hasProjectAccess(projectId, scope.userId))) return false;
  if (!tokenId) return true;
  const token = await storage.getBotToken(tokenId);
  return token?.projectId === projectId;
}
/** Авторизует подписку до регистрации и отправки истории. */
export async function authorizeTerminal(ws: WebSocket, request: TerminalRequest): Promise<TerminalScope | null> {
  const ids = terminalScopeIds(request.url ?? '');
  const userId = request.session?.telegramUser?.id;
  if (!ids || !userId || !Number.isSafeInteger(userId)) return null;
  if (request.headers.origin && new URL(request.headers.origin).host !== request.headers.host) return null;
  const scope = { ...ids, request, userId };
  if (ids.projectId && !(await scopeAllowed(scope, ids.projectId, ids.tokenId))) return null;
  scopes.set(ws, scope);
  return scope;
}
/**
 * Однократно перечитывает сессию для одновременно доставляемых событий.
 * @param scope - Исходная авторизованная область соединения.
 * @returns Текущий доступ, который не сохраняется после завершения проверки.
 */
function reloadTerminalScope(scope: TerminalScope): Promise<boolean> {
  const existing = pendingSessions.get(scope);
  if (existing) return existing;
  const task = (async () => {
    await new Promise<void>((resolve, reject) => {
      const session = scope.request.session;
      if (!session) { reject(new Error('Нет сессии')); return; }
      session.reload(error => error ? reject(error) : resolve());
    });
    return scope.request.session?.telegramUser?.id === scope.userId
      && (!scope.projectId || await scopeAllowed(scope, scope.projectId, scope.tokenId));
  })().finally(() => pendingSessions.delete(scope));
  pendingSessions.set(scope, task);
  return task;
}
/**
 * Перечитывает сессию, включая удаление сессии и отзыв проектного доступа.
 * @param ws - Соединение с исходной авторизованной областью.
 * @param projectId - Проект доставляемого события.
 * @param tokenId - Бот доставляемого события.
 * @returns Текущий доступ к событию либо отказ без отправки данных.
 */
async function checkTerminalReceive(ws: WebSocket, projectId: number, tokenId: number): Promise<boolean> {
  const scope = scopes.get(ws);
  if (!scope || ws.readyState !== WebSocket.OPEN) return false;
  try {
    if (!(await reloadTerminalScope(scope))) {
      ws.close(4003, 'Авторизация или доступ изменились'); return false;
    }
    if (!projectId) return true;
    if (scope.projectId && (scope.projectId !== projectId || (scope.tokenId && tokenId && scope.tokenId !== tokenId))) return false;
    /** Права конкретного терминала уже проверены выше, повторный запрос не нужен. */
    if (scope.projectId === projectId && scope.tokenId === tokenId) return true;
    return await scopeAllowed(scope, projectId, tokenId);
  } catch {
    ws.close(1013, 'Проверка доступа временно недоступна');
    return false;
  }
}
/**
 * Объединяет только одновременно выполняющиеся проверки одной области.
 * @param ws - Авторизованное соединение.
 * @param projectId - Проект доставляемого события.
 * @param tokenId - Бот доставляемого события.
 * @returns Текущий результат проверки без кэширования разрешения между событиями.
 */
export function terminalCanReceive(ws: WebSocket, projectId = 0, tokenId = 0): Promise<boolean> {
  if (ws.readyState !== WebSocket.OPEN) return Promise.resolve(false);
  let pending = pendingChecks.get(ws);
  if (!pending) { pending = new Map(); pendingChecks.set(ws, pending); }
  const key = `${projectId}_${tokenId}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const task = checkTerminalReceive(ws, projectId, tokenId).finally(() => pending!.delete(key));
  pending.set(key, task);
  return task;
}
/** Отправляет данные только после актуальной проверки прав. */
export async function sendAuthorizedTerminal(ws: WebSocket, payload: string, projectId = 0, tokenId = 0): Promise<void> {
  if (await terminalCanReceive(ws, projectId, tokenId)) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}
