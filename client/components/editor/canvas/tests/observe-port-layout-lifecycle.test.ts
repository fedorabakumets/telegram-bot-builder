/** @fileoverview Общий ResizeObserver освобождает только удалённый порт и не удерживает preview после размонтирования. */
import { afterEach, expect, it, vi } from 'vitest';
import { observePortLayout } from '../canvas-node/observe-port-layout';
afterEach(() => vi.unstubAllGlobals());

it('два порта используют один observer; отписка одного сохраняет другой и удаляет старые ссылки', () => {
  const observers: { callback: ResizeObserverCallback; observe: ReturnType<typeof vi.fn>; unobserve: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; targets: Set<Element> }[] = [];
  vi.stubGlobal('ResizeObserver', class {
    targets = new Set<Element>();
    observe = vi.fn((element: Element) => this.targets.add(element));
    unobserve = vi.fn((element: Element) => this.targets.delete(element));
    disconnect = vi.fn(() => this.targets.clear());
    constructor(callback: ResizeObserverCallback) { observers.push({ callback, observe: this.observe, unobserve: this.unobserve, disconnect: this.disconnect, targets: this.targets }); }
  });
  const node = document.createElement('div'); const first = document.createElement('div'); const second = document.createElement('div');
  Object.defineProperties(node, { offsetWidth: { value: 320 }, offsetHeight: { value: 200 } });
  const phases: string[] = [];
  /** Чтения всех портов должны закончиться до уведомления React. */
  const readFirst = vi.fn(() => { phases.push('read-first'); return () => phases.push('notify-first'); });
  const readSecond = vi.fn(() => { phases.push('read-second'); return () => phases.push('notify-second'); });
  const releaseFirst = observePortLayout(node, readFirst, first);
  const releaseSecond = observePortLayout(node, readSecond, second);
  expect(observers).toHaveLength(1);
  const observer = observers[0];
  expect(observer.targets).toEqual(new Set([node, first, second]));
  observer.callback([], {} as ResizeObserver);
  expect(phases).toEqual(['read-first', 'read-second', 'notify-first', 'notify-second']);
  releaseFirst();
  expect(observer.unobserve).toHaveBeenCalledExactlyOnceWith(first);
  expect(observer.targets).toEqual(new Set([node, second]));
  expect(observer.disconnect).not.toHaveBeenCalled();
  readFirst.mockClear(); readSecond.mockClear();
  /** Полная браузерная запись измерения сохраняет проверку DOM-контракта без небезопасного приведения. */
  const entry: ResizeObserverEntry = {
    target: second,
    contentRect: new DOMRectReadOnly(0, 0, 16, 16),
    borderBoxSize: [{ inlineSize: 16, blockSize: 16 }],
    contentBoxSize: [{ inlineSize: 16, blockSize: 16 }],
    devicePixelContentBoxSize: [{ inlineSize: 16, blockSize: 16 }],
  };
  observer.callback([entry], {} as ResizeObserver);
  expect(readFirst).not.toHaveBeenCalled(); expect(readSecond).toHaveBeenCalledOnce();
  releaseSecond();
  expect(observer.disconnect).toHaveBeenCalledOnce(); expect(observer.targets.size).toBe(0);
  readSecond.mockClear(); observer.callback([], {} as ResizeObserver);
  expect(readSecond).not.toHaveBeenCalled();
  const releaseNew = observePortLayout(node, readSecond, second);
  expect(observers).toHaveLength(2);
  releaseNew();
});
