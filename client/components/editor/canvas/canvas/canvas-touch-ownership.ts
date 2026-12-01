/** @fileoverview Изоляция касаний камеры от глобальных контактов боковых панелей и встроенных контролов. */

/**
 * Оставляет кнопкам, полям, портам и плеерам их собственный нативный ввод.
 * @param target - Исходная цель касания.
 * @returns Принадлежит ли контакт встроенному управлению вместо камеры.
 */
export function isCanvasTouchControl(target: EventTarget | null | undefined): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('[data-canvas-controls],[data-canvas-toolbar],[data-port-type],[data-canvas-portal],input,textarea,select,[contenteditable="true"],audio,video')) return true;
  const button = target.closest('button,a,[role="button"]');
  return !!button && !button.matches('[data-canvas-node]');
}

/**
 * Проверяет исходную цель, которая остаётся прежней при отпускании за границей элемента.
 * Отсутствие target допускается только для совместимых синтетических Touch из интеграций.
 * @param target - Цель браузерного события либо отдельного пальца.
 * @param root - Текущая область камеры.
 * @returns Принадлежит ли контакт холсту, а не внешней панели или контролу.
 */
export function isCanvasTouchTarget(target: EventTarget | null | undefined, root: HTMLElement | null): boolean {
  if (!root || isCanvasTouchControl(target)) return false;
  return target == null || (target instanceof Node && root.contains(target));
}

/**
 * Из глобального TouchEvent.touches оставляет только контакты данной камеры.
 * @param touches - Все контакты экрана либо завершившиеся контакты события.
 * @param root - Область камеры, в которой начался контакт.
 * @returns Независимый список принадлежащих холсту пальцев.
 */
export function canvasGestureTouches(touches: TouchList | Touch[], root: HTMLElement | null): Touch[] {
  return Array.from(touches).filter(touch => isCanvasTouchTarget(touch.target, root));
}
