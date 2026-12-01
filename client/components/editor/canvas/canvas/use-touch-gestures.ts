/** @fileoverview Синхронное владение touch-камерой, передача жеста от ноды и единая геометрия pan/pinch. */
import { useMemo, useRef } from 'react';
import { beginTouchCameraGesture, moveTouchCameraGesture, type TouchCameraGesture, type TouchCameraView } from './touch-camera-geometry';
import type { UseTouchGesturesProps } from './touch-gesture-options';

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
    /** Проверяет нативные контролы, не принимая за них саму карточку-кнопку. */
    const isControl = (target: HTMLElement): boolean => {
      if (target.closest('[data-canvas-controls],[data-canvas-toolbar],input,textarea,select,[contenteditable="true"]')) return true;
      const button = target.closest('button,a,[role="button"]');
      return !!button && !button.matches('[data-canvas-node]');
    };
    /** Подавляет действие браузера только у принадлежащего камере жеста. */
    const prevent = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    /** Начинает новый участок жеста, сохраняя единственное измерение холста. */
    const begin = (touches: TouchList) => {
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
        if (!event.touches.length) return;
        const target = event.target as HTMLElement;
        if (!gestureRef.current && isControl(target)) return;
        if (event.touches.length === 1 && !gestureRef.current
          && (target.closest('[data-canvas-node]') || optionsRef.current.isNodeBeingDragged
            || optionsRef.current.isEmptyTarget?.(target) === false)) return;
        begin(event.touches);
        if (gestureRef.current) prevent(event);
      },
      /** Применяет движение к принадлежащей камере опоре без чтения размеров DOM. */
      handleTouchMove(event: TouchEvent) {
        if (!gestureRef.current) return;
        prevent(event);
        move(event.touches);
      },
      /** Сохраняет последнюю точку и передаёт оставшийся палец в непрерывный pan. */
      handleTouchEnd(event: TouchEvent) {
        if (!gestureRef.current) return;
        prevent(event);
        move([...Array.from(event.touches), ...Array.from(event.changedTouches)]);
        if (event.touches.length) begin(event.touches);
        else gestureRef.current = undefined;
      },
      /** Завершает владение при системной отмене, сохраняя уже отрисованную камеру. */
      handleTouchCancel(event?: TouchEvent) {
        if (!gestureRef.current) return;
        if (event) prevent(event);
        gestureRef.current = undefined;
      },
    };
  }, []);
}
