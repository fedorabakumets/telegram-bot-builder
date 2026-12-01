/** @fileoverview Синхронное владение touch-камерой, передача жеста от ноды и единая геометрия pan/pinch. */
import { useMemo, useRef } from 'react';
import { beginTouchCameraGesture, moveTouchCameraGesture, type TouchCameraGesture, type TouchCameraView } from './touch-camera-geometry';
import type { UseTouchGesturesProps } from './touch-gesture-options';
import { canvasGestureTouches, isCanvasTouchTarget } from './canvas-touch-ownership';

/**
 * Обрабатывает камеру без ожидания рендера между событиями и измеряет холст один раз на жест.
 * @param options - Камера, ограничения масштаба и функции отрисовки.
 * @returns Стабильные обработчики начала, движения, завершения и отмены жеста.
 */
export function useTouchGestures(options: UseTouchGesturesProps) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const gestureRef = useRef<TouchCameraGesture>();
  const liveRef = useRef<TouchCameraView>({ pan: options.pan, zoom: options.zoom });
  if (!gestureRef.current) liveRef.current = { pan: options.pan, zoom: options.zoom };

  return useMemo(() => {
    /** Читает синхронную камеру независимо от задержки React-рендера. */
    const view = (): TouchCameraView => ({
      pan: optionsRef.current.panRef?.current ?? liveRef.current.pan,
      zoom: optionsRef.current.zoomRef?.current ?? liveRef.current.zoom,
    });
    /** Подавляет действие браузера только у принадлежащего камере жеста. */
    const prevent = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    /** Начинает новый участок жеста, сохраняя единственное измерение холста. */
    const begin = (touches: TouchList | Touch[]) => {
      const rect = gestureRef.current?.rect ?? optionsRef.current.canvasRef.current?.getBoundingClientRect();
      if (rect && touches.length) gestureRef.current = beginTouchCameraGesture(touches, view(), rect);
    };
    /** Передаёт новый кадр через RAF, обновляя доступные refs синхронно. */
    const move = (touches: TouchList | Touch[]) => {
      const gesture = gestureRef.current;
      if (!gesture) return;
      const current = optionsRef.current;
      const next = moveTouchCameraGesture(gesture, touches, current.minZoom ?? 1, current.maxZoom ?? 200);
      if (!next) return;
      const previous = view();
      if (next.pan.x === previous.pan.x && next.pan.y === previous.pan.y && next.zoom === previous.zoom) return;
      liveRef.current = next;
      if (current.panRef) current.panRef.current = next.pan;
      if (current.zoomRef) current.zoomRef.current = next.zoom;
      current.onInteract?.();
      if (current.scheduleFlush) current.scheduleFlush(next.pan, next.zoom);
      else { current.setPan(next.pan); current.setZoom(next.zoom); }
    };
    return {
      /** Захватывает фон одним пальцем либо принимает два пальца после отмены переноса ноды. */
      handleTouchStart(event: TouchEvent) {
        const root = optionsRef.current.canvasRef.current;
        if (!isCanvasTouchTarget(event.target, root)) return;
        const touches = canvasGestureTouches(event.touches, root);
        if (!touches.length) return;
        const target = (event.target ?? root) as HTMLElement;
        if (touches.length === 1 && !gestureRef.current
          && (target.closest('[data-canvas-node]') || optionsRef.current.isNodeBeingDragged
            || optionsRef.current.isEmptyTarget?.(target) === false)) return;
        begin(touches);
        if (gestureRef.current) prevent(event);
      },
      /** Применяет движение к принадлежащей камере опоре без чтения размеров DOM. */
      handleTouchMove(event: TouchEvent) {
        const root = optionsRef.current.canvasRef.current;
        if (!gestureRef.current || !isCanvasTouchTarget(event.target, root)) return;
        const touches = canvasGestureTouches(event.touches, root);
        if (!touches.length) return;
        prevent(event);
        move(touches);
      },
      /** Сохраняет последнюю точку; true сообщает viewport о завершении именно пальцев камеры. */
      handleTouchEnd(event: TouchEvent): boolean {
        const root = optionsRef.current.canvasRef.current;
        if (!gestureRef.current || !isCanvasTouchTarget(event.target, root)) return false;
        const touches = canvasGestureTouches(event.touches, root);
        const changed = canvasGestureTouches(event.changedTouches, root);
        if (event.changedTouches.length && !changed.length) return false;
        prevent(event);
        move([...touches, ...changed]);
        if (touches.length) { begin(touches); return false; }
        gestureRef.current = undefined;
        return true;
      },
      /** Завершает только собственное касание; true разрешает viewport убрать его живой кадр. */
      handleTouchCancel(event?: TouchEvent): boolean {
        if (!gestureRef.current) return false;
        const root = optionsRef.current.canvasRef.current;
        if (event && (!isCanvasTouchTarget(event.target, root)
          || (event.changedTouches.length > 0 && !canvasGestureTouches(event.changedTouches, root).length))) return false;
        if (event) prevent(event);
        gestureRef.current = undefined;
        return true;
      },
    };
  }, []);
}
