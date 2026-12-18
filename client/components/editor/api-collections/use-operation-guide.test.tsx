/** @fileoverview Проверка связи ноды с ресурсом проекта и показа справки без перезаписи введённых значений. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { OperationTemplate } from '@shared/api-collections/types';
import { nodeSchema } from '@shared/schema';
import { HttpRequestConfiguration } from '../properties/components/configuration/http-request-configuration';
import { operationResourceUrl, useOperationGuide } from './use-operation-guide';

const source = { collectionId: '4bf74b2c-d704-4094-b932-c85ed90e0ea9', collectionTitle: 'Склад', method: 'POST' as const, path: '/items/{id}' };
const guide: OperationTemplate = {
  ...source, servers: [], parameters: [
    { name: 'id', in: 'path', type: 'integer', required: true, description: 'Номер товара в пути' },
    { name: 'text', in: 'query', type: 'string', required: true, description: 'Название товара' },
  ], requestBody: { required: true, mediaTypes: ['application/json'], mediaType: 'application/json',
    fields: [{ name: 'count', type: 'integer', required: true, description: 'Количество на складе' }] },
};

/** Создаёт изолированный кэш для чтения справки. */
function cacheContext() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { /** Компоненты теста. */ children: ReactNode }) =>
    <QueryClientProvider client={cache}>{children}</QueryClientProvider>;
  return { cache, wrapper };
}
afterEach(() => { cleanup(); vi.mocked(fetch).mockReset(); });

it('использует кэш плюсика и выводит справку у URL, query и тела, сохраняя ввод', () => {
  const { cache, wrapper } = cacheContext();
  /** Изолируем загрузку справки от проверки сессии панели свойств. */
  cache.setQueryData(['/api/auth/me'], null);
  cache.setQueryData([operationResourceUrl(1, source.collectionId, source)], guide);
  const node = nodeSchema.parse({ id: 'my-request', type: 'http_request', position: { x: 0, y: 0 }, data: {
    httpCollectionOperation: source, httpRequestMethod: 'POST', httpRequestQueryParams: '[{"key":"text","value":"мой текст"}]',
    httpRequestUrl: 'https://local.test/items/123', httpRequestBody: '{"count":12}',
  } });
  const update = vi.fn();
  render(<HttpRequestConfiguration selectedNode={node} projectId={1} onNodeUpdate={update} />, { wrapper });
  // Сохранённое до появления полей значение восстанавливается из пути операции.
  const pathId = screen.getByRole('textbox', { name: 'id' });
  expect(pathId).toHaveValue('123');
  expect(pathId).toHaveAccessibleDescription('Номер товара в пути');
  expect(screen.getByText('Название товара')).toBeTruthy();
  expect(screen.getByText('Количество на складе')).toBeTruthy();
  expect(screen.getByDisplayValue('мой текст')).toBeTruthy();
  expect(screen.getByDisplayValue('{"count":12}')).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it('после переноса находит единственное совпадение в новом проекте и повторно использует ответ', async () => {
  const { wrapper } = cacheContext();
  const base = '/api/projects/2/api-collections';
  const fetcher = vi.mocked(fetch);
  fetcher.mockImplementation(async url => {
    if (url === base) return Response.json({ items: ['a', 'b'].map(id => ({ id, title: 'Склад' })) });
    if (url === operationResourceUrl(2, 'b', source)) return Response.json(guide);
    return Response.json({}, { status: 404 });
  });
  const view = renderHook(({ local }) => useOperationGuide(2, local), { initialProps: { local: source }, wrapper });
  await waitFor(() => expect(view.result.current.guide).toEqual(guide));
  expect(fetcher).toHaveBeenCalledTimes(4);
  view.rerender({ local: { ...source } });
  expect(fetcher).toHaveBeenCalledTimes(4);
});

it('игнорирует неоднозначное совпадение старой ноды, а для обычного HTTP блокирует подгрузку', async () => {
  const { wrapper } = cacheContext();
  const fetcher = vi.mocked(fetch);
  fetcher.mockImplementation(async url => url === '/api/projects/3/api-collections'
    ? Response.json({ items: ['a', 'b'].map(id => ({ id, title: 'Склад' })) }) : Response.json(guide));
  const old = { ...source, collectionId: undefined };
  const view = renderHook(({ enabled }) => useOperationGuide(3, enabled ? old : undefined), {
    initialProps: { enabled: false }, wrapper,
  });
  expect(fetcher).not.toHaveBeenCalled();
  view.rerender({ enabled: true });
  await waitFor(() => expect(view.result.current.unavailable).toBe(true));
  expect(view.result.current.guide).toBeNull();
});

/** Проверяет приоритет настроек проекта и изоляцию справки после переноса. */
it('выбирает проектную операцию, а при её отсутствии ищет встроенную в текущем проекте', async () => {
  const { wrapper, cache } = cacheContext();
  const old = { ...source, collectionId: undefined };
  const builtin = { ...guide, parameters: [] };
  for (const project of [1, 2]) {
    cache.setQueryData([`/api/projects/${project}/api-collections`], { items: [
      { id: 'common', title: source.collectionTitle, builtin: true },
      { id: 'local', title: source.collectionTitle },
    ] });
  }
  cache.setQueryData([operationResourceUrl(1, 'local', source)], guide);
  vi.mocked(fetch).mockImplementation(async url => url === operationResourceUrl(2, 'common', source)
    ? Response.json(builtin) : Response.json({}, { status: 404 }));
  const view = renderHook(project => useOperationGuide(project, old), { initialProps: 1, wrapper });
  await waitFor(() => expect(view.result.current.guide).toEqual(guide));
  expect(fetch).not.toHaveBeenCalled();
  view.rerender(2);
  await waitFor(() => expect(view.result.current.guide).toEqual(builtin));
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('при отказе в доступе не ищет замену в других коллекциях', async () => {
  const { wrapper } = cacheContext();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 403 }));
  const view = renderHook(() => useOperationGuide(7, source), { wrapper });
  await waitFor(() => expect(view.result.current.unavailable).toBe(true));
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('после нового отказа скрывает старый ответ из кэша', async () => {
  const { wrapper, cache } = cacheContext();
  const key = [operationResourceUrl(7, source.collectionId, source)];
  cache.setQueryData(key, guide);
  const view = renderHook(() => useOperationGuide(7, source), { wrapper });
  expect(view.result.current.guide).toEqual(guide);
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 401 }));
  await act(() => cache.invalidateQueries({ queryKey: key }));
  await waitFor(() => expect(view.result.current.unavailable).toBe(true));
  expect(view.result.current.guide).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(1);
});
