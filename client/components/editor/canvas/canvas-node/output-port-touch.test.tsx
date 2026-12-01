/** @fileoverview Проверка реального touchstart порта без всплытия в перемещение узла и холста. */
import { createEvent, fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OutputPort } from './output-port';

/**
 * Создаёт одиночное отменяемое нативное касание выхода.
 * @param port - Выход соединения.
 * @param count - Число пальцев, уже находящихся на экране.
 * @returns Событие, доставляемое браузерному слушателю.
 */
function touchStart(port: HTMLElement, count = 1) {
  const touches = Array.from({ length: count }, (_, identifier) => ({ identifier, clientX: 108, clientY: 208 }));
  return createEvent.touchStart(port, { touches, changedTouches: [touches[0]], bubbles: true, cancelable: true });
}

it('передаёт нативное касание и центр порта, подавляя стандартный жест и обработчики предков', () => {
  const start = vi.fn();
  const ancestorStart = vi.fn();
  const { container } = render(<div onTouchStart={ancestorStart}>
    <OutputPort portType="button-goto" buttonId="branch" onPortMouseDown={start} />
  </div>);
  const port = container.querySelector<HTMLElement>('[data-port-type]')!;
  vi.spyOn(port, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 200, width: 16, height: 16 } as DOMRect);
  const event = touchStart(port);
  fireEvent(port, event);
  expect(start).toHaveBeenCalledWith(event, 'button-goto', 'branch', { x: 108, y: 208 });
  expect(event.defaultPrevented).toBe(true);
  expect(ancestorStart).not.toHaveBeenCalled();
  expect(port.style.touchAction).toBe('none');
});

it('не начинает второе соединение несколькими пальцами и не запускает жест узла', () => {
  const start = vi.fn();
  const ancestorStart = vi.fn();
  const { container } = render(<div onTouchStart={ancestorStart}><OutputPort portType="trigger-next" onPortMouseDown={start} /></div>);
  const port = container.querySelector<HTMLElement>('[data-port-type]')!;
  const event = touchStart(port, 2);
  fireEvent(port, event);
  expect(start).not.toHaveBeenCalled();
  expect(ancestorStart).not.toHaveBeenCalled();
  expect(event.defaultPrevented).toBe(true);
});

it('читает актуальные свойства и удаляет нативный обработчик при размонтировании', () => {
  const first = vi.fn();
  const next = vi.fn();
  const view = render(<OutputPort portType="trigger-next" onPortMouseDown={first} />);
  const port = view.container.querySelector<HTMLElement>('[data-port-type]')!;
  view.rerender(<OutputPort portType="button-goto" buttonId="new" onPortMouseDown={next} />);
  fireEvent(port, touchStart(port));
  expect(first).not.toHaveBeenCalled();
  expect(next.mock.calls[0].slice(1, 3)).toEqual(['button-goto', 'new']);
  view.unmount();
  fireEvent(port, touchStart(port));
  expect(next).toHaveBeenCalledTimes(1);
});

it('сохраняет начало соединения левой кнопкой мыши', () => {
  const start = vi.fn();
  const { container } = render(<OutputPort portType="auto-transition" onPortMouseDown={start} />);
  const port = container.querySelector<HTMLElement>('[data-port-type]')!;
  fireEvent.mouseDown(port, { button: 0 });
  expect(start).toHaveBeenCalledTimes(1);
  expect(start.mock.calls[0][0].type).toBe('mousedown');
});
