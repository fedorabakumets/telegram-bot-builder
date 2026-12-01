/** @fileoverview Нативные touch-слушатели узла с отменой при потере окна и скрытии документа. */
import { useEffect, useRef, useState } from 'react';
import { createNodeTouchSession } from './node-touch-session';
import type { NodeTouchOptions } from './node-touch-types';

/**
 * Связывает владельца касания с актуальными свойствами React-компонента.
 * @param options - Геометрия узла, refs камеры и обработчики изменения проекта.
 * @returns Визуальный флаг перемещения и проверка совместимого клика.
 */
export function useNodeTouchDrag(options: Omit<NodeTouchOptions, 'setDragging'>) {
  const [isTouchDragging, setDragging] = useState(false);
  const latest = useRef<NodeTouchOptions>({ ...options, setDragging });
  latest.current = { ...options, setDragging };
  const controller = useRef<ReturnType<typeof createNodeTouchSession> | null>(null);
  controller.current ??= createNodeTouchSession(() => latest.current);
  const gesture = controller.current;
  useEffect(() => {
    const element = options.nodeRef.current;
    if (!element) return;
    const listenerOptions: AddEventListenerOptions = { passive: false };
    element.addEventListener('touchstart', gesture.start, listenerOptions);
    element.addEventListener('touchmove', gesture.move, listenerOptions);
    element.addEventListener('touchend', gesture.end, listenerOptions);
    element.addEventListener('touchcancel', gesture.touchCancel, listenerOptions);
    /** Второй палец может появиться вне узла; отменяем его drag до обработки pinch на viewport. */
    const onMultipleTouches = (event: TouchEvent) => { if (event.touches.length > 1) gesture.start(event); };
    /** Потеря видимости не оставляет незавершённый локальный drag. */
    const onVisibility = () => { if (document.visibilityState === 'hidden') gesture.cancel(); };
    window.addEventListener('blur', gesture.cancel);
    document.addEventListener('touchstart', onMultipleTouches, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      element.removeEventListener('touchstart', gesture.start);
      element.removeEventListener('touchmove', gesture.move);
      element.removeEventListener('touchend', gesture.end);
      element.removeEventListener('touchcancel', gesture.touchCancel);
      window.removeEventListener('blur', gesture.cancel);
      document.removeEventListener('touchstart', onMultipleTouches, true);
      document.removeEventListener('visibilitychange', onVisibility);
      gesture.cancel();
    };
  }, [options.nodeRef, gesture]);
  useEffect(() => gesture.cancel, [options.scopeKey, gesture]);
  return { isTouchDragging, ignoreTouchClick: gesture.ignoreClick };
}
