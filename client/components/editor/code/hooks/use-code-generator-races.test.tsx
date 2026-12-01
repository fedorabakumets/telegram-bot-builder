/** @fileoverview Регрессии асинхронной генерации при смене проекта, повторном запросе и скрытии панели. */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { BotData } from '@shared/schema';
import { useCodeGenerator } from './use-code-generator';
const mocks = vi.hoisted(() => ({ request: vi.fn(), query: vi.fn(), env: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQuery: (options: unknown) => mocks.query(options) }));
vi.mock('@/queryClient', () => ({ apiRequest: mocks.request }));
vi.mock('@lib/bot-generator', () => ({ generateEnvFile: mocks.env }));

/** Ожидающий ответ серверной генерации. */
interface PendingCode {
  /** Управляемый ответ API. */
  promise: Promise<{ /** Сгенерированный Python. */ code: string }>;
  /** Завершает текущий запрос заданным содержимым. */
  resolve: (value: { /** Сгенерированный Python. */ code: string }) => void;
}
const requests: PendingCode[] = [];
const botData = { nodes: [], connections: [] } as unknown as BotData;

beforeEach(() => {
  requests.length = 0;
  mocks.query.mockReset().mockReturnValue({ data: undefined });
  mocks.env.mockReset().mockImplementation((...values: unknown[]) => JSON.stringify(values));
  mocks.request.mockReset().mockImplementation(() => {
    let resolve!: PendingCode['resolve'];
    const promise = new Promise<{ code: string }>(complete => { resolve = complete; });
    requests.push({ promise, resolve });
    return promise;
  });
});

it('после смены проекта не показывает старый ответ и завершает актуальную генерацию', async () => {
  const { result, rerender } = renderHook(({ projectId }) => useCodeGenerator({
    botData, projectName: 'Одинаковое имя', projectId,
  }), { initialProps: { projectId: 12 } });
  let loading!: Promise<void>;
  act(() => { loading = result.current.loadContent('python'); });
  rerender({ projectId: 13 });
  await act(async () => { requests[0].resolve({ code: 'код проекта 12' }); });
  expect(result.current.codeContent.python).not.toBe('код проекта 12');
  expect(mocks.request).toHaveBeenLastCalledWith('POST', '/api/projects/13/generate', expect.any(Object));
  await act(async () => { requests[1].resolve({ code: 'код проекта 13' }); await loading; });
  expect(result.current.codeContent.python).toBe('код проекта 13');
  expect(result.current.isLoading).toBe(false);
});

it('не раскрывает уже загруженный код предыдущего проекта даже до нового loadContent', async () => {
  const { result, rerender } = renderHook(({ projectId }) => useCodeGenerator({
    botData, projectName: 'Одинаковое имя', projectId,
  }), { initialProps: { projectId: 12 } });
  let loading!: Promise<void>;
  act(() => { loading = result.current.loadContent('python'); });
  await act(async () => { requests[0].resolve({ code: 'секретный код проекта 12' }); await loading; });
  expect(result.current.codeContent.python).toBe('секретный код проекта 12');
  rerender({ projectId: 13 });
  expect(result.current.codeContent.python).toBe('');
  expect(requests).toHaveLength(2);
  expect(mocks.request).toHaveBeenLastCalledWith('POST', '/api/projects/13/generate', expect.any(Object));
  await act(async () => { requests[1].resolve({ code: 'код нового проекта' }); });
  expect(result.current.codeContent.python).toBe('код нового проекта');
});

it('поздний предыдущий запрос не заменяет принудительный и не снимает его индикатор', async () => {
  const { result } = renderHook(() => useCodeGenerator({ botData, projectName: 'Проект', projectId: 12 }));
  let first!: Promise<void>;
  let forced!: Promise<void>;
  act(() => { first = result.current.loadContent('python'); });
  act(() => { forced = result.current.loadContent('python', true); });
  await act(async () => { requests[0].resolve({ code: 'устаревший код' }); await first; });
  expect(result.current.codeContent.python).not.toBe('устаревший код');
  expect(result.current.isLoading).toBe(true);
  await act(async () => { requests[1].resolve({ code: 'принудительно обновлённый код' }); await forced; });
  expect(result.current.codeContent.python).toBe('принудительно обновлённый код');
  expect(result.current.isLoading).toBe(false);
});

