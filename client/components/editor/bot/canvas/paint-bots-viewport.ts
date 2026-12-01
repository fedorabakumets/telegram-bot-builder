/** @fileoverview Обновление камеры ботов без повторного рендера всех карточек на каждом кадре. */
import type { CanvasPan } from '@/components/editor/canvas/canvas/use-canvas-viewport';

/**
 * Меняет только стили слоя и сетки, не читая размеры DOM.
 * @param root - Контейнер сетки ботов.
 * @param pan - Смещение камеры в пикселях.
 * @param zoom - Масштаб в процентах.
 * @returns Завершение обновления доступного холста.
 */
export function paintBotsViewport(root: HTMLElement | null, pan: CanvasPan, zoom: number): void {
  if (!root) return;
  const scale = zoom / 100;
  const content = root.querySelector<HTMLElement>('[data-bots-content]');
  if (content) {
    content.style.transition = 'none';
    content.style.transform = `translate3d(${Math.round(pan.x)}px, ${Math.round(pan.y)}px, 0) scale(${scale})`;
  }
  root.style.backgroundImage = `radial-gradient(circle, rgb(59 130 246 / 0.34) ${Math.max(1, scale)}px, transparent ${Math.max(1, scale)}px)`;
  root.style.backgroundSize = `${20 * scale}px ${20 * scale}px`;
  root.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
}
