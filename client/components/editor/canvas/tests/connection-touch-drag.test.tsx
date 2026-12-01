/** @fileoverview Настоящие события порта и хука соединения: один палец, завершение, отмена и мышь. */
import { act, createEvent, fireEvent, render, cleanup } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Node } from '@/types/bot';
import { OutputPort } from '../canvas-node/output-port';
import { useConnectionDrag } from '../canvas/use-connection-drag';

/**
 * Создаёт касание без зависимости от отсутствующего в jsdom конструктора Touch.
 * @param identifier - Идентификатор пальца.
 * @param clientX - Экранная горизонтальная координата.
 * @param clientY - Экранная вертикальная координата.
 * @returns Поля касания для нативного TouchEvent.
 */
function touch(identifier: number, clientX = 153, clientY = 106) { return { identifier, clientX, clientY }; }

/**
 * Соединяет настоящий порт с настоящим хуком на холсте с pan и масштабом 50%.
 * @returns Порт, текущее состояние и наблюдаемый вызов сохранения.
 */
function fixture() {
  const complete = vi.fn();
  const nodes = [
    { id: 'source', type: 'message', position: { x: 20, y: 40 }, data: { buttons: [] } },
    { id: 'target', type: 'message', position: { x: 240, y: 160 }, data: { buttons: [] } },
  ] as unknown as Node[];
  /**
   * Отображает состояние черновика без подмены обработчиков событий соединения.
   * @param state - Рабочая область и наличие исходного узла.
   * @returns Настоящий порт с доступным тесту черновиком.
   */
  function Canvas({ scope = '28:sheet', hideSource = false }: {
    /** Рабочая область проекта и листа. */ scope?: string;
    /** Удаление исходного узла во время жеста. */ hideSource?: boolean;
  }) {
    const canvasRef = useRef<HTMLDivElement>(null);
    const drag = useConnectionDrag({ nodes: hideSource ? nodes.filter(node => node.id !== 'source') : nodes,
      scopeKey: scope, canvasRef, zoom: 50, pan: { x: 10, y: 20 },
      nodeSizes: new Map([['source', { width: 80, height: 60 }], ['target', { width: 100, height: 80 }]]),
      onConnectionComplete: complete,
    });
    return <div data-testid="viewport"><div ref={canvasRef}>
      <OutputPort portType="button-goto" buttonId="next"
        onPortMouseDown={(event, type, button, center) => drag.handlePortMouseDown(event, 'source', type, button, center)} />
      <output data-testid="draft">{drag.draftConnection ? 'active' : 'idle'}</output>
      <output data-testid="hover">{drag.hoveredTargetNodeId}</output>
    </div></div>;
  }
  const view = render(<Canvas />);
  const viewport = view.getByTestId('viewport');
  vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 800, height: 600 } as DOMRect);
  const port = view.container.querySelector('[data-port-type="button-goto"]')!;
  vi.spyOn(port, 'getBoundingClientRect').mockReturnValue({ left: 145, top: 98, width: 16, height: 16 } as DOMRect);
  /** Начинает жест одним пальцем на выходном порту. */
  const start = () => {
    fireEvent.touchStart(port, { touches: [touch(7)], changedTouches: [touch(7)] });
    expect(view.getByTestId('draft').textContent).toBe('active');
  };
  /** Отпускает исходный палец над целевым узлом, даже когда DOM-целью является document. */
  const end = () => fireEvent.touchEnd(document, { touches: [], changedTouches: [touch(7, 245, 160)] });
  return { ...view, port, complete, start, end, draft: () => view.getByTestId('draft').textContent,
    changeScope: () => view.rerender(<Canvas scope="12:other" />),
    removeSource: () => view.rerender(<Canvas hideSource />),
  };
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('нативное касание создаёт черновик, а touchend проверяет конечные координаты и сохраняет один раз', () => {
  const view = fixture(); view.start();
  expect(view.draft()).toBe('active'); expect(view.complete).not.toHaveBeenCalled();
  fireEvent.touchMove(document, { touches: [touch(7, 245, 160)], changedTouches: [touch(7, 245, 160)] });
  expect(view.getByTestId('hover').textContent).toBe('target');
  view.end(); view.end();
  expect(view.complete).toHaveBeenCalledExactlyOnceWith({ sourceNodeId: 'source', targetNodeId: 'target', portType: 'button-goto', buttonId: 'next' });
  expect(view.draft()).toBe('idle');
});
it('touchend без предыдущего touchmove всё равно использует конечную точку пальца', () => {
  const view = fixture(); view.start(); view.end();
  expect(view.complete).toHaveBeenCalledOnce(); expect(view.draft()).toBe('idle');
});
it('быстрые native touchstart и touchend в одном act не теряются до commit React и эффектов', () => {
  const view = fixture();
  const start = createEvent.touchStart(view.port, { touches: [touch(7)], changedTouches: [touch(7)] });
  const end = createEvent.touchEnd(document, { touches: [], changedTouches: [touch(7, 245, 160)] });
  act(() => {
    view.port.dispatchEvent(start);
    /** React ещё не отрисовал активный черновик и не запускал эффект подписки. */
    expect(view.draft()).toBe('idle');
    document.dispatchEvent(end);
    expect(view.complete).toHaveBeenCalledOnce();
  });
  expect(view.complete).toHaveBeenCalledExactlyOnceWith({ sourceNodeId: 'source', targetNodeId: 'target', portType: 'button-goto', buttonId: 'next' });
  expect(view.draft()).toBe('idle');
});
it('touchcancel не сохраняет связь и не допускает позднего завершения', () => {
  const view = fixture(); view.start();
  fireEvent.touchCancel(document, { touches: [], changedTouches: [touch(7)] }); view.end();
  expect(view.complete).not.toHaveBeenCalled(); expect(view.draft()).toBe('idle');
});
it('завершение другого пальца не подтверждает связь исходного пальца', () => {
  const view = fixture(); view.start();
  fireEvent.touchEnd(document, { touches: [touch(7)], changedTouches: [touch(9, 245, 160)] });
  expect(view.complete).not.toHaveBeenCalled(); expect(view.draft()).toBe('active');
  view.end(); expect(view.complete).toHaveBeenCalledOnce();
});
it('второй палец отменяет соединение вместо переноса жеста или чужого подтверждения', () => {
  const view = fixture(); view.start();
  fireEvent.touchStart(document, { touches: [touch(7), touch(9, 245, 160)], changedTouches: [touch(9, 245, 160)] });
  fireEvent.touchEnd(document, { touches: [touch(7)], changedTouches: [touch(9, 245, 160)] }); view.end();
  expect(view.complete).not.toHaveBeenCalled(); expect(view.draft()).toBe('idle');
});
it.each(['blur', 'hidden'])('переход приложения в %s отменяет черновик без записи', reason => {
  const view = fixture(); view.start();
  if (reason === 'blur') fireEvent.blur(window);
  else { vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden'); fireEvent(document, new Event('visibilitychange')); }
  view.end(); expect(view.complete).not.toHaveBeenCalled(); expect(view.draft()).toBe('idle');
});
it('обычная мышь продолжает создавать ровно одно соединение с теми же данными', () => {
  const view = fixture();
  fireEvent.mouseDown(view.port, { clientX: 153, clientY: 106 });
  fireEvent.mouseMove(document, { clientX: 225, clientY: 150 });
  fireEvent.mouseUp(document, { clientX: 245, clientY: 160 });
  fireEvent.mouseUp(document, { clientX: 245, clientY: 160 });
  expect(view.complete).toHaveBeenCalledExactlyOnceWith({ sourceNodeId: 'source', targetNodeId: 'target', portType: 'button-goto', buttonId: 'next' });
  expect(view.draft()).toBe('idle');
});
it.each(['changeScope', 'removeSource'] as const)('смена данных %s не переносит соединение на чужой проект или удалённый узел', change => {
  const view = fixture(); view.start(); view[change](); view.end();
  expect(view.complete).not.toHaveBeenCalled(); expect(view.draft()).toBe('idle');
});
it('после размонтирования поздний touchend не вызывает сохранение связи', () => {
  const view = fixture(); view.start(); view.unmount(); view.end();
  expect(view.complete).not.toHaveBeenCalled();
});
