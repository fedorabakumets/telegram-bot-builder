/** @fileoverview Проверка команды ветвления на выбранной HTTP-карточке через штатное содержимое холста. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CanvasContent } from '../canvas/canvas-content';
import { OverviewSizeObserver } from './node-overview-fixture';

const createLabel = 'Разветвить по коду ответа';
const openLabel = 'Открыть условие по коду';
const collection = { collectionId: '00000000-0000-4000-8000-000000000001', collectionTitle: 'Склад', method: 'GET', path: '/stock' } as const;

/** Формирует запрос с указанными настройками на рабочем листе. */
function request(id: string, data: Partial<Node['data']> = {}) {
  return nodeSchema.parse({ id, type: 'http_request', position: { x: 10, y: 10 }, data });
}

/** Подключает команду, перенос соединения и выбор карточки на настоящем холсте. */
function fixture(nodes: Node[], selected: string, zoom = 100) {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const cache = new QueryClient();
  const branch = vi.fn(), port = vi.fn(), select = vi.fn(), parent = vi.fn();
  const renderSheet = (items: Node[], chosen: string, scale: number) => <QueryClientProvider client={cache}>
    <TooltipProvider><div onPointerDown={parent} onTouchStart={parent} onMouseDown={parent} onClick={parent} onKeyDown={parent}>
      <CanvasContent nodes={items} pan={{ x: 0, y: 0 }} panRef={{ current: { x: 0, y: 0 } }}
        zoom={scale} zoomRef={{ current: scale }} selectedNodeId={chosen} onNodeSelect={select} onNodeDelete={vi.fn()}
        onNodeMove={vi.fn()} onPortMouseDown={port} nodeSizes={new Map()} onNodesUpdate={vi.fn()} onSizeChange={vi.fn()}
        onHttpStatusBranch={branch} projectId={55} />
    </div></TooltipProvider></QueryClientProvider>;
  const view = render(renderSheet(nodes, selected, zoom));
  return { ...view, branch, port, select, parent,
    change: (items: Node[], chosen: string, scale = 100) => view.rerender(renderSheet(items, chosen, scale)) };
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('действие отделено от порта и сохраняет фокус, а сам порт по-прежнему начинает связь', () => {
  const source = request('plain');
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  const view = fixture([source, request('elsewhere', { httpCollectionOperation: collection })], source.id);
  const button = screen.getByRole('button', { name: createLabel });
  act(() => button.focus());
  expect(button).toHaveFocus();
  fireEvent.keyDown(button, { key: 'Enter' }); fireEvent.keyUp(button, { key: 'Enter' });
  fireEvent.pointerDown(button); fireEvent.touchStart(button); fireEvent.mouseDown(button); fireEvent.click(button);
  expect(view.branch).toHaveBeenCalledExactlyOnceWith(source, []);
  expect(view.port).not.toHaveBeenCalled(); expect(view.parent).not.toHaveBeenCalled(); expect(view.select).not.toHaveBeenCalled();
  const port = view.container.querySelector('[data-canvas-node-wrap="plain"] [data-port-type="auto-transition"]')!;
  fireEvent.mouseDown(port);
  expect(view.port).toHaveBeenCalledOnce();
  expect(fetcher).not.toHaveBeenCalled();
  view.change([source], source.id, 10);
  expect(screen.queryByRole('button', { name: createLabel })).toBeNull();
  view.change([request('batch', { httpRequestBatchEnabled: true })], 'batch');
  expect(screen.queryByRole('button', { name: createLabel })).toBeNull();
});

it('ждёт ответы только у выбранной операции и открывает связанное условие без нового запроса', async () => {
  let finish!: (response: Response) => void;
  const fetcher = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; }));
  vi.stubGlobal('fetch', fetcher);
  const source = request('selected', { httpCollectionOperation: collection });
  const view = fixture([source, request('other', { httpCollectionOperation: { ...collection, path: '/items' } })], source.id);
  const button = screen.getByRole('button', { name: createLabel });
  expect(button).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(button);
  expect(view.branch).not.toHaveBeenCalled();
  const responseStatuses = ['201', '404', '5XX'];
  await act(async () => finish(Response.json({ method: 'GET', path: '/stock', parameters: [], servers: [], responseStatuses })));
  await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'));
  fireEvent.click(button);
  expect(view.branch).toHaveBeenCalledExactlyOnceWith(source, responseStatuses);
  expect(fetcher).toHaveBeenCalledOnce();
  const linked = request(source.id, { ...source.data, httpRequestStatusVariable: 'code', autoTransitionTo: 'linked', enableAutoTransition: true });
  const target = nodeSchema.parse({ id: 'linked', type: 'condition', position: { x: 300, y: 10 }, data: { variable: 'code' } });
  view.change([linked, target], linked.id);
  fireEvent.click(screen.getByRole('button', { name: openLabel }));
  expect(view.branch).toHaveBeenLastCalledWith(linked, []);
  expect(fetcher).toHaveBeenCalledOnce();
});
