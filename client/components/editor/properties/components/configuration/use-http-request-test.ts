/** @fileoverview Явный тестовый запуск HTTP-ноды с отменой и сохранением последнего полученного ответа в панели. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Node } from '@shared/schema';
import { httpRequestTestResultSchema, type HttpRequestTestResult } from '@shared/http-request-test';
import { HttpResponseError } from '@/lib/http-response-error';
import { apiRequest } from '@/queryClient';
import { collectionSessionSignal } from '@/utils/collection-session-cache';

/** Входные данные одного запуска из текущей формы. */
interface TestInput {
  /** Актуальные настройки HTTP-ноды, включая ещё не сохранённые в проект изменения. */
  data: Node['data'];
  /** Значения переменных для этого запуска. */
  variables?: Record<string, unknown>;
  /** Идентификатор выбранного токена проекта. */
  tokenId?: number;
}

/** Состояние запроса в текущей панели. */
interface TestState {
  /** Сервер обрабатывает запрос. */
  pending: boolean;
  /** Пояснение ошибки текущей попытки. */
  error: string | null;
  /** Последний полученный ответ этой ноды. */
  result: HttpRequestTestResult | null;
}

const idle: TestState = { pending: false, error: null, result: null };

/**
 * Возвращает сообщение интерфейса без данных запроса и содержимого ответа об ошибке.
 * @param cause - Исключение транспорта или ошибка формата результата.
 * @returns Пояснение для пользователя.
 */
function errorMessage(cause: unknown): string {
  if (cause instanceof HttpResponseError) {
    const code = 'code' in cause ? cause.code : undefined;
    switch (code) {
      case 'DESTINATION_BLOCKED': return 'Для проверки укажите публичный адрес HTTP или HTTPS.';
      case 'MISSING_TEST_VARIABLE': return 'Заполните тестовые значения переменных запроса.';
      case 'BOT_TOKEN_REQUIRED': return 'Выберите токен бота этого проекта для подстановки bot_token.';
      case 'BOT_TOKEN_DESTINATION': return 'Токен проекта можно подставить в путь HTTPS-запроса к api.telegram.org.';
      case 'BOT_NOT_FOUND': return 'Подключение бота не найдено в этом проекте.';
      case 'BATCH_NOT_SUPPORTED': return 'Для проверки одного запроса отключите пакетный режим.';
      case 'NETWORK_ERROR': return 'Не удалось получить ответ от указанного сервера.';
      case 'ABORTED': return 'Проверка запроса прервана.';
    }
    switch (cause.status) {
      case 401: return 'Войдите в аккаунт, чтобы проверить запрос.';
      case 403: return 'Сервер отклонил проверку. Проверьте права доступа и адрес запроса.';
      case 404: return 'Проект или выбранный ресурс не найден.';
      case 400: case 422: return 'Проверьте адрес, параметры и тестовые значения переменных.';
      case 413: return 'Размер запроса или ответа превышает допустимый.';
      case 429: return 'Слишком много проверок. Повторите попытку позже.';
      case 408: case 504: return 'Истекло время ожидания ответа.';
    }
  }
  return 'Не удалось проверить запрос. Повторите попытку.';
}

/**
 * Отправляет ровно один запрос по нажатию и игнорирует запоздавшие результаты после смены контекста.
 * @param projectId - Текущий проект.
 * @param nodeId - Идентификатор открытой ноды.
 * @returns Команды запуска, отмены и очистки, состояние и последний полученный ответ.
 */
export function useHttpRequestTest(projectId: number | undefined, nodeId: string) {
  const cache = useQueryClient();
  const scope = useMemo(() => ({ projectId, nodeId }), [projectId, nodeId]);
  const mounted = useRef<typeof scope | null>(null);
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState(idle);
  const abort = useCallback(() => { active.current?.abort(); active.current = null; }, []);
  const cancel = useCallback(() => {
    abort();
    setState(previous => ({ ...previous, pending: false }));
  }, [abort]);
  const reset = useCallback(() => { abort(); setState(idle); }, [abort]);

  useLayoutEffect(() => {
    mounted.current = scope;
    reset();
    let session = collectionSessionSignal(cache);
    /** Сбрасывает результат при смене владельца и подписывается на следующую сессию этой вкладки. */
    function sessionChanged() {
      reset();
      session = collectionSessionSignal(cache);
      session.addEventListener('abort', sessionChanged, { once: true });
    }
    session.addEventListener('abort', sessionChanged, { once: true });
    return () => {
      session.removeEventListener('abort', sessionChanged);
      mounted.current = null;
      abort();
    };
  }, [scope, cache, abort, reset]);

  /** Возвращает полученный ответ или undefined, когда проверка не дала результата. */
  const run = useCallback(async (input: TestInput): Promise<HttpRequestTestResult | undefined> => {
    if (mounted.current !== scope || active.current || !projectId || !nodeId) return undefined;
    const request = new AbortController();
    active.current = request;
    setState(previous => ({ ...previous, pending: true, error: null }));
    try {
      const body = await apiRequest('POST', `/api/projects/${projectId}/http-request-test`,
        { nodeId, data: input.data, variables: input.variables, tokenId: input.tokenId }, { signal: request.signal });
      if (request.signal.aborted) return undefined;
      const result = httpRequestTestResultSchema.parse(body);
      setState({ pending: false, error: null, result });
      return result;
    } catch (cause) {
      if (!request.signal.aborted) setState(previous => ({ ...previous, pending: false, error: errorMessage(cause) }));
      return undefined;
    } finally {
      if (active.current === request) active.current = null;
    }
  }, [projectId, nodeId, scope]);
  return { ...state, run, cancel, reset };
}
