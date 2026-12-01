/** @fileoverview Скрытый тёплый preview не перезаписывает геометрию, пока внешняя overview-карточка видима. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OutputPort } from '../canvas-node/output-port';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each([false, true])('сохраняет точный кеш при display:none только богатого содержимого, начально скрыт=%s', initiallyHidden => {
  const callbacks: ResizeObserverCallback[] = [];
  const observed: Element[] = [];
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn((element: Element) => observed.push(element)); disconnect = vi.fn(); unobserve = vi.fn();
    constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
  });
  /** jsdom не рассчитывает layout: эмулируется браузерный нулевой border-box потомка display:none. */
  const hidden = (element: HTMLElement) => element.closest<HTMLElement>('[data-rich-preview]')?.style.display === 'none';
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return hidden(this) ? 0 : this.dataset.buttonId ? 16 : 320; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return hidden(this) ? 0 : this.dataset.buttonId ? 16 : 200; });
  let top = 120.5;
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return hidden(this) ? 0 : this.dataset.buttonId ? 200.25 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return hidden(this) ? 0 : this.dataset.buttonId ? top : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.buttonId ? this.closest<HTMLElement>('[data-canvas-node]') : null; });
  vi.spyOn(HTMLElement.prototype, 'clientLeft', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.canvasNode ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientTop', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.canvasNode ? 2 : 0; });
  const mounted = vi.fn();
  /** Сохраняет DOM порта смонтированным под скрываемым preview; outer node остаётся видимым. */
  const content = (isHidden: boolean) => <div data-canvas-node="true"><div data-rich-preview="true" style={{ display: isHidden ? 'none' : undefined }}>
    <OutputPort portType="button-goto" buttonId="next" onMount={mounted} />
  </div><span>Видимая обзорная карточка</span></div>;
  const view = render(content(initiallyHidden));
  const port = view.container.querySelector('[data-button-id]');
  /** Только порт меняет размер16→0→16; внешний node остаётся320×200 и не генерирует ResizeObserver entry. */
  expect(observed).toContain(port);
  if (initiallyHidden) {
    expect(mounted).not.toHaveBeenCalled();
    view.rerender(content(false));
    act(() => callbacks[0]([], {} as ResizeObserver));
  }
  expect(mounted).toHaveBeenLastCalledWith('next', { x: 218.25, y: 122.5 });
  const measured = mounted.mock.calls.length;
  view.rerender(content(true));
  expect(view.container.querySelector<HTMLElement>('[data-canvas-node]')!.offsetWidth).toBe(320);
  act(() => callbacks[0]([], {} as ResizeObserver));
  expect(mounted).toHaveBeenCalledTimes(measured);
  view.rerender(content(false)); top = 220.75;
  act(() => callbacks[0]([], {} as ResizeObserver));
  expect(mounted).toHaveBeenLastCalledWith('next', { x: 218.25, y: 222.75 });
  expect(view.container.querySelector('[data-button-id]')).toBe(port);
});
