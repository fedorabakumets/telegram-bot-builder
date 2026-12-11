/** @fileoverview Последний результат HTTP-проверки для ноды текущего аккаунта. */
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { HttpRequestTestResult } from '@shared/http-request-test';
import { useAuthMeQuery } from '../../header/hooks/use-auth-me-query';
import {
  decodeHttpTestResult, HTTP_TEST_STORAGE_EVENT, httpTestStorageKey,
  readHttpTestResult, writeHttpTestResult,
} from './http-test-result-storage';

/**
 * Слушает обновления локального хранения в текущей вкладке и соседних вкладках.
 * @param onChange - Оповещение React об изменении снимка.
 * @returns Снятие подписки при закрытии панели.
 */
function subscribe(onChange: () => void) {
  window.addEventListener(HTTP_TEST_STORAGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(HTTP_TEST_STORAGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * Читает только результат текущей ноды и сохраняет ответы вне сценария.
 * @param projectId - Текущий проект.
 * @param nodeId - Идентификатор открытой ноды.
 * @returns Владелец, последний результат, команды сохранения и очистки.
 */
export function useHttpTestResult(projectId: number | undefined, nodeId: string) {
  const { data: user } = useAuthMeQuery();
  const ownerId = user?.id ?? null;
  const key = httpTestStorageKey(ownerId, projectId, nodeId);
  const read = useCallback(() => readHttpTestResult(key), [key]);
  const snapshot = useSyncExternalStore(subscribe, read, () => null);
  const result = useMemo(() => decodeHttpTestResult(snapshot), [snapshot]);
  /** @param response - Полученный от сервера ответ тестовой операции. */
  const saveResult = (response: HttpRequestTestResult) => key !== null && writeHttpTestResult(key, response);
  /** Удаляет последний результат выбранной ноды. */
  const clearResult = () => key !== null && writeHttpTestResult(key, null);
  return { ownerId, result, saveResult, clearResult };
}
