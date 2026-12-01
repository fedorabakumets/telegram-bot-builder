/** @fileoverview Единое владение камерой для карточек и портальных SVG без изменения React-состояния на кадр. */
import { clearCanvasCullHover } from './cull-canvas-state';

/** Исходные inline-значения сохраняются только до окончания принадлежащего камере жеста. */
const pointerEventsBeforeGesture = new WeakMap<HTMLElement | SVGElement, string>();

/**
 * Помечает любое перемещение камеры и временно выключает hover её карточек и линий.
 * @param root - Корень текущего холста, содержащий также портальные SVG.
 * @param active - Принадлежит ли текущий жест камере.
 */
export function setCanvasViewportInteraction(root: HTMLElement, active: boolean): void {
  root.toggleAttribute('data-viewport-gesture', active);
  root.querySelectorAll<HTMLElement | SVGElement>('[data-canvas-content], [data-bots-content], [data-canvas-bounded-svg]').forEach(content => {
    if (active) {
      if (!content.hasAttribute('data-viewport-gesture') && content.hasAttribute('data-canvas-content')) clearCanvasCullHover(content as HTMLElement);
      if (!pointerEventsBeforeGesture.has(content)) pointerEventsBeforeGesture.set(content, content.style.pointerEvents);
      content.setAttribute('data-viewport-gesture', '');
      content.style.pointerEvents = 'none';
    } else {
      content.removeAttribute('data-viewport-gesture');
      const previous = pointerEventsBeforeGesture.get(content);
      if (previous !== undefined) content.style.pointerEvents = previous;
      pointerEventsBeforeGesture.delete(content);
    }
  });
}
