/** @fileoverview Владение одним пальцем и передача многопальцевого жеста камере без сохранения узла. */
import type { NodeTouchOptions, NodeTouchSession } from './node-touch-types';
import { isNodeTouchTargetIgnored } from './node-touch-types';
import { snappedDragPosition } from './snapped-drag-position';

/** Возвращает палец с исходным идентификатором, не подменяя его первым элементом списка. */
function findTouch(touches: TouchList, id: number): Touch | undefined {
  return Array.from(touches).find(touch => (touch.identifier ?? 0) === id);
}

/**
 * Создаёт синхронное состояние жеста, не зависящее от момента React-перерендера.
 * @param getOptions - Получение актуальных свойств узла.
 * @returns Нативные обработчики и отмена внешним событием.
 */
export function createNodeTouchSession(getOptions: () => NodeTouchOptions) {
  let session: NodeTouchSession | null = null;
  let blockedUntilAllUp = false;
  let ignoreClickUntil = 0;
  /** Передаёт состояние флага одновременно узлу и родительскому холсту. */
  const setDragging = (value: boolean) => {
    getOptions().setDragging(value); getOptions().setIsNodeBeingDragged?.(value);
  };
  /** Отменяет только принадлежащий узлу черновик, не фиксируя координаты. */
  const cancel = () => {
    const current = session;
    if (!current) return;
    session = null; blockedUntilAllUp = true; ignoreClickUntil = Date.now() + 500;
    if (current.dragging) getOptions().onMoveCancel?.();
    setDragging(false);
  };
  /** Рисует позицию исходного пальца по геометрии, захваченной до начала жеста. */
  const paint = (touch: Touch, current: NodeTouchSession) => {
    if (!current.rect) return;
    const options = getOptions();
    options.onMove?.(snappedDragPosition({ x: touch.clientX, y: touch.clientY }, current.rect,
      options.panRef?.current ?? { x: 0, y: 0 }, options.zoomRef?.current ?? 100, current.offset, current.original));
  };
  return {
    cancel,
    /** Подавляет только совместимый клик уже обработанного или отменённого касания. */
    ignoreClick: () => Date.now() < ignoreClickUntil,
    /** Захватывает один палец, а второй немедленно отдаёт камере через всплытие. */
    start(event: TouchEvent) {
      if (event.touches.length > 1) { cancel(); blockedUntilAllUp = true; return; }
      /** Новый однопальцевый start восстанавливает работу после blur без потерянного старого end. */
      blockedUntilAllUp = false;
      if (isNodeTouchTargetIgnored(event.target)) return;
      const touch = event.touches[0];
      if (!touch) return;
      const options = getOptions();
      const rect = options.nodeRef.current?.parentElement?.parentElement?.parentElement?.getBoundingClientRect();
      const pan = options.panRef?.current ?? { x: 0, y: 0 };
      const scale = (options.zoomRef?.current ?? 100) / 100;
      ignoreClickUntil = 0;
      session = { id: touch.identifier ?? 0, scopeKey: options.scopeKey, startedAt: Date.now(),
        screen: { x: touch.clientX, y: touch.clientY }, rect, original: { ...options.position }, dragging: false,
        offset: { x: (touch.clientX - (rect?.left ?? 0) - pan.x) / scale - options.position.x,
          y: (touch.clientY - (rect?.top ?? 0) - pan.y) / scale - options.position.y } };
      event.stopPropagation();
    },
    /** Обрабатывает только исходный палец и начинает drag в том же событии порога. */
    move(event: TouchEvent) {
      if (event.touches.length > 1) { cancel(); blockedUntilAllUp = true; return; }
      const current = session;
      if (!current || blockedUntilAllUp) return;
      const options = getOptions();
      if (current.scopeKey !== options.scopeKey) { cancel(); return; }
      const touch = findTouch(event.touches, current.id);
      if (!touch || !options.onMove) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (!current.dragging && Math.hypot(touch.clientX - current.screen.x, touch.clientY - current.screen.y) > 10) {
        current.dragging = true; options.onMoveStart?.(); setDragging(true);
      }
      if (current.dragging) paint(touch, current);
    },
    /** Завершает только исходный палец; чужое отпускание не меняет сессию. */
    end(event: TouchEvent) {
      if (blockedUntilAllUp) {
        if (event.touches.length === 0) { blockedUntilAllUp = false; if (event.cancelable) event.preventDefault(); }
        return;
      }
      const current = session;
      if (!current) return;
      const touch = findTouch(event.changedTouches, current.id);
      if (!touch) return;
      if (current.scopeKey !== getOptions().scopeKey || event.touches.length > 0) { cancel(); return; }
      session = null; ignoreClickUntil = Date.now() + 500;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (current.dragging) { paint(touch, current); getOptions().onMoveEnd?.(); }
      else if (Date.now() - current.startedAt < 300) getOptions().onClick?.();
      setDragging(false);
    },
    /** Системная отмена очищает сессию и не допускает позднего клика. */
    touchCancel(event: TouchEvent) {
      cancel();
      if (event.touches.length === 0) blockedUntilAllUp = false;
    },
  };
}
