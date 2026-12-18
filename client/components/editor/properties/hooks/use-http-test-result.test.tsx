/** @fileoverview Проверка локального хранения HTTP-ответов по аккаунту, проекту и ноде. */
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useHttpTestResult } from './use-http-test-result';

/** Модель текущего аккаунта для проверки переключения владельцев. */
const account = vi.hoisted(() => ({ id: 8 }));
vi.mock('../../header/hooks/use-auth-me-query', () => ({ useAuthMeQuery: () => ({ data: { id: account.id } }) }));

afterEach(() => {
  localStorage.clear();
  account.id = 8;
});

it('восстанавливает ответ после открытия панели и изолирует его по владельцу, проекту и ноде', () => {
  const props = { projectId: 55, nodeId: 'get-me' };
  /**
   * Читает результат для переданного контекста.
   * @param target - Контекст результата.
   * @returns Состояние ответа и методы его сохранения.
   */
  const useResultAt = (target: typeof props) => useHttpTestResult(target.projectId, target.nodeId);
  const response = {
    status: 200, durationMs: 42, format: 'json' as const, capturedAt: '2026-12-03T08:03:00.000Z',
    body: { result: { first_name: 'Тест' } },
  };
  const first = renderHook(useResultAt, { initialProps: props });
  act(() => { expect(first.result.current.saveResult(response)).toBe(true); });
  first.unmount();
  const reopened = renderHook(useResultAt, { initialProps: props });
  expect(reopened.result.current.result).toEqual(response);
  reopened.rerender({ ...props, projectId: 56 });
  expect(reopened.result.current.result).toBeNull();
  reopened.rerender({ ...props, nodeId: 'send-message' });
  expect(reopened.result.current.result).toBeNull();
  account.id = 9;
  reopened.rerender(props);
  expect(reopened.result.current.result).toBeNull();
  account.id = 8;
  reopened.rerender(props);
  act(() => { reopened.result.current.clearResult(); });
  expect(reopened.result.current.result).toBeNull();
});
