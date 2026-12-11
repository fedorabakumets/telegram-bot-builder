/** @fileoverview Подписи ответов на условии активного листа и переизмерение портов после чтения схемы. */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema } from '@shared/schema/tables/node-schema';
import { botDataWithSheetsSchema } from '@shared/schema/tables/bot-sheets';
import { CanvasContent } from '../canvas/canvas-content';
import { ConditionNodePreview } from '../canvas-node/condition-node-preview';
import { OverviewSizeObserver } from './node-overview-fixture';

/** Условие из сохранённого графа содержит только переменную, сравнения и цели веток. */
const condition = nodeSchema.parse({ id: 'check', type: 'condition', position: { x: 40, y: 30 }, data: {
  variable: 'http_status', branches: [
    { id: 'ok', value: '200', operator: 'equals' }, { id: 'range', value: '4', operator: 'starts_with' },
    { id: 'other', value: '', operator: 'else' },
  ],
} });
/** Коллекционная HTTP-нода передаёт управление на другой лист. */
const source = nodeSchema.parse({ id: 'fetch', type: 'http_request', position: { x: 30, y: 20 }, data: {
  httpRequestStatusVariable: 'http_status', enableAutoTransition: true, autoTransitionTo: 'check',
  httpCollectionOperation: { collectionId: '00000000-0000-4000-8000-000000000001', collectionTitle: 'Станция', method: 'GET', path: '/station' },
} });
const success = 'Операция завершилась успешно. Станция приняла запрос на открытие новой сессии.';
const invalid = 'Ошибка ввода <b>параметра</b>';
const guide = { method: 'GET', path: '/station', servers: [], parameters: [], responseStatuses: ['200', '4XX'],
  responseDescriptions: { '200': success, '4XX': invalid, default: 'Любой другой ответ станции.' } };

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('получает описания с другого листа, выводит их буквально, сохраняет обычную ветку Иначе', async () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const fetcher = vi.fn(async () => Response.json(guide));
  vi.stubGlobal('fetch', fetcher);
  const graph = botDataWithSheetsSchema.parse({ activeSheetId: 'conditions', sheets: [
    { id: 'requests', name: 'Запросы', nodes: [source] }, { id: 'conditions', name: 'Условия', nodes: [condition] },
  ] });
  const view = render(<QueryClientProvider client={new QueryClient()}><div className="dark">
    <CanvasContent botData={graph} nodes={[condition]} projectId={55} selectedNodeId={null} showPortals={false}
      zoom={100} pan={{ x: 0, y: 0 }} panRef={{ current: { x: 0, y: 0 } }} zoomRef={{ current: 100 }}
      nodeSizes={new Map()} onNodeSelect={vi.fn()} onNodeMove={vi.fn()} onNodesUpdate={vi.fn()} onNodeDelete={vi.fn()}
      onSizeChange={vi.fn()} />
  </div></QueryClientProvider>);
  await screen.findByText(success);
  for (const [id, code, text] of [['ok', '200', success], ['range', '4XX', invalid]]) {
    const row = view.container.querySelector<HTMLElement>(`[data-condition-branch="${id}"]`)!;
    expect(within(row).getByText(code)).toBeVisible();
    expect(within(row).getByText(text)).toBeVisible();
    expect(row.querySelector('[data-button-id]')).toHaveAttribute('data-button-id', id);
    expect(row.querySelector('b')).toBeNull();
  }
  const other = view.container.querySelector<HTMLElement>('[data-condition-branch="other"]')!;
  expect(within(other).getByText('Иначе')).toBeVisible();
  expect(within(other).getByText('Любой другой ответ станции.')).toBeVisible();
  expect(fetcher).toHaveBeenCalledOnce();
});

it('при поступлении справки переизмеряет и неизменившиеся соседние порты без изменения числа веток', async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { finish = resolve; })));
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.buttonId !== 'other') return 0;
    return this.closest('[data-canvas-node]')?.textContent?.includes(success) ? 148 : 72;
  });
  const mount = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><div data-canvas-node>
    <ConditionNodePreview node={condition} projectId={55} allNodes={[source, condition]} onButtonPortMount={mount} />
  </div></QueryClientProvider>);
  expect(mount).toHaveBeenCalledWith('other', expect.objectContaining({ y: 72 }));
  await act(async () => finish(Response.json(guide)));
  await screen.findByText(success);
  expect(mount).toHaveBeenCalledWith('other', expect.objectContaining({ y: 148 }));
});

it('обычное условие не требует провайдера справки и не запрашивает коллекции проекта', () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<ConditionNodePreview node={condition} projectId={55} allNodes={[condition]} />);
  expect(screen.getByText('Иначе')).toBeVisible();
  expect(fetcher).not.toHaveBeenCalled();
});
