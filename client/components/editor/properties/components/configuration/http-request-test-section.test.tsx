/** @fileoverview Проверка запуска из настроек HTTP-ноды, выбора контекста и раскрытия ответа. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { HttpRequestConfiguration } from './http-request-configuration';
import { operationResourceUrl } from '@/components/editor/api-collections/use-operation-guide';

const demoUrl = 'https://example.test/items';
const result = { status: 201, durationMs: 52, body: 'Готово', format: 'text', capturedAt: '2026-01-02T03:04:05.000Z' };
const runUrl = '/api/projects/6/http-request-test';
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

/**
 * Открывает настоящие поля HTTP-ноды с локальными данными для аккаунта и подключений.
 * @param data - Настройки проверяемого запроса.
 * @returns Текущий черновик, записываемый формой.
 */
function open(data: Partial<Node['data']> = {}) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  cache.setQueryData(['/api/auth/me'], { id: 1 });
  cache.setQueryData(['/api/projects/6/tokens'], [{ id: 9, name: 'Тестовый бот' }]);
  /** Подставляет метаданные операции с примером для проверки формы без сети. */
  const source = data.httpCollectionOperation;
  if (source?.collectionId) cache.setQueryData([operationResourceUrl(6, source.collectionId, source)], {
    ...source, servers: [], parameters: [{ name: 'name', in: 'query', type: 'string', required: false, example: 'Мой бот' }],
  });
  let node = nodeSchema.parse({ id: 'check', type: 'http_request', position: { x: 0, y: 0 },
    data: { httpRequestUrl: demoUrl, httpRequestMethod: 'POST', ...data } });
  const update = vi.fn((_: string, patch: Partial<Node['data']>) => {
    node = { ...node, data: { ...node.data, ...patch } }; view.rerender(panel());
  });
  const panel = () => <QueryClientProvider client={cache}>
    <HttpRequestConfiguration projectId={6} selectedNode={node} onNodeUpdate={update} />
  </QueryClientProvider>;
  const view = render(panel());
  return { current: () => node.data, update };
}

it('по нажатию отправляет один актуальный черновик и раскрывает результат, который можно свернуть и очистить', async () => {
  let finish!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const form = open({ httpRequestEnablePagination: true });
  const section = within(screen.getByRole('region', { name: 'Проверка HTTP-запроса' }));
  expect(section.getByText(/один запрос.*следующим страницам/i)).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'URL запроса' }), { target: { value: demoUrl + '/42' } });
  fireEvent.click(section.getByRole('button', { name: 'Параметры проверки' }));
  const values = section.getByRole('textbox', { name: 'Тестовые переменные (JSON)' });
  const run = section.getByRole('button', { name: 'Проверить запрос' });
  fireEvent.change(values, { target: { value: '{' } });
  expect(run).toBeDisabled();
  fireEvent.change(values, { target: { value: '{"page":2}' } });
  fireEvent.change(section.getByRole('combobox', { name: 'Подключение бота' }), { target: { value: '9' } });
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(run);
  expect(section.getByRole('button', { name: 'Выполняется…' })).toBeDisabled();
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect([url, options?.method]).toEqual([runUrl, 'POST']);
  expect(JSON.parse(String(options?.body))).toEqual({ nodeId: 'check', data: form.current(), variables: { page: 2 }, tokenId: 9 });
  await act(async () => finish(Response.json(result)));
  expect(await section.findByText('HTTP 201')).toBeVisible();
  expect(section.getByText('Готово')).toBeVisible();
  const disclosure = section.getByRole('button', { name: 'Результат проверки' });
  fireEvent.click(disclosure);
  expect(section.queryByText('Готово')).toBeNull();
  fireEvent.click(disclosure);
  fireEvent.click(section.getByRole('button', { name: 'Очистить результат' }));
  expect(section.queryByRole('button', { name: 'Результат проверки' })).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('отключает запуск для пакетного запроса и подсказывает причину', () => {
  open({ httpRequestBatchEnabled: true });
  expect(screen.getByRole('button', { name: 'Проверить запрос' })).toBeDisabled();
  expect(screen.getByText(/отключите пакетный режим/i)).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});

it('показывает составные ссылки, отличает пропуск от null и выводит ошибку внешнего API', async () => {
  open({
    httpRequestUrl: 'https://api.telegram.org/bot{bot_token}/sendMessage?text=Я+{info.result.first_name}+(@{info.result.username})&chat_id={chat_id}',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Параметры проверки' }));
  const json = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Тестовые переменные (JSON)' });
  expect(JSON.parse(json.value)).toEqual({ 'info.result.first_name': null, 'info.result.username': null, chat_id: null });
  fireEvent.change(json, { target: { value: '{"info.result.first_name":"Демо","info.result.username":"demo"}' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Подключение бота' }), { target: { value: '9' } });
  fireEvent.click(screen.getByRole('button', { name: 'Проверить запрос' }));
  expect(json).toHaveFocus();
  expect(screen.getByRole('alert')).toHaveTextContent('Добавьте недостающие переменные');
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(json, { target: { value: '{"info.result.first_name":"Демо","info.result.username":"demo","chat_id":null}' } });
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ...result, status: 400, format: 'json',
    body: { ok: false, error_code: 400, description: 'Bad Request: chat_id is empty' } }));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить запрос' }));
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).variables.chat_id).toBeNull();
  expect(await screen.findByText('HTTP 400')).toBeVisible();
  expect(screen.getByText(/Bad Request: chat_id is empty/)).toBeVisible();
});

it('показывает пример для пустого query-поля при раскрытии и отправляет его только в тест', async () => {
  const form = open({ httpRequestUrl: demoUrl + '?name=', httpCollectionOperation: {
    collectionId: '00000000-0000-4000-8000-000000000001', collectionTitle: 'Тест', method: 'POST', path: '/items',
  } });
  fireEvent.click(screen.getByRole('button', { name: 'Параметры проверки' }));
  const json = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Тестовые переменные (JSON)' });
  expect(JSON.parse(json.value)).toEqual({ name: 'Мой бот' });
  expect(fetch).not.toHaveBeenCalled();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(result));
  fireEvent.click(screen.getByRole('button', { name: 'Проверить запрос' }));
  expect(await screen.findByText('HTTP 201')).toBeVisible();
  const payload = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
  expect(new URL(payload.data.httpRequestUrl).searchParams.get('name')).toBe('Мой бот');
  expect(form.update).not.toHaveBeenCalled();
});

it('показывает ошибку запуска и позволяет повторить запрос', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ code: 'REQUEST_FAILED', message: 'Не удалось получить ответ.' }, { status: 502 }));
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Проверить запрос' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Проверить запрос' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Результат проверки' })).toBeNull();
});
