/** @fileoverview Настоящий вывод терминала с управляемыми размерами и доставкой ResizeObserver. */
import { createRef } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { vi } from 'vitest';
import { TerminalOutput } from './TerminalOutput';

/** Измеренные высоты отдельных строк. */
export const rowHeights = new Map<string, number>();
/** Геометрия скрываемой области терминала. */
export const terminalSize = { width: 400, height: 200 };
/** Активные наблюдатели ограниченного окна. */
const observers = new Set<TestObserver>();
/** Управляемый наблюдатель доставляет реальные геометрические поля. */
class TestObserver {
  /** Наблюдаемые DOM элементы. */ elements = new Set<Element>();
  /** Создаёт наблюдатель. @param callback - Получатель измерений. */
  constructor(private callback: ResizeObserverCallback) { observers.add(this); }
  /** Подписывает элемент. @param element - Область или строка. */
  observe(element: Element) { this.elements.add(element); }
  /** Снимает подписку. @param element - Удалённая строка. */
  unobserve(element: Element) { this.elements.delete(element); }
  /** Освобождает наблюдатель. */ disconnect() { observers.delete(this); this.elements.clear(); }
  /** Доставляет текущую геометрию строк и области. */
  flush() {
    this.callback([...this.elements].map(target => ({ target,
      borderBoxSize: [{ blockSize: target.getBoundingClientRect().height, inlineSize: terminalSize.width }],
    })) as unknown as ResizeObserverEntry[], this as unknown as ResizeObserver);
  }
}
/** Устанавливает геометрию перед адресным тестом. */
export function installTerminalGeometry() {
  terminalSize.width = 400; terminalSize.height = 200; rowHeights.clear();
  vi.stubGlobal('ResizeObserver', TestObserver);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => terminalSize.height);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => terminalSize.width);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return Number.parseFloat((this.firstElementChild as HTMLElement | null)?.style.height ?? '0') || 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { x: 0, y: 0, top: 0, left: 0, right: terminalSize.width, bottom: 0, width: terminalSize.width,
      height: this.dataset.lineId ? (rowHeights.get(this.dataset.lineId) ?? 36) : terminalSize.height } as DOMRect;
  });
}
/** Освобождает DOM и браузерные подмены. */
export function cleanupTerminalGeometry() { cleanup(); observers.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); }
/** Доставляет пакет измерений и повторный пакет для появившегося окна. */
export function measureTerminal() { for (let index = 0; index < 3; index++) act(() => [...observers].forEach(observer => observer.flush())); }
/** Создаёт полный массив записей без ограничения для поиска и экспорта. */
export function terminalLines(count = 1000) {
  return Array.from({ length: count }, (_, index) => ({ id: `row-${index}`, content: `Запись ${index}`, type: 'stdout' as const }));
}
/** Монтирует настоящий вывод и возвращает управляемые props для следующего обновления. */
export function terminalView(lines = terminalLines()) {
  const ref = createRef<HTMLDivElement>();
  const props = { lines, containerRef: ref, scale: 1, live: true, streamKey: '28-9',
    terminalTextClass: '', stderrTextClass: '', placeholderTextClass: '' };
  const view = render(<TerminalOutput {...props} />);
  return { ...view, props, ref, rows: () => [...view.container.querySelectorAll<HTMLElement>('[data-line-id]')] };
}
