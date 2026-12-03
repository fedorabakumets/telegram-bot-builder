/** @fileoverview Проверка справки OpenAPI непосредственно в редактируемых строках условной ноды. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import type { Node } from '@shared/schema';
import { ProjectConditionConfiguration } from './ProjectConditionConfiguration';

const position = { x: 0, y: 0 };
const source = nodeSchema.parse({ id: 'api', type: 'http_request', position, data: {
  autoTransitionTo: 'choice', httpRequestStatusVariable: 'http_code',
  httpCollectionOperation: { collectionId: '4bf9489f-8987-49b2-ad59-3bec0cda771f', collectionTitle: 'Заказы', path: '/orders', method: 'GET' },
} });
const choice = nodeSchema.parse({ id: 'choice', type: 'condition', position, data: {
  variable: 'http_code', branches: [
    { id: 'one', operator: 'equals', value: '200', label: 'Успех' },
    { id: 'two', operator: 'starts_with', value: '4', label: 'Ошибка' },
    { id: 'three', operator: 'else', value: '', label: 'Иначе' },
  ],
} });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/**
 * Открывает панель условия на своём листе, позволяя отдельно задать узлы проекта.
 * @param nodes - Доступные узлы проекта, включая соседние листы.
 * @returns Пользовательский обработчик изменения условия.
 */
function openCondition(nodes: Node[]) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const update = vi.fn();
  render(<QueryClientProvider client={cache}>
    <ProjectConditionConfiguration projectId={7} projectNodes={nodes} selectedNode={choice}
      allNodes={[choice]} getAllNodesFromAllSheets={[]} textVariables={[]} onNodeUpdate={update} />
  </QueryClientProvider>);
  return update;
}

it('показывает описания исходной операции с соседнего листа у соответствующих кодов без раскрытия списков', async () => {
  const success = 'Заказ принят <b>магазином</b>';
  const clientError = 'Проверьте параметры заказа';
  const fallback = 'Прочие ответы магазина';
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ path: '/orders', method: 'GET', servers: [], parameters: [],
    responseStatuses: ['200', '4XX'], responseDescriptions: { '200': success, '4XX': clientError, default: fallback } }));
  const update = openCondition([choice, source]);
  const note = await screen.findByText(success);
  expect(note).toBeVisible();
  expect(note).toHaveTextContent(/^Заказ принят/);
  expect(note.querySelector('b')).toBeNull();
  expect(screen.getByDisplayValue('200')).toHaveAccessibleDescription(success);
  expect(screen.getByDisplayValue('4')).toHaveAccessibleDescription(`4XX — ${clientError}`);
  expect(screen.getByText(fallback, { exact: false })).toHaveTextContent(`Иначе — ${fallback}`);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(update).not.toHaveBeenCalled();
});

it('сохраняет обычное редактирование ручных веток и не загружает метаданные несвязанной операции', () => {
  const update = openCondition([choice, { ...source, data: { ...source.data, autoTransitionTo: 'другое' } }]);
  fireEvent.change(screen.getByDisplayValue('200'), { target: { value: '202' } });
  expect(update).toHaveBeenCalledWith('choice', { branches: expect.arrayContaining([expect.objectContaining({ id: 'one', value: '202' })]) });
  expect(screen.getByDisplayValue('4')).not.toHaveAttribute('aria-describedby');
  expect(fetch).not.toHaveBeenCalled();
});

it('оставляет ветки доступными при ошибке чтения документации', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 403 }));
  const update = openCondition([choice, source]);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(screen.getByDisplayValue('200')).not.toHaveAttribute('aria-describedby');
  fireEvent.click(screen.getByRole('button', { name: 'Добавить условие' }));
  expect(update).toHaveBeenCalledWith('choice', { branches: expect.arrayContaining([expect.objectContaining({ operator: 'filled' })]) });
});

it('восстанавливает справку для сохранённой привязки по названию коллекции', async () => {
  const binding = source.data.httpCollectionOperation!;
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ items: [{ id: binding.collectionId, title: binding.collectionTitle }] }))
    .mockResolvedValueOnce(Response.json({ method: 'GET', path: '/orders', servers: [], parameters: [],
      responseStatuses: ['200'], responseDescriptions: { '200': 'Заказ найден' } }));
  openCondition([choice, { ...source, data: { ...source.data, httpCollectionOperation: { ...binding, collectionId: undefined } } }]);
  expect(await screen.findByText('Заказ найден')).toBeVisible();
  expect(screen.getByDisplayValue('4')).not.toHaveAttribute('aria-describedby');
  expect(fetch).toHaveBeenCalledTimes(2);
});
