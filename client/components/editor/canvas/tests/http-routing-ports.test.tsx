/** @fileoverview Проверка выходов одиночной HTTP-ноды при смене маршрутизации и масштаба холста. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { nodeSchema, type Node } from '@shared/schema/tables/node-schema';
import { CanvasNode } from '../canvas-node/canvas-node';
import { OverviewSizeObserver } from './node-overview-fixture';

/** Формирует обычный HTTP-запрос без предустановленных целей. */
function request(data: Partial<Node['data']> = {}) {
  return nodeSchema.parse({ id: 'request', type: 'http_request', position: { x: 10, y: 30 }, data });
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('показывает два именованных выхода ещё до подключения целей и начинает разные соединения мышью и касанием', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const start = vi.fn(), parent = vi.fn();
  const node = request({ httpRequestRoutingMode: 'success_error' });
  const view = render(<div onMouseDown={parent} onTouchStart={parent}>
    <CanvasNode node={node} onPortMouseDown={start} /></div>);
  expect(view.container.querySelectorAll('[data-port-type]')).toHaveLength(2);
  const success = screen.getByTitle('Успех'), error = screen.getByTitle('Ошибка');
  expect(success).toHaveAttribute('data-port-type', 'auto-transition');
  expect(success).not.toHaveAttribute('data-button-id');
  expect(error).toHaveAttribute('data-port-type', 'button-goto');
  expect(error).toHaveAttribute('data-button-id', 'http_error');
  expect(error).toHaveStyle({ backgroundColor: '#ef4444' });
  fireEvent.mouseDown(success);
  fireEvent.touchStart(error, { touches: [{ identifier: 1 }] });
  expect(start.mock.calls.map(args => args.slice(1, 4))).toEqual([
    ['request', 'auto-transition', undefined], ['request', 'button-goto', 'http_error'],
  ]);
  expect(parent).not.toHaveBeenCalled();
});

it('после переключения режима возвращает один выход и игнорирует сохранённый split у пакетного запроса', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const view = render(<CanvasNode node={request({ httpRequestRoutingMode: 'success_error' })} />);
  for (const data of [{}, { httpRequestRoutingMode: 'after_request' }] as const) {
    view.rerender(<CanvasNode node={request(data)} />);
    expect(view.container.querySelectorAll('[data-port-type]')).toHaveLength(1);
    expect(screen.getByTitle('После запроса')).toHaveAttribute('data-port-type', 'auto-transition');
    expect(screen.queryByText('Ошибка')).toBeNull();
  }
  view.rerender(<CanvasNode node={request({ httpRequestRoutingMode: 'success_error', httpRequestBatchEnabled: true })} />);
  expect(view.container.querySelectorAll('[data-port-type]')).toHaveLength(1);
  expect(screen.queryByTitle('Ошибка')).toBeNull();
});

it('сохраняет подписи в обзорном масштабе без перетаскиваемых портов и возвращает их при выборе', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  const node = request({ httpRequestRoutingMode: 'success_error',
    httpCollectionOperation: { collectionTitle: 'Станция', method: 'GET', path: '/station' } });
  const view = render(<CanvasNode node={node} overview overviewSize={{ width: 320, height: 260 }} />);
  expect(screen.getByText('Успех')).toBeVisible();
  expect(screen.getByText('Ошибка')).toBeVisible();
  expect(view.container.querySelectorAll('[data-port-type]')).toHaveLength(0);
  view.rerender(<CanvasNode node={node} overview isSelected />);
  expect(view.container.querySelectorAll('[data-port-type]')).toHaveLength(2);
  expect(screen.getByText('Успех')).toBeVisible();
  expect(screen.getByText('Ошибка')).toBeVisible();
});

it('измеряет оба выхода раздельно, не добавляя идентификатор кнопки обычному переходу', () => {
  vi.stubGlobal('ResizeObserver', OverviewSizeObserver);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
    return this.title === 'Успех' ? 100 : this.title === 'Ошибка' ? 124 : 0;
  });
  const mount = vi.fn();
  render(<CanvasNode node={request({ httpRequestRoutingMode: 'success_error' })} onButtonPortMount={mount} />);
  expect(mount).toHaveBeenCalledWith('http_success', { x: 16, y: 100 });
  expect(mount).toHaveBeenCalledWith('http_error', { x: 16, y: 124 });
});
