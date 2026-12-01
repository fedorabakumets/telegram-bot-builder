/** @fileoverview Регрессия production-смещения (+2,−6): border origin и translateY порта учитываются без камеры. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OutputPort } from '../canvas-node/output-port';
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('совмещает правый край/центр порта16 с border2, исключая его translateY(-50%) из кеша', () => {
  /** Задаёт независимые layout-метрики offsetParent-цепочки реальной кнопки и карточки. */
  const kind = (element: HTMLElement) => element.dataset.buttonId ? 'port' : element.dataset.row ? 'row' : element.dataset.canvasNode ? 'node' : 'wrapper';
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return ({ port: 40.25, row: 100.5, node: 3, wrapper: 0 })[kind(this)]; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return ({ port: 60.5, row: 200.25, node: 5, wrapper: 0 })[kind(this)]; });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(16);
  vi.spyOn(HTMLElement.prototype, 'clientLeft', 'get').mockImplementation(function (this: HTMLElement) { return kind(this) === 'node' ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'clientTop', 'get').mockImplementation(function (this: HTMLElement) { return kind(this) === 'node' ? 2 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
  const mount = vi.fn();
  const view = render(<div data-canvas-node-wrap="source"><div data-canvas-node="true" style={{ border: '2px solid' }}>
    <div data-row="true"><OutputPort portType="button-goto" buttonId="next" onMount={mount} /></div>
  </div></div>);
  expect(view.container.querySelector<HTMLElement>('[data-button-id]')!.style.transform).toBe('translateY(-50%)');
  /** X включает border2 и правый край16; Y включает border2, а +8 центра и −8 CSS translate взаимно сокращаются. */
  expect(mount).toHaveBeenCalledExactlyOnceWith('next', { x: 161.75, y: 267.75 });
  expect(rect).not.toHaveBeenCalled();
});