it('скрытая панель не принимает ответ и при повторном открытии загружает текущий файл', async () => {
  const { result, rerender } = renderHook(({ enabled }) => useCodeGenerator({
    botData, projectName: 'Проект', projectId: 12, enabled,
  }), { initialProps: { enabled: true } });
  let first!: Promise<void>;
  act(() => { first = result.current.loadContent('python'); });
  rerender({ enabled: false });
  await act(async () => { requests[0].resolve({ code: 'ответ скрытой панели' }); await first; });
  expect(result.current.codeContent.python).toBe('');
  expect(result.current.isLoading).toBe(false);
  rerender({ enabled: true });
  let current!: Promise<void>;
  act(() => { current = result.current.loadContent('python'); });
  expect(requests).toHaveLength(2);
  await act(async () => { requests[1].resolve({ code: 'актуальный ответ' }); await current; });
  expect(result.current.codeContent.python).toBe('актуальный ответ');
});

it('обновляет уже открытый env после позднего получения токена и пользовательских переменных', async () => {
  const metadata: Record<string, unknown> = {};
  mocks.query.mockImplementation((options: { /** Ключ запроса метаданных. */ queryKey: string[] }) => ({ data: metadata[options.queryKey[0]] }));
  const { result, rerender } = renderHook(() => useCodeGenerator({ botData, projectName: 'Проект', projectId: 12 }));
  await act(async () => { await result.current.loadContent('env'); });
  expect(result.current.codeContent.env).toContain('YOUR_BOT_TOKEN_HERE');
  metadata['/api/projects/12/tokens/first'] = { id: 8, hasToken: true, token: 'актуальный-токен' };
  metadata['/api/projects/12/admin-ids'] = { adminIds: '101,202' };
  metadata['/api/projects/12/tokens/8/env-variables'] = { items: [{ key: 'SHOP', value: 'ready' }] };
  rerender();
  await waitFor(() => expect(result.current.codeContent.env).toContain('актуальный-токен'));
  expect(result.current.codeContent.env).toContain('101,202');
  expect(result.current.codeContent.env).toContain('SHOP');
  expect(result.current.codeContent.env).toContain('ready');
});

it('обновляет открытый JSON при изменении сценария без повторного явного loadContent', async () => {
  const source = { nodes: [{ id: 'one', position: { x: 1, y: 2 } }] } as unknown as BotData;
  const updated = { nodes: [{ id: 'one', position: { x: 30, y: 40 } }] } as unknown as BotData;
  const { result, rerender } = renderHook(({ data }) => useCodeGenerator({ botData: data, projectName: 'Проект' }), {
    initialProps: { data: source },
  });
  await act(async () => { await result.current.loadContent('json'); });
  expect(JSON.parse(result.current.codeContent.json).nodes[0].position.x).toBe(1);
  rerender({ data: updated });
  await waitFor(() => expect(JSON.parse(result.current.codeContent.json).nodes[0].position).toEqual({ x: 30, y: 40 }));
});

it('не перегенерирует ранее открытый JSON при изменениях скрытого сценария', async () => {
  const serialize = vi.fn(() => ({ nodes: [] }));
  const source = { nodes: [], toJSON: serialize } as unknown as BotData;
  const { result, rerender } = renderHook(({ data, enabled }) => useCodeGenerator({ botData: data, projectName: 'Проект', enabled }), {
    initialProps: { data: source, enabled: true },
  });
  await act(async () => { await result.current.loadContent('json'); });
  expect(serialize).toHaveBeenCalledTimes(1);
  rerender({ data: { ...source }, enabled: false });
  rerender({ data: { ...source }, enabled: false });
  await act(async () => {});
  expect(serialize).toHaveBeenCalledTimes(1);
  expect(mocks.request).not.toHaveBeenCalled();
});
