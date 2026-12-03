/** @fileoverview Проверка раскрытия коллекций, поиска и безопасного добавления метода на текущий лист. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiCollectionsEntry } from '../components/api-collections-entry';
import { watchCollectionSession } from '@/utils/collection-session-cache';

/** Тестовый проект с двумя методами и техническим идентификатором в шаблоне пути. */
const base = '/api/projects/17/api-collections';
const metadata = { id: 'my-api', title: 'Склад', apiVersion: '1', openapiVersion: '3.1.0', operationCount: 2 };
const findItem = { method: 'GET', path: '/items/{id}', operationId: 'findItem', summary: 'Найти товар' };
const operations = [findItem, { method: 'POST', path: '/items', operationId: 'createItem', summary: 'Создать товар' }];
const template = { ...findItem, servers: ['https://stock.example'], parameters: [] };

/**
 * Настраивает чтение метаданных, краткого списка и точечного шаблона.
 * @param operationReply - Ответ на отдельное чтение подробностей операции.
 * @returns Транспорт, доступный для проверки числа и адреса запросов.
 */
function serve(operationReply: (options?: RequestInit) => Promise<Response>) {
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === base) return Response.json({ items: [metadata] });
    if (url === base + '/my-api') return Response.json({ ...metadata, operations });
    if (url === base + '/my-api/operation?method=GET&path=%2Fitems%2F%7Bid%7D') return operationReply(options);
    throw new Error('Неожиданный ресурс');
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

/**
 * Открывает группу коллекций в отдельном проектном кэше и позволяет переключать лист.
 * @returns Действие добавления на холст и переключатель листа.
 */
function palette() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const add = vi.fn();
  /** Строит палитру для переданного идентификатора листа. */
  const content = (sheet: string) => <QueryClientProvider client={cache}>
    <ApiCollectionsEntry projectId={17} activeSheetId={sheet} onComponentAdd={add} />
  </QueryClientProvider>;
  const view = render(content('first'));
  return { add, cache, switchSheet: () => view.rerender(content('second')) };
}

/** Раскрывает две ступени палитры вплоть до готовой кнопки метода. */
async function expand() {
  fireEvent.click(screen.getByRole('button', { name: 'API-коллекции' }));
  fireEvent.click(await screen.findByRole('button', { name: /Склад/ }));
  return screen.findByRole('button', { name: 'Добавить findItem на холст (GET /items/{id})' });
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('загружает методы по раскрытию, находит по описанию и добавляет только выбранную HTTP-ноду', async () => {
  const request = serve(async () => Response.json(template));
  const view = palette();
  expect(request).not.toHaveBeenCalled();
  await expand();
  expect(request).toHaveBeenCalledTimes(2);
  expect(view.add).not.toHaveBeenCalled();
  const search = screen.getByRole('searchbox', { name: 'Найти метод' });
  fireEvent.change(search, { target: { value: 'СОЗДАТЬ' } });
  expect(screen.queryByRole('button', { name: /Добавить findItem/ })).toBeNull();
  fireEvent.change(search, { target: { value: 'данных нет' } });
  expect(screen.getByText('Методы не найдены')).toBeInTheDocument();
  fireEvent.change(search, { target: { value: 'GET /items/{id}' } });
  const plus = screen.getByRole('button', { name: /Добавить findItem/ });
  expect(plus).toBeEnabled();
  fireEvent.click(plus);
  await waitFor(() => expect(view.add).toHaveBeenCalledTimes(1));
  expect(view.add).toHaveBeenCalledWith(expect.objectContaining({ type: 'http_request', defaultData: expect.objectContaining({
    httpRequestUrl: 'https://stock.example/items/{id}', httpCollectionOperation: expect.objectContaining({
      collectionTitle: 'Склад', method: 'GET', path: '/items/{id}', operationId: 'findItem',
    }),
  }) }));
  expect(request).toHaveBeenCalledTimes(3);
});

it('отменяет отложенный плюс после перехода на другой лист и разрешает добавить заново', async () => {
  let finish!: (value: Response) => void;
  let signal: AbortSignal | null | undefined;
  const reply = vi.fn<(options?: RequestInit) => Promise<Response>>()
    .mockImplementationOnce(options => {
      signal = options?.signal;
      return new Promise(resolve => { finish = resolve; });
    }).mockResolvedValueOnce(Response.json(template));
  serve(reply);
  const view = palette();
  const plus = await expand();
  fireEvent.click(plus);
  expect(plus).toBeDisabled();
  view.switchSheet();
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(Response.json(template)));
  expect(view.add).not.toHaveBeenCalled();
  fireEvent.click(plus);
  await waitFor(() => expect(view.add).toHaveBeenCalledTimes(1));
});

it('поздний ответ на плюс после смены аккаунта не записывает справку и не добавляет ноду', async () => {
  let finish!: (value: Response) => void;
  let signal: AbortSignal | null | undefined;
  serve(options => {
    signal = options?.signal;
    return new Promise(resolve => { finish = resolve; });
  });
  const view = palette();
  view.cache.setQueryData(['/api/auth/me'], { id: 1 });
  const stop = watchCollectionSession(view.cache);
  try {
    fireEvent.click(await expand());
    act(() => { view.cache.setQueryData(['/api/auth/me'], { id: 2 }); });
    expect(signal?.aborted).toBe(true);
    await act(async () => finish(Response.json(template)));
    expect(view.add).not.toHaveBeenCalled();
    expect(view.cache.getQueriesData({ predicate: query => String(query.queryKey[0]).includes('/operation?') })).toEqual([]);
  } finally { stop(); }
});

/** Моделирует сохранение видимости в каталоге, пока палитра ожидает прежний GET. */
it('поздний ответ палитры сохраняет уже подтверждённый выбор полей', async () => {
  let finish!: (value: Response) => void;
  serve(() => new Promise(resolve => { finish = resolve; }));
  const view = palette();
  fireEvent.click(await expand());
  const key = [base + '/my-api/operation?method=GET&path=%2Fitems%2F%7Bid%7D'];
  const updated = { ...template, parameters: [{ name: 'filter', in: 'query', type: 'string', required: false, showInitially: true }] };
  act(() => { view.cache.setQueryData(key, updated); });
  await act(async () => finish(Response.json(template)));
  expect(view.add).toHaveBeenCalledTimes(1);
  expect(view.cache.getQueryData(key)).toEqual(updated);
});
