/** @fileoverview Проверка раздела «Подробнее» для текущего метода в обычной панели свойств HTTP-ноды. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import type { OperationTemplate } from '@shared/api-collections/types';
import { HttpRequestConfiguration } from '../properties/components/configuration/http-request-configuration';
import { operationResourceUrl } from './use-operation-guide';

const collectionId = '4bf74b2c-d704-4094-b932-c85ed90e0ea9';
const projectId = 7;
const details = { name: 'Подробнее' };
const first = { collectionId, collectionTitle: 'Склад', method: 'GET' as const, path: '/items' };
const second = { ...first, method: 'POST' as const };
type Source = NonNullable<Node['data']['httpCollectionOperation']>;
afterEach(() => { cleanup(); vi.mocked(fetch).mockReset(); });

/**
 * Собирает точечную справку с адресом внешней документации, который выдал сервер проекта.
 * @param source - Операция из коллекции.
 * @param documentationUrl - Необязательная ссылка на опубликованное описание операции.
 * @param documentationDescription - Пояснение, полученное вместе со ссылкой.
 * @returns Справка для панели HTTP-ноды.
 */
function guide(source: Source, documentationUrl?: string, documentationDescription?: string): OperationTemplate {
  return { method: source.method, path: source.path, servers: [], parameters: [], documentationUrl, documentationDescription };
}

/**
 * Открывает панель с настоящим кэшем запросов и позволяет выбрать другую ноду без размонтирования.
 * @param documentationUrl - Начальный адрес документации первого метода.
 * @param description - Пояснение к первой ссылке.
 * @returns Способ переключить операцию или открыть обычную HTTP-ноду.
 */
function openPanel(documentationUrl?: string, description?: string) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Изолируем запросы справки от загрузки профиля в панели HTTP-ноды. */
  cache.setQueryData(['/api/auth/me'], null);
  cache.setQueryData([operationResourceUrl(projectId, collectionId, first)], guide(first, documentationUrl, description));
  const update = vi.fn();
  /** Показывает одну и ту же панель с данными выбранной ноды. */
  function form(source?: Source) {
    const node = nodeSchema.parse({ id: source?.method ?? 'manual', type: 'http_request', position: { x: 0, y: 0 },
      data: { httpRequestUrl: 'https://request.test/items', httpRequestMethod: source?.method ?? 'GET', httpCollectionOperation: source } });
    return <QueryClientProvider client={cache}><HttpRequestConfiguration projectId={projectId}
      selectedNode={node} onNodeUpdate={update} /></QueryClientProvider>;
  }
  const view = render(form(first));
  return (source?: Source) => view.rerender(form(source));
}

it('показывает описание обычным текстом и полный адрес перед параметрами; ссылка открывается в новой вкладке', () => {
  const url = 'https://manual.test/api/v2#list-items';
  const description = 'Правила <b>постраничного</b> чтения.';
  openPanel(url, description);
  const region = screen.getByRole('region', details);
  const text = within(region).getByText(description);
  expect(text).toBeVisible();
  expect(text.querySelector('b')).toBeNull();
  const anchor = within(region).getByRole<HTMLAnchorElement>('link', { name: url });
  expect(anchor).toHaveTextContent(url);
  expect(anchor).toHaveAttribute('href', url);
  expect(anchor).toHaveAttribute('target', '_blank');
  expect(anchor.relList.contains('noopener')).toBe(true);
  expect(anchor.relList.contains('noreferrer')).toBe(true);
  const request = screen.getByRole('heading', { name: 'Запрос' });
  const query = screen.getByRole('heading', { name: 'Query параметры' });
  for (const section of [request, query]) {
    expect(region.compareDocumentPosition(section) & region.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(fetch).not.toHaveBeenCalled();
});

it('оставляет в разделе только заголовок и ссылку, когда описание отсутствует', () => {
  const url = 'https://manual.test/stock';
  openPanel(url);
  const section = screen.getByRole('region', details);
  expect(within(section).getByRole('link', { name: url })).toBeVisible();
  expect(section.textContent?.trim()).toBe('Подробнее' + url);
});

it.each([undefined, 'javascript:void(0)', 'data:text/plain,example'])(
  'скрывает весь раздел при отсутствующем или недопустимом адресе %s', url => {
    openPanel(url, 'Описание без безопасного адреса');
    expect(screen.queryByRole('region', details)).toBeNull();
    expect(screen.queryByText('Описание без безопасного адреса')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

it('убирает чужую ссылку сразу при смене метода и показывает ссылку только из новой справки', async () => {
  const original = 'https://manual.test/read';
  const next = 'https://manual.test/create';
  let release!: (response: Response) => void;
  const request = new Promise<Response>(resolve => { release = resolve; });
  vi.mocked(fetch).mockReturnValueOnce(request);
  const select = openPanel(original, 'Описание чтения');
  expect(screen.getByRole('link', { name: original })).toHaveAttribute('href', original);
  select(second);
  expect(screen.queryByRole('region', details)).toBeNull();
  expect(screen.queryByText('Описание чтения')).toBeNull();
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe(operationResourceUrl(projectId, collectionId, second));
  await act(async () => { release(Response.json(guide(second, next, 'Описание создания'))); });
  const created = within(await screen.findByRole('region', details));
  expect(created.getByRole('link', { name: next })).toHaveAttribute('href', next);
  expect(created.getByText('Описание создания')).toBeVisible();
  expect(screen.queryByRole('link', { name: original })).toBeNull();
  select();
  expect(screen.queryByRole('region', details)).toBeNull();
  select(first);
  expect(screen.getByRole('link', { name: original })).toHaveAttribute('href', original);
  expect(screen.queryByText('Описание создания')).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});
