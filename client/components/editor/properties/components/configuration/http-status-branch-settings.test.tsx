/** @fileoverview Проверка ветвления по статусу из обычной HTTP-панели, включая ожидание схемы и черновик. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { AUTH_ME_QUERY_KEY } from '@/components/editor/header/hooks/use-auth-me-query';
import { HttpRequestConfiguration } from './http-request-configuration';

const createLabel = 'Разветвить по коду ответа';
const openLabel = 'Открыть условие по коду';
const collection = { collectionId: 'aa66a540-2a04-4a2d-b7f0-f43674bd9861', collectionTitle: 'Заказы', path: '/orders', method: 'GET' as const };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Формирует ноду с обычными значениями по умолчанию из файла проекта. */
function httpNode(data: Partial<Node['data']> = {}) {
  return nodeSchema.parse({ id: 'http', type: 'http_request', position: { x: 0, y: 0 }, data });
}

/**
 * Открывает панель текущего черновика и предоставляет обработчики проекта для проверки команд.
 * @param initial - Открытый HTTP-запрос.
 * @param allNodes - Сохранённые узлы активного листа.
 * @param editable - Передал ли редактор действие изменения графа.
 * @returns Команда ветвления и способ сменить текущий черновик.
 */
function openPanel(initial: Node, allNodes: Node[] = [initial], editable = true) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  /** Открывает панель с известной сессией, чтобы подмена fetch отвечала только за схему операции. */
  cache.setQueryData(AUTH_ME_QUERY_KEY, null);
  const branch = vi.fn();
  let node = initial;
  const renderPanel = () => <QueryClientProvider client={cache}>
    <HttpRequestConfiguration projectId={1} selectedNode={node} allNodes={allNodes}
      onHttpStatusBranch={editable ? branch : undefined} onNodeUpdate={(_, patch) => {
        node = { ...node, data: { ...node.data, ...patch } }; view.rerender(renderPanel());
      }} />
  </QueryClientProvider>;
  const view = render(renderPanel());
  return { branch, current: () => node, replace: (next: Node) => { node = next; view.rerender(renderPanel()); } };
}

it('передаёт ручное имя статуса из текущего черновика при клике, сохраняя ручной ввод без команды графа', () => {
  const panel = openPanel(httpNode());
  const input = screen.getByRole('textbox', { name: /HTTP-код ответа сохранить в/ });
  fireEvent.change(input, { target: { value: 'order_status' } });
  expect(panel.branch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: createLabel }));
  expect(panel.branch).toHaveBeenCalledExactlyOnceWith(panel.current(), []);
  expect(panel.branch.mock.calls[0][0].data.httpRequestStatusVariable).toBe('order_status');
  panel.replace(httpNode({ httpRequestBatchEnabled: true, httpRequestStatusVariable: 'order_status' }));
  expect(screen.queryByRole('button', { name: createLabel })).toBeNull();
  cleanup();
  openPanel(httpNode(), [], false);
  expect(screen.getByRole('textbox', { name: /HTTP-код ответа сохранить в/ })).toBeEnabled();
  expect(screen.queryByRole('button', { name: createLabel })).toBeNull();
});

it('ждёт реальные коды операции и передаёт точные статусы и диапазон для узла условия', async () => {
  let finish!: (response: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const panel = openPanel(httpNode({ httpCollectionOperation: collection }));
  const button = screen.getByRole('button', { name: createLabel });
  expect(button).toBeDisabled();
  expect(screen.getByText('Загружаем коды ответов из коллекции…')).toBeVisible();
  fireEvent.click(button);
  expect(panel.branch).not.toHaveBeenCalled();
  const responseStatuses = ['200', '429', '4XX'];
  await act(async () => finish(Response.json({ method: 'GET', path: '/orders', servers: [], parameters: [], responseStatuses })));
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(panel.branch).toHaveBeenCalledExactlyOnceWith(panel.current(), responseStatuses);
});

it('в режиме двух выходов команда работает с условием на выходе ошибки', () => {
  const condition = nodeSchema.parse({ id: 'errors', type: 'condition', position: { x: 200, y: 0 }, data: { variable: 'code' } });
  const source = httpNode({ httpRequestRoutingMode: 'success_error', httpRequestStatusVariable: 'code', autoTransitionTo: condition.id });
  const panel = openPanel(source, [source, condition]);
  expect(screen.getByText('Условие будет подключено к выходу «Ошибка».')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: createLabel }));
  expect(panel.branch).toHaveBeenLastCalledWith(source, []);
  panel.replace({ ...source, data: { ...source.data, httpRequestErrorTarget: condition.id } });
  fireEvent.click(screen.getByRole('button', { name: openLabel }));
  expect(panel.branch).toHaveBeenLastCalledWith(panel.current(), []);
});

it('показывает заранее ветки «200», «0 — Нет ответа от API» и «Иначе» для успешно прочитанной схемы без объявленных статусов', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ method: 'GET', path: '/orders', servers: [], parameters: [] }));
  const panel = openPanel(httpNode({ httpCollectionOperation: collection }));
  await screen.findByText('В описании операции нет кодов ответа. Будут созданы ветки «200», «0 — Нет ответа от API» и «Иначе».');
  fireEvent.click(screen.getByRole('button', { name: createLabel }));
  expect(panel.branch).toHaveBeenCalledExactlyOnceWith(panel.current(), []);
});

it('позволяет открыть готовое условие сразу и создать типовую развилку при недоступной справке', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 403 }));
  const source = httpNode({ httpCollectionOperation: collection, autoTransitionTo: 'decision', httpRequestStatusVariable: 'code' });
  const linked = nodeSchema.parse({ id: 'decision', type: 'condition', position: { x: 200, y: 0 }, data: { variable: 'code' } });
  const panel = openPanel(source, [source, linked]);
  fireEvent.click(screen.getByRole('button', { name: openLabel }));
  expect(panel.branch).toHaveBeenCalledExactlyOnceWith(source, []);
  panel.replace(httpNode({ httpCollectionOperation: collection }));
  await waitFor(() => expect(screen.getByRole('button', { name: createLabel })).toBeEnabled());
  expect(screen.getByText('Без описания операции будут созданы ветки «200», «0 — Нет ответа от API» и «Иначе».')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: createLabel }));
  expect(panel.branch).toHaveBeenLastCalledWith(panel.current(), []);
});
