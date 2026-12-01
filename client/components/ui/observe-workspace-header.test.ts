/** @fileoverview Регрессия бесконечного цикла rAF и Layout при адаптации высоты шапки. */
import { afterEach, expect, it, vi } from 'vitest';
import { observeWorkspaceHeader } from './observe-workspace-header';

afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });

/**
 * Создаёт шапку и управляемые уведомления ResizeObserver без выдуманных задержек браузера.
 * @returns Шапка, очередь кадров и доставка новых размеров.
 */
function fixture() {
  const header = document.createElement('div');
  const content = document.createElement('div');
  header.append(content); document.body.append(header);
  let notify: ResizeObserverCallback = () => {};
  const callbacks = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callbacks.set(++id, callback); return id; });
  vi.stubGlobal('cancelAnimationFrame', (key: number) => callbacks.delete(key));
  vi.stubGlobal('ResizeObserver', class {
    /** Запоминает обработчик браузерных размеров. */
    constructor(callback: ResizeObserverCallback) { notify = callback; }
    /** Начинает наблюдение в управляемой среде. */
    observe() {}
    /** Прекращает наблюдение в управляемой среде. */
    disconnect() {}
  });
  /** Доставляет размер, который браузер вычислил после изменения раскладки. */
  const resize = (width: number, height: number) => notify([
    { target: header, contentRect: { width, height } } as unknown as ResizeObserverEntry,
  ], {} as ResizeObserver);
  /** Исполняет только запланированные на текущий кадр пересчёты. */
  const flush = () => { const tasks = [...callbacks.values()]; callbacks.clear(); tasks.forEach(task => task(0)); };
  return { header, content, resize, flush, callbacks };
}

it('не создаёт цикл измерений при переносе шапки между одной и двумя строками', () => {
  const { header, content, resize, flush, callbacks } = fixture();
  const measure = vi.fn();
  const stop = observeWorkspaceHeader(header, [content], measure);
  resize(800, 40); flush();
  const initial = measure.mock.calls.length;
  for (let index = 0; index < 60; index++) { resize(800, index % 2 ? 40 : 80); flush(); }
  expect(measure).toHaveBeenCalledTimes(initial);
  expect(callbacks.size).toBe(0);
  resize(700, 80); flush();
  expect(measure).toHaveBeenCalledTimes(initial + 1);
  stop();
});

it('игнорирует собственные копии, но обновляет подписи после изменения текста', async () => {
  const { header, content, flush } = fixture();
  const measure = vi.fn();
  const stop = observeWorkspaceHeader(header, [content], measure);
  const probe = document.createElement('span');
  probe.setAttribute('data-workspace-measurement', '');
  content.append(probe); probe.remove();
  await Promise.resolve(); flush();
  expect(measure).toHaveBeenCalledTimes(1);
  content.textContent = 'Другое название проекта';
  await Promise.resolve(); flush();
  expect(measure).toHaveBeenCalledTimes(2);
  stop();
});

it('отменяет отложенный кадр после закрытия вкладки', () => {
  const { header, content, resize, flush } = fixture();
  const measure = vi.fn();
  const stop = observeWorkspaceHeader(header, [content], measure);
  resize(800, 40); stop(); flush();
  expect(measure).toHaveBeenCalledTimes(1);
});
