/** @fileoverview Настоящий viewport с управляемыми touch-событиями и кадрами без браузера или сети. */
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import { useCanvasViewport } from '../canvas/use-canvas-viewport';

/** Неотрисованные кадры текущего теста. */
const frames = new Map<number, FrameRequestCallback>();
/** Следующий идентификатор кадра. */
let frameId = 0;
/** Временные корни удаляются после размонтирования реальных хуков. */
const roots: HTMLElement[] = [];

/** Устанавливает управляемый RAF перед тестом жеста. */
export function installMobileFrames(): void {
  frames.clear(); frameId = 0;
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
}
/** Освобождает хуки, DOM и управляемые браузерные функции. */
export function cleanupMobileViewport(): void {
  cleanup(); roots.splice(0).forEach(root => root.remove());
  vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); frames.clear();
}
/** Рисует один накопленный кадр, не выполняя кадры, назначенные внутри него. */
export function paintMobileFrame(): void {
  act(() => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(0)); });
}
/** Выполняет отложенную фиксацию камеры после завершения жеста. */
export function finishMobileFrames(): void { for (let index = 0; index < 4; index++) paintMobileFrame(); }
/** Возвращает число оставшихся кадров. @returns Размер очереди RAF. */
export function pendingMobileFrames(): number { return frames.size; }
/** Создаёт отдельное касание с постоянным идентификатором.
 * @param identifier - Номер пальца.
 * @param clientX - Координата экрана по X.
 * @param clientY - Координата экрана по Y.
 * @returns Координаты одного касания.
 */
export function finger(identifier: number, clientX: number, clientY: number) { return { identifier, clientX, clientY }; }

/** Доставляет нативное отменяемое touch-событие через настоящий DOM.
 * @param target - Целевой элемент холста.
 * @param type - Название события.
 * @param touches - Оставшиеся активные касания.
 * @param changedTouches - Завершившиеся либо изменившиеся касания, включая последнюю точку отпускания.
 * @returns Доставленное событие для проверки preventDefault.
 */
export function touch(target: HTMLElement, type: string, touches: ReturnType<typeof finger>[], changedTouches = touches): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, { touches: { value: touches }, changedTouches: { value: changedTouches } });
  fireEvent(target, event);
  return event;
}

/** Создаёт настоящий хук с DOM, геометрией и отслеживанием ререндеров.
 * @param options - Ограничения камеры и признак перетаскивания ноды.
 * @returns Камера, элементы и счётчики работы.
 */
export function mobileViewport(options: { /** Минимальный масштаб. */ minZoom?: number;
  /** Максимальный масштаб. */ maxZoom?: number; /** Нода уже перемещается. */ isNodeBeingDragged?: boolean;
  /** Проверяемые размеры портретной либо альбомной рабочей области. */ viewport?: { /** Ширина. */ width: number; /** Высота. */ height: number } } = {}) {
  const { viewport = { width: 800, height: 600 }, ...cameraOptions } = options;
  const root = document.createElement('div');
  Object.defineProperties(root, { clientWidth: { value: viewport.width }, clientHeight: { value: viewport.height } });
  const node = document.createElement('div'); node.setAttribute('data-canvas-node', ''); root.append(node);
  const control = document.createElement('button'); control.setAttribute('data-canvas-controls', ''); root.append(control);
  document.body.append(root); roots.push(root);
  const canvasRef = { current: root };
  const paintFrame = vi.fn();
  const measure = vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, ...viewport } as DOMRect);
  let renders = 0;
  const hook = renderHook(() => {
    renders++;
    return useCanvasViewport({ canvasRef, paintFrame, isEmptyTarget: target => !target.closest('[data-canvas-node], [data-canvas-controls]'), ...cameraOptions });
  });
  return { ...hook, root, node, control, paintFrame, measure, renders: () => renders };
}
