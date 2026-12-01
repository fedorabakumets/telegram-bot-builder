/** @fileoverview Наведение реальной связи: объединённые кадры, блокировка камеры и очистка старой области. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConnectionEdge } from '../canvas-node/ConnectionEdge';
import { setEditorViewportGesture } from '../canvas/paint-editor-viewport';

/** Неотрисованные браузерные кадры под управлением теста. */
const frames = new Map<number, FrameRequestCallback>();
/** Следующий идентификатор кадра. */
let frameId = 0;
beforeEach(() => {
  frames.clear(); frameId = 0;
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => frames.delete(id)));
});
afterEach(() => { cleanup(); frames.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
/** Выполняет только кадры, поставленные в очередь до начала текущего кадра. */
function paint() {
  act(() => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(0)); });
}
/**
 * Монтирует настоящую SVG-связь в структуре viewport/content/world.
 * @returns События, измерение матрицы и контролируемая смена области.
 */
function fixture() {
  const hover = vi.fn(); const remove = vi.fn();
  /**
   * Меняет ключ дочерней связи, воспроизводя смену рабочей области.
   * @param scope - Проект и лист.
   * @returns Слой реальной связи.
   */
  const tree = (scope = '28:first') => <div data-testid="viewport" data-canvas-drop-zone>
    <div data-canvas-content><svg><g data-canvas-edge-world>
      <ConnectionEdge key={scope} connection={{ fromId: 'from', toId: 'to', type: 'auto-transition' }}
        d="M 10 20 C 50 20 80 50 100 50" appearance={{ color: '#22c55e', strokeWidth: 2, dashArray: '8 5', opacity: 0.8, markerId: 'arrow-auto' }}
        active={false} overview={false} onConnectionHover={hover} onConnectionDelete={remove} />
    </g></svg></div>
  </div>;
  const view = render(tree());
  const world = view.container.querySelector('[data-canvas-edge-world]')!;
  const ctm = vi.fn(() => ({ inverse: () => ({ a: 2, b: 0, c: 0, d: 2, e: -20, f: -40 }) }));
  Object.defineProperty(world, 'getScreenCTM', { value: ctm });
  const hit = () => view.container.querySelector('path[stroke="transparent"]')!;
  /** Начинает реальное наведение на невидимую область выбора связи. */
  const enter = () => fireEvent.mouseOver(hit(), { clientX: 100, clientY: 70, buttons: 0 });
  return { ...view, world, ctm, hover, remove, hit, enter, root: view.getByTestId('viewport'),
    changeScope: () => view.rerender(tree('12:second')),
    button: () => view.container.querySelector<SVGGElement>('[data-connection-delete]'),
  };
}
it('серия mousemove даёт один RAF, одну CTM на наведение и точную последнюю позицию кнопки', () => {
  const view = fixture(); view.enter();
  for (const x of [120, 140, 160]) fireEvent.mouseMove(view.hit(), { clientX: x, clientY: 90, buttons: 0 });
  expect(frames.size).toBe(1); expect(view.ctm).not.toHaveBeenCalled();
  paint();
  expect(view.ctm).toHaveBeenCalledOnce(); expect(view.button()?.getAttribute('transform')).toBe('translate(300, 140)');
  expect(view.button()?.style.visibility).toBe('visible');
  fireEvent.mouseMove(view.hit(), { clientX: 170, clientY: 100, buttons: 0 }); paint();
  expect(view.ctm).toHaveBeenCalledOnce(); expect(view.button()?.getAttribute('transform')).toBe('translate(320, 160)');
  expect(view.hover).toHaveBeenCalledExactlyOnceWith('from', 'to');
  fireEvent.click(view.button()!);
  expect(view.remove).toHaveBeenCalledExactlyOnceWith('from', 'to', 'auto-transition');
});
it('на активной камере нет ни CTM, ни RAF, ни удаления даже при доставленных вручную hover-событиях', () => {
  const view = fixture(); setEditorViewportGesture(view.root, true);
  view.enter(); fireEvent.mouseMove(view.hit(), { clientX: 180, clientY: 110, buttons: 0 }); paint();
  expect(view.ctm).not.toHaveBeenCalled(); expect(requestAnimationFrame).not.toHaveBeenCalled();
  expect(view.button()).toBeNull(); expect(view.hover).not.toHaveBeenCalled(); expect(view.remove).not.toHaveBeenCalled();
});
it('начало pan отменяет уже ожидающий hover-кадр до чтения матрицы', async () => {
  const view = fixture(); view.enter(); expect(frames.size).toBe(1);
  await act(async () => { setEditorViewportGesture(view.root, true); await Promise.resolve(); });
  expect(frames.size).toBe(0); paint(); expect(view.ctm).not.toHaveBeenCalled();
  expect(view.button()).toBeNull(); expect(view.hover).toHaveBeenLastCalledWith(null, null);
});
it('pan немедленно запрещает старую кнопку и после жеста новое наведение заново читает матрицу', async () => {
  const view = fixture(); view.enter(); paint(); const oldButton = view.button()!;
  fireEvent.mouseMove(view.hit(), { clientX: 180, clientY: 110, buttons: 0 });
  await act(async () => {
    setEditorViewportGesture(view.root, true); fireEvent.click(oldButton); await Promise.resolve();
  });
  expect(view.remove).not.toHaveBeenCalled(); expect(frames.size).toBe(0); expect(view.ctm).toHaveBeenCalledOnce();
  setEditorViewportGesture(view.root, false); view.enter(); paint();
  expect(view.ctm).toHaveBeenCalledTimes(2); expect(view.button()?.style.visibility).toBe('visible');
});
it('быстрое начало и завершение камеры в одной задаче всё равно сбрасывает прежнюю матрицу наведения', async () => {
  const view = fixture(); view.enter(); paint(); expect(view.ctm).toHaveBeenCalledOnce();
  await act(async () => {
    setEditorViewportGesture(view.root, true); setEditorViewportGesture(view.root, false); await Promise.resolve();
  });
  expect(view.button()).toBeNull(); expect(view.hover).toHaveBeenLastCalledWith(null, null);
  view.enter(); paint(); expect(view.ctm).toHaveBeenCalledTimes(2);
});
it('уход со связи отменяет кадр, не читая геометрию и не сохраняя удаление', () => {
  const view = fixture(); view.enter();
  fireEvent.mouseOut(view.hit(), { relatedTarget: document.body }); paint();
  expect(frames.size).toBe(0); expect(view.ctm).not.toHaveBeenCalled();
  expect(view.button()).toBeNull(); expect(view.remove).not.toHaveBeenCalled();
});
it('смена области удаляет старый RAF, а новое наведение работает независимо', () => {
  const view = fixture(); view.enter(); const staleFrames = [...frames.values()];
  view.changeScope(); expect(frames.size).toBe(0);
  expect(view.hover.mock.calls).toEqual([['from', 'to'], [null, null]]);
  act(() => staleFrames.forEach(callback => callback(0)));
  expect(view.ctm).not.toHaveBeenCalled(); expect(view.button()).toBeNull();
  view.enter(); paint(); expect(view.ctm).toHaveBeenCalledOnce();
});
it('размонтирование отменяет ожидающий RAF и делает поздний callback бездействующим', () => {
  const view = fixture(); view.enter(); const staleFrames = [...frames.values()];
  view.unmount(); expect(frames.size).toBe(0);
  expect(view.hover.mock.calls).toEqual([['from', 'to'], [null, null]]);
  act(() => staleFrames.forEach(callback => callback(0)));
  expect(view.ctm).not.toHaveBeenCalled(); expect(view.remove).not.toHaveBeenCalled();
  expect(view.hover).toHaveBeenCalledTimes(2);
});
