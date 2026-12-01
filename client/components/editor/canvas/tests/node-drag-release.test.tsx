/** @fileoverview Проверки реальных событий отпускания узла: масштаб, сетка, последнее касание и отмена. */
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasNode } from '../canvas-node/canvas-node';

/**
 * Монтирует настоящую ноду в той же вложенности viewport/слой/обёртка.
 * @returns Нода, измерение viewport и обработчики изменения проекта.
 */
function fixture() {
  const onMove = vi.fn(); const onMoveEnd = vi.fn(); const onMoveCancel = vi.fn();
  const node = { id: 'release-node', type: 'delay', position: { x: 20, y: 40 }, data: { buttons: [] } } as unknown as Node;
  const view = render(<div data-testid="viewport"><div><CanvasNode node={node}
    zoomRef={{ current: 50 }} panRef={{ current: { x: 10, y: 20 } }}
    onMove={onMove} onMoveEnd={onMoveEnd} onMoveCancel={onMoveCancel} /></div></div>);
  const viewport = view.getByTestId('viewport');
  const measure = vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 800, height: 600 } as DOMRect);
  const element = view.container.querySelector('[data-node-type="delay"]')!;
  return { element, measure, onMove, onMoveEnd, onMoveCancel };
}

it('mouseup сохраняет свою окончательную точку на сетке при масштабе 50%, а не предыдущий mousemove', () => {
  const { element, measure, onMove, onMoveEnd } = fixture();
  fireEvent.mouseDown(element, { clientX: 122.5, clientY: 95 });
  fireEvent.mouseMove(document, { clientX: 162.5, clientY: 115 });
  fireEvent.mouseUp(document, { clientX: 202.5, clientY: 155 });
  expect(onMove).toHaveBeenLastCalledWith({ x: 180, y: 160 });
  expect(onMoveEnd).toHaveBeenCalledOnce();
  expect(measure).toHaveBeenCalledOnce();
});

it('touchend использует changedTouches для последней точки, отсутствующей в touches', () => {
  const { element, onMove, onMoveEnd } = fixture();
  fireEvent.touchStart(element, { touches: [{ clientX: 122.5, clientY: 95 }] });
  fireEvent.touchMove(element, { touches: [{ clientX: 162.5, clientY: 115 }] });
  fireEvent.touchMove(element, { touches: [{ clientX: 172.5, clientY: 125 }] });
  fireEvent.touchEnd(element, { touches: [], changedTouches: [{ clientX: 202.5, clientY: 155 }] });
  expect(onMove).toHaveBeenLastCalledWith({ x: 180, y: 160 });
  expect(onMoveEnd).toHaveBeenCalledOnce();
});

it('потеря окна отменяет мышиный drag, а поздний mouseup его не фиксирует', () => {
  const { element, onMoveEnd, onMoveCancel } = fixture();
  fireEvent.mouseDown(element, { clientX: 122.5, clientY: 95 });
  fireEvent.mouseMove(document, { clientX: 162.5, clientY: 115 });
  fireEvent.blur(window);
  fireEvent.mouseUp(document, { clientX: 202.5, clientY: 155 });
  expect(onMoveCancel).toHaveBeenCalledOnce();
  expect(onMoveEnd).not.toHaveBeenCalled();
});

it('touchcancel отменяет касание без обычного завершения перемещения', () => {
  const { element, onMoveEnd, onMoveCancel } = fixture();
  fireEvent.touchStart(element, { touches: [{ clientX: 122.5, clientY: 95 }] });
  fireEvent.touchMove(element, { touches: [{ clientX: 162.5, clientY: 115 }] });
  fireEvent.touchCancel(element, { touches: [] });
  expect(onMoveCancel).toHaveBeenCalledOnce();
  expect(onMoveEnd).not.toHaveBeenCalled();
});
