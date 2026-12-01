/** @fileoverview Мобильные регрессии настоящей ноды: владелец касания, передача pinch и отмена без позднего клика. */
import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { CanvasNode } from '../canvas-node/canvas-node';
afterEach(() => vi.restoreAllMocks());

/**
 * Создаёт касание с явным идентификатором владельца жеста.
 * @param identifier - Идентификатор пальца.
 * @param clientX - Экранная координата по X.
 * @param clientY - Экранная координата по Y.
 * @returns Координаты одного касания.
 */
function touch(identifier: number, clientX = 30, clientY = 50) { return { identifier, clientX, clientY }; }

/**
 * Монтирует настоящую ноду и обработчики изменения проекта в viewport.
 * @returns DOM ноды, viewport и наблюдаемые команды.
 */
function fixture() {
  const callbacks = { onMove: vi.fn(), onMoveStart: vi.fn(), onMoveEnd: vi.fn(), onMoveCancel: vi.fn(), onClick: vi.fn() };
  const node = { id: 'mobile-node', type: 'delay', position: { x: 20, y: 40 }, data: { buttons: [] } } as unknown as Node;
  const view = render(<div data-testid="viewport"><div><CanvasNode node={node} {...callbacks} /></div></div>);
  const viewport = view.getByTestId('viewport');
  vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
  const element = view.container.querySelector('[data-node-type="delay"]')!;
  return { element, viewport, ...callbacks };
}

it('переход 1→2→1 отменяет перенос ноды и передаёт второй палец viewport без поздней фиксации', () => {
  const view = fixture(); const viewportStart = vi.fn();
  view.viewport.addEventListener('touchstart', viewportStart);
  fireEvent.touchStart(view.element, { touches: [touch(1)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 90, 110)] });
  fireEvent.touchStart(view.element, { touches: [touch(1, 90, 110), touch(2, 140, 180)] });
  expect(view.onMoveCancel).toHaveBeenCalledOnce();
  expect(viewportStart).toHaveBeenCalledOnce();
  const movesBeforePinch = view.onMove.mock.calls.length;
  fireEvent.touchEnd(view.element, { touches: [touch(1, 90, 110)], changedTouches: [touch(2, 140, 180)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 190, 210)] });
  fireEvent.touchEnd(view.element, { touches: [], changedTouches: [touch(1, 190, 210)] });
  expect(view.onMove).toHaveBeenCalledTimes(movesBeforePinch);
  expect(view.onMoveEnd).not.toHaveBeenCalled(); expect(view.onClick).not.toHaveBeenCalled();
});

it('чужой identifier не двигает и не завершает жест первого пальца', () => {
  const view = fixture();
  fireEvent.touchStart(view.element, { touches: [touch(1)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 90, 110)] });
  const moveCount = view.onMove.mock.calls.length;
  fireEvent.touchMove(view.element, { touches: [touch(2, 500, 500)] });
  fireEvent.touchEnd(view.element, { touches: [touch(1, 90, 110)], changedTouches: [touch(2, 500, 500)] });
  expect(view.onMove).toHaveBeenCalledTimes(moveCount); expect(view.onMoveEnd).not.toHaveBeenCalled();
  fireEvent.touchEnd(view.element, { touches: [], changedTouches: [touch(1, 170, 190)] });
  expect(view.onMove).toHaveBeenLastCalledWith({ x: 160, y: 180 });
  expect(view.onMoveEnd).toHaveBeenCalledOnce(); expect(view.onClick).not.toHaveBeenCalled();
});

it.each(['button', 'port'])('вложенный %s сохраняет свой touch/click и не выбирает либо переносит ноду', kind => {
  const view = fixture(); const control = document.createElement(kind === 'button' ? 'button' : 'div');
  if (kind === 'port') control.setAttribute('data-port-type', 'button-goto');
  const nativeClick = vi.fn(); control.addEventListener('click', nativeClick);
  view.element.appendChild(control);
  expect(fireEvent.touchStart(control, { touches: [touch(1)] })).toBe(true);
  expect(fireEvent.touchMove(control, { touches: [touch(1, 90, 110)] })).toBe(true);
  expect(fireEvent.touchEnd(control, { touches: [], changedTouches: [touch(1, 90, 110)] })).toBe(true);
  fireEvent.click(control);
  expect(nativeClick).toHaveBeenCalledOnce();
  expect(view.onMoveStart).not.toHaveBeenCalled(); expect(view.onMove).not.toHaveBeenCalled();
  expect(view.onMoveEnd).not.toHaveBeenCalled(); expect(view.onClick).not.toHaveBeenCalled();
});

it.each(['touchcancel', 'blur', 'hidden'])('%s исключает поздние touchend и клик после отмены', kind => {
  const view = fixture();
  fireEvent.touchStart(view.element, { touches: [touch(1)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 90, 110)] });
  if (kind === 'blur') fireEvent.blur(window);
  else if (kind === 'hidden') {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
  }
  else fireEvent.touchCancel(view.element, { touches: [], changedTouches: [touch(1, 90, 110)] });
  fireEvent.touchEnd(view.element, { touches: [], changedTouches: [touch(1, 90, 110)] });
  expect(view.onMoveCancel).toHaveBeenCalledOnce();
  expect(view.onMoveEnd).not.toHaveBeenCalled(); expect(view.onClick).not.toHaveBeenCalled();
});

it('после blur без старого touchend новый одиночный жест сразу перемещает ноду', () => {
  const view = fixture();
  fireEvent.touchStart(view.element, { touches: [touch(1)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 90, 110)] });
  fireEvent.blur(window);
  expect(view.onMoveCancel).toHaveBeenCalledOnce();
  fireEvent.touchStart(view.element, { touches: [touch(2)] });
  fireEvent.touchMove(view.element, { touches: [touch(2, 110, 130)] });
  fireEvent.touchEnd(view.element, { touches: [], changedTouches: [touch(2, 190, 210)] });
  expect(view.onMoveStart).toHaveBeenCalledTimes(2);
  expect(view.onMove).toHaveBeenLastCalledWith({ x: 180, y: 200 });
  expect(view.onMoveEnd).toHaveBeenCalledOnce(); expect(view.onClick).not.toHaveBeenCalled();
});

it('второй палец вне ноды отменяет её в document capture до начала pinch на viewport', () => {
  const view = fixture(); const order: string[] = [];
  view.onMoveCancel.mockImplementation(() => order.push('cancel'));
  view.viewport.addEventListener('touchstart', () => order.push('viewport'));
  fireEvent.touchStart(view.element, { touches: [touch(1)] });
  fireEvent.touchMove(view.element, { touches: [touch(1, 90, 110)] });
  fireEvent.touchStart(view.viewport, { touches: [touch(1, 90, 110), touch(2, 200, 300)] });
  expect(order).toEqual(['cancel', 'viewport']);
  expect(view.onMoveCancel).toHaveBeenCalledOnce();
  fireEvent.touchEnd(view.element, { touches: [], changedTouches: [touch(1, 190, 210), touch(2, 200, 300)] });
  expect(view.onMoveEnd).not.toHaveBeenCalled(); expect(view.onClick).not.toHaveBeenCalled();
});
