/** @fileoverview Проверка пересчёта порта после асинхронного изменения размеров медиа без перемонтирования. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OutputPort } from '../canvas-node/output-port';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('обновляет точные координаты после загрузки изображения и отключает общий наблюдатель', () => {
  const observers: { callback: ResizeObserverCallback; disconnect: ReturnType<typeof vi.fn> }[] = [];
  vi.stubGlobal('ResizeObserver', class {
    disconnect = vi.fn();
    observe = vi.fn();
    constructor(callback: ResizeObserverCallback) { observers.push({ callback, disconnect: this.disconnect }); }
  });
  let top = 24.5;
  let hidden = false;
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.buttonId ? top : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(0);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => hidden ? 0 : 16);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => hidden ? 0 : 16);
  const mounted = vi.fn();
  const view = render(<div data-canvas-node="message"><img src="/image.png" /><OutputPort portType="button-goto" buttonId="next" onMount={mounted} /><OutputPort portType="button-goto" buttonId="other" onMount={mounted} /></div>);
  expect(mounted).toHaveBeenCalledWith('next', { x: 16, y: 32.5 });
  const port = view.container.querySelector('[data-button-id="next"]');
  top = 216.25;
  fireEvent.load(view.container.querySelector('img')!);
  act(() => observers.forEach(observer => observer.callback([], {} as ResizeObserver)));
  expect(mounted).toHaveBeenCalledWith('next', { x: 16, y: 224.25 });
  expect(view.container.querySelector('[data-button-id="next"]')).toBe(port);
  expect(observers).toHaveLength(1);
  const visibleCount = mounted.mock.calls.length;
  hidden = true;
  top = 0;
  act(() => observers[0].callback([], {} as ResizeObserver));
  expect(mounted).toHaveBeenCalledTimes(visibleCount);
  expect(mounted.mock.lastCall).toEqual(['other', { x: 16, y: 224.25 }]);
  hidden = false;
  top = 300.5;
  act(() => observers[0].callback([], {} as ResizeObserver));
  expect(mounted).toHaveBeenCalledWith('next', { x: 16, y: 308.5 });
  view.unmount();
  expect(observers[0].disconnect).toHaveBeenCalledOnce();
  const count = mounted.mock.calls.length;
  act(() => observers[0].callback([], {} as ResizeObserver));
  expect(mounted).toHaveBeenCalledTimes(count);
});
