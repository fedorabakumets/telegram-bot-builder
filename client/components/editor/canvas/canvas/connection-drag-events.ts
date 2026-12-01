/** @fileoverview Нативное владение жестом связи с отслеживанием одного касания и отменой без сохранения. */

/** Действия активного жеста, предоставленные хуком. */
interface ConnectionDragEvents {
  /** Идентификатор пальца; null означает жест мышью. */
  getTouchId: () => number | null;
  /** Обновляет временную линию по экранной точке. */
  move: (x: number, y: number) => void;
  /** Подтверждает цель по координатам завершения. */
  complete: (x: number, y: number) => void;
  /** Удаляет временную линию без создания связи. */
  cancel: () => void;
}

/**
 * Находит конкретное касание без предположений о порядке пальцев в списке.
 * @param touches - Список изменившихся либо активных касаний.
 * @param identifier - Идентификатор владельца жеста.
 * @returns Касание владельца либо отсутствие.
 */
function findTouch(touches: TouchList, identifier: number): Touch | undefined {
  return Array.from(touches).find(touch => touch.identifier === identifier);
}

/**
 * Останавливает нативный жест раньше обработчиков узла и камеры.
 * @param event - Событие активного соединения.
 */
function consumeTouch(event: TouchEvent): void {
  if (event.cancelable) event.preventDefault();
  event.stopPropagation();
}

/**
 * Подключает обработчики только на время активной связи.
 * @param actions - Действия и актуальный идентификатор владельца.
 * @returns Снятие всех глобальных обработчиков.
 */
export function bindConnectionDragEvents(actions: ConnectionDragEvents): () => void {
  /** Перемещает только связь мыши, игнорируя совместимые события после touch. */
  const mouseMove = (event: MouseEvent) => { if (actions.getTouchId() === null) actions.move(event.clientX, event.clientY); };
  /** Завершает только активный жест мыши. */
  const mouseUp = (event: MouseEvent) => { if (actions.getTouchId() === null && event.button === 0) actions.complete(event.clientX, event.clientY); };
  /** Второй палец отменяет соединение, не переключая его владельца. */
  const touchStart = (event: TouchEvent) => {
    if (actions.getTouchId() !== null && event.touches.length > 1) { consumeTouch(event); actions.cancel(); }
  };
  /** Обновляет линию только при движении пальца, начавшего соединение. */
  const touchMove = (event: TouchEvent) => {
    const id = actions.getTouchId();
    if (id === null) return;
    if (event.touches.length > 1) { consumeTouch(event); actions.cancel(); return; }
    const touch = findTouch(event.changedTouches.length ? event.changedTouches : event.touches, id);
    if (!touch) return;
    consumeTouch(event);
    actions.move(touch.clientX, touch.clientY);
  };
  /** Использует изменившуюся конечную точку вместо исходного event.target. */
  const touchEnd = (event: TouchEvent) => {
    const id = actions.getTouchId();
    if (id === null) return;
    const touch = findTouch(event.changedTouches, id);
    if (!touch) return;
    consumeTouch(event);
    actions.complete(touch.clientX, touch.clientY);
  };
  /** Системная отмена владельца не превращается в обычный touchend. */
  const touchCancel = (event: TouchEvent) => {
    const id = actions.getTouchId();
    if (id === null || (event.changedTouches.length && !findTouch(event.changedTouches, id))) return;
    consumeTouch(event);
    actions.cancel();
  };
  /** Скрытие страницы исключает подтверждение старого жеста после возврата. */
  const visibility = () => { if (document.visibilityState === 'hidden') actions.cancel(); };
  document.addEventListener('mousemove', mouseMove, true);
  document.addEventListener('mouseup', mouseUp, true);
  document.addEventListener('touchstart', touchStart, { capture: true, passive: false });
  document.addEventListener('touchmove', touchMove, { capture: true, passive: false });
  document.addEventListener('touchend', touchEnd, { capture: true, passive: false });
  document.addEventListener('touchcancel', touchCancel, { capture: true, passive: false });
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('blur', actions.cancel);
  return () => {
    document.removeEventListener('mousemove', mouseMove, true);
    document.removeEventListener('mouseup', mouseUp, true);
    document.removeEventListener('touchstart', touchStart, true);
    document.removeEventListener('touchmove', touchMove, true);
    document.removeEventListener('touchend', touchEnd, true);
    document.removeEventListener('touchcancel', touchCancel, true);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('blur', actions.cancel);
  };
}
