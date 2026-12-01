/**
 * @fileoverview Общий viewport холста: pan, zoom (%), wheel, touch, mouse
 * @module editor/canvas/use-canvas-viewport
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { useTouchGestures } from './use-touch-gestures';
import { finishEditorViewportGesture, releaseEditorViewportLayer, setEditorViewportGesture, type ViewportPan } from './paint-editor-viewport';
import { scheduleViewportRelease } from './schedule-viewport-release';

/** Точка смещения камеры */
export interface CanvasPan {
  /** X в px экрана */
  x: number;
  /** Y в px экрана */
  y: number;
}

/** Опции viewport-хука */
export interface UseCanvasViewportOptions {
  /** Ref контейнера холста */
  canvasRef: RefObject<HTMLDivElement | null>;
  /** Пустой фон (для ЛКМ-pan) */
  isEmptyTarget: (target: HTMLElement) => boolean;
  /**
   * ЛКМ по пустому фону без Alt; вернуть true — съесть событие (marquee)
   */
  onEmptyLeftClick?: (e: ReactMouseEvent) => boolean;
  /** Сейчас тянут ноду */
  isNodeBeingDragged?: boolean;
  /** Мин. zoom % */
  minZoom?: number;
  /** Макс. zoom % */
  maxZoom?: number;
  /**
   * Кадр жеста без setState. Третий аргумент — запечь слой (зум).
   * Если задан, pan/zoom коммитятся в React только в конце жеста.
   */
  paintFrame?: (pan: ViewportPan, zoom: number, promote?: boolean) => void;
}

/**
 * Pan/zoom viewport как в редакторе (wheel, pinch, mouse pan)
 * @param options - Опции
 * @returns Состояние и хендлеры viewport
 */
export function useCanvasViewport({
  canvasRef,
  isEmptyTarget,
  onEmptyLeftClick,
  isNodeBeingDragged,
  minZoom = 1,
  maxZoom = 200,
  paintFrame,
}: UseCanvasViewportOptions) {
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState<CanvasPan>({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const [animateTransform, setAnimateTransform] = useState(false);
  const animateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  /** Синхронно отклоняет позднее движение мыши после системной отмены. */
  const mousePanningRef = useRef(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [lastPanPosition, setLastPanPosition] = useState<CanvasPan>({ x: 0, y: 0 });

  const rafIdRef = useRef<number | null>(null);
  const pendingUpdateRef = useRef<{ pan: CanvasPan; zoom: number } | null>(null);
  const paintFrameRef = useRef(paintFrame);
  paintFrameRef.current = paintFrame;
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Жест идёт: рендер читает refs. Без setState, чтобы не будить холст */
  const viewportLiveRef = useRef(false);
  /** В этом жесте масштаб уже менялся — слой запечён */
  const promoteRef = useRef(false);
  /** Масштаб, уже записанный в DOM или в React */
  const paintedZoomRef = useRef(100);
  const cancelReleaseRef = useRef<(() => void) | null>(null);
  /** Позволяет программному фокусу отменить прежнее касание до объявления стабильных touch-обработчиков. */
  const cancelTouchRef = useRef<(event?: TouchEvent) => void>(() => {});

  /** Поздний коммит прошлого жеста не затирает refs, уже обновлённые новым вводом до React-эффектов. */
  useEffect(() => { if (!viewportLiveRef.current) zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { if (!viewportLiveRef.current) panRef.current = pan; }, [pan]);
  useEffect(() => {
    if (!viewportLiveRef.current) paintedZoomRef.current = zoom;
  }, [zoom]);

  const triggerTransformAnimation = useCallback(() => {
    cancelTouchRef.current();
    /** Программная камера забирает владение у старого wheel/pan, не перезаписывая уже запрошенный setPan. */
    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
    rafIdRef.current = null;
    pendingUpdateRef.current = null;
    if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = null;
    cancelReleaseRef.current?.(); cancelReleaseRef.current = null;
    viewportLiveRef.current = false; promoteRef.current = false; mousePanningRef.current = false;
    setIsPanning(false);
    if (canvasRef.current) {
      releaseEditorViewportLayer(canvasRef.current);
      finishEditorViewportGesture(canvasRef.current);
      setEditorViewportGesture(canvasRef.current, true);
    }
    setAnimateTransform(true);
    if (animateTimerRef.current) clearTimeout(animateTimerRef.current);
    animateTimerRef.current = setTimeout(() => {
      animateTimerRef.current = null;
      setAnimateTransform(false);
      if (!viewportLiveRef.current && !mousePanningRef.current && canvasRef.current) setEditorViewportGesture(canvasRef.current, false);
    }, 220);
  }, [canvasRef]);

  /** Прерывает программный переход перед захватом камеры интерактивным жестом. */
  const stopTransformAnimation = useCallback(() => {
    if (!animateTimerRef.current) return;
    clearTimeout(animateTimerRef.current);
    animateTimerRef.current = null;
    setAnimateTransform(false);
  }, []);

  /** Отменяет отложенное снятие will-change, если жест продолжился */
  const cancelRelease = useCallback(() => {
    cancelReleaseRef.current?.();
    cancelReleaseRef.current = null;
  }, []);

  /**
   * После жеста: один кадр без will-change (резкий рерастр), затем pan/zoom в React.
   * Пока жест идёт, setState не вызывается.
   */
  const commitViewport = useCallback(() => {
    if (wheelTimerRef.current) {
      clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = null;
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const pending = pendingUpdateRef.current;
    pendingUpdateRef.current = null;
    if (!viewportLiveRef.current && !pending) {
      if (canvasRef.current) setEditorViewportGesture(canvasRef.current, false);
      return;
    }
    if (pending) paintFrameRef.current?.(pending.pan, pending.zoom, promoteRef.current);
    cancelRelease();
    cancelReleaseRef.current = scheduleViewportRelease(
      () => canvasRef.current,
      () => {
        cancelReleaseRef.current = null;
        viewportLiveRef.current = false;
        promoteRef.current = false;
        const nextPan = panRef.current;
        const nextZoom = zoomRef.current;
        setPan((prev) => (
          prev.x === nextPan.x && prev.y === nextPan.y ? prev : { x: nextPan.x, y: nextPan.y }
        ));
        setZoom((prev) => (prev === nextZoom ? prev : nextZoom));
      },
    );
  }, [canvasRef, cancelRelease]);

  /** Коммит после паузы колеса: у wheel нет mouseup */
  const armWheelCommit = useCallback(() => {
    if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = setTimeout(() => {
      wheelTimerRef.current = null;
      commitViewport();
    }, 100);
  }, [commitViewport]);

  const scheduleStateFlush = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const pending = pendingUpdateRef.current;
      if (!pending) return;
      pendingUpdateRef.current = null;
      setPan(pending.pan);
      setZoom(pending.zoom);
    });
  }, []);

  const scheduleFlush = useCallback((newPan: CanvasPan, newZoom: number) => {
    stopTransformAnimation();
    if (canvasRef.current) setEditorViewportGesture(canvasRef.current, true);
    pendingUpdateRef.current = { pan: newPan, zoom: newZoom };
    if (!paintFrameRef.current) {
      scheduleStateFlush();
      return;
    }
    cancelRelease();
    if (!viewportLiveRef.current) {
      viewportLiveRef.current = true;
      promoteRef.current = false;
    }
    if (newZoom !== paintedZoomRef.current) promoteRef.current = true;
    paintedZoomRef.current = newZoom;
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const pending = pendingUpdateRef.current;
      if (!pending) return;
      pendingUpdateRef.current = null;
      paintFrameRef.current?.(pending.pan, pending.zoom, promoteRef.current);
    });
  }, [scheduleStateFlush, cancelRelease, canvasRef, stopTransformAnimation]);

  useEffect(() => {
    const root = canvasRef.current;
    return () => {
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      cancelReleaseRef.current?.();
      if (animateTimerRef.current) clearTimeout(animateTimerRef.current);
      if (root) setEditorViewportGesture(root, false);
    };
  }, [canvasRef]);

  const getContainerDimensions = useCallback(() => {
    /** Центр кнопочного зума принадлежит фактическому холсту, а не внешнему контейнеру с панелями. */
    if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }
    return { width: window.innerWidth, height: window.innerHeight };
  }, [canvasRef]);

  /**
   * Зум к центру видимой области.
   * С paintFrame — один запечённый кадр и коммит, без CSS transition 200 мс.
   * Без paintFrame (холст ботов) — прежняя анимация.
   * @param newZoom - Новый масштаб в процентах
   */
  const zoomFromCenter = useCallback((newZoom: number) => {
    if (newZoom === zoomRef.current) return;
    /** Кнопочная команда забирает камеру у прежнего касания или мышиного pan без отката его последней точки. */
    cancelTouchRef.current();
    mousePanningRef.current = false; setIsPanning(false);
    const { width, height } = getContainerDimensions();
    const centerX = width / 2;
    const centerY = height / 2;
    const currentZoom = zoomRef.current;
    const currentPan = panRef.current;
    const prevZoomPercent = currentZoom / 100;
    const newZoomPercent = newZoom / 100;
    const centerCanvasX = (centerX - currentPan.x) / prevZoomPercent;
    const centerCanvasY = (centerY - currentPan.y) / prevZoomPercent;
    const newPan = {
      x: centerX - centerCanvasX * newZoomPercent,
      y: centerY - centerCanvasY * newZoomPercent,
    };
    zoomRef.current = newZoom;
    panRef.current = newPan;
    if (paintFrameRef.current) {
      stopTransformAnimation();
      if (canvasRef.current) setEditorViewportGesture(canvasRef.current, true);
      viewportLiveRef.current = true;
      promoteRef.current = true;
      paintedZoomRef.current = newZoom;
      pendingUpdateRef.current = { pan: newPan, zoom: newZoom };
      /** Коммит синхронно рисует pending-камеру один раз до двухкадрового освобождения слоя. */
      commitViewport();
      return;
    }
    triggerTransformAnimation();
    setPan(newPan);
    setZoom(newZoom);
  }, [getContainerDimensions, triggerTransformAnimation, commitViewport, canvasRef, stopTransformAnimation]);

  const zoomIn = useCallback(() => {
    zoomFromCenter(Math.min(zoomRef.current * 1.05, maxZoom));
  }, [zoomFromCenter, maxZoom]);

  const zoomOut = useCallback(() => {
    zoomFromCenter(Math.max(zoomRef.current * 0.95, minZoom));
  }, [zoomFromCenter, minZoom]);

  const resetZoom = useCallback(() => {
    if (zoomRef.current === 100 && panRef.current.x === 0 && panRef.current.y === 0) return;
    /** Старая опора touch-pan не должна восстанавливать масштаб после команды сброса. */
    cancelTouchRef.current();
    mousePanningRef.current = false; setIsPanning(false);
    const newPan = { x: 0, y: 0 };
    zoomRef.current = 100;
    panRef.current = newPan;
    if (paintFrameRef.current) {
      stopTransformAnimation();
      if (canvasRef.current) setEditorViewportGesture(canvasRef.current, true);
      viewportLiveRef.current = true;
      promoteRef.current = true;
      paintedZoomRef.current = 100;
      pendingUpdateRef.current = { pan: newPan, zoom: 100 };
      /** Сброс использует тот же единственный финальный кадр из pending-камеры. */
      commitViewport();
      return;
    }
    triggerTransformAnimation();
    setZoom(100);
    setPan(newPan);
  }, [triggerTransformAnimation, commitViewport, canvasRef, stopTransformAnimation]);

  const setZoomLevel = useCallback((level: number) => {
    zoomFromCenter(Math.max(Math.min(level, maxZoom), minZoom));
  }, [zoomFromCenter, minZoom, maxZoom]);

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const sensitivity = 0.015;
      const zoomFactor = Math.max(0.7, Math.min(1.4, 1 - e.deltaY * sensitivity));
      const currentZoom = zoomRef.current;
      const currentPan = panRef.current;
      const newZoom = Math.max(Math.min(currentZoom * zoomFactor, maxZoom), minZoom);
      const rect = canvasRef.current?.getBoundingClientRect();
      const pointerX = rect ? e.clientX - rect.left : 0;
      const pointerY = rect ? e.clientY - rect.top : 0;
      const zoomRatio = newZoom / currentZoom;
      const newPan = {
        x: pointerX - (pointerX - currentPan.x) * zoomRatio,
        y: pointerY - (pointerY - currentPan.y) * zoomRatio,
      };
      zoomRef.current = newZoom;
      panRef.current = newPan;
      scheduleFlush(newPan, newZoom);
    } else {
      const currentPan = panRef.current;
      const newPan = { x: currentPan.x - e.deltaX, y: currentPan.y - e.deltaY };
      panRef.current = newPan;
      scheduleFlush(newPan, zoomRef.current);
    }
    if (paintFrameRef.current) armWheelCommit();
  }, [canvasRef, maxZoom, minZoom, scheduleFlush, armWheelCommit]);

  const handleMouseDown = useCallback((e: ReactMouseEvent) => {
    const target = e.target as HTMLElement;
    const empty = isEmptyTarget(target);
    if (e.button === 0 && !e.altKey && empty && onEmptyLeftClick?.(e)) return;
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey) || (e.button === 0 && empty)) {
      e.preventDefault();
      stopTransformAnimation();
      if (canvasRef.current) setEditorViewportGesture(canvasRef.current, true);
      mousePanningRef.current = true;
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      setLastPanPosition(panRef.current);
    }
  }, [isEmptyTarget, onEmptyLeftClick, canvasRef, stopTransformAnimation]);

  /** Фиксирует собственную последнюю точку отпускания, которую браузер мог не прислать отдельным mousemove. */
  const handleMouseUp = useCallback((event?: { /** Горизонтальная координата отпускания. */ clientX: number; /** Вертикальная координата отпускания. */ clientY: number }) => {
    if (mousePanningRef.current && event) {
      const next = { x: lastPanPosition.x + event.clientX - panStart.x, y: lastPanPosition.y + event.clientY - panStart.y };
      if (next.x !== panRef.current.x || next.y !== panRef.current.y) {
        panRef.current = next;
        scheduleFlush(next, zoomRef.current);
      }
    }
    mousePanningRef.current = false;
    setIsPanning(false);
    if (paintFrameRef.current) commitViewport();
  }, [commitViewport, lastPanPosition, panStart, scheduleFlush]);

  const handleContextMenu = useCallback((e: ReactMouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-canvas-node]')) return;
    e.preventDefault();
  }, []);

  const { handleTouchStart, handleTouchMove, handleTouchEnd: endTouch, handleTouchCancel: cancelTouch } = useTouchGestures({
    canvasRef: canvasRef as RefObject<HTMLDivElement>,
    pan,
    zoom,
    panRef,
    zoomRef,
    scheduleFlush,
    setPan,
    setZoom,
    isNodeBeingDragged,
    minZoom,
    maxZoom,
    isEmptyTarget,
    onInteract: stopTransformAnimation,
  });
  cancelTouchRef.current = cancelTouch;

  /**
   * Завершает отменённый жест сразу: скрытая вкладка может не получить следующий RAF.
   * @param event - Системная отмена касания либо отсутствие события при потере окна.
   */
  const cancelViewportGesture = useCallback((event?: TouchEvent) => {
    /** Системная отмена относится к камере лишь при владении её контактами; blur/resize отменяют безусловно. */
    const owned = cancelTouch(event);
    if (event && !owned) return;
    mousePanningRef.current = false;
    setIsPanning(false);
    stopTransformAnimation();
    if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = null;
    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
    rafIdRef.current = null;
    const pending = pendingUpdateRef.current;
    pendingUpdateRef.current = null;
    cancelRelease();
    if (pending) paintFrameRef.current?.(pending.pan, pending.zoom, promoteRef.current);
    const root = canvasRef.current;
    if (root) { releaseEditorViewportLayer(root); finishEditorViewportGesture(root); }
    viewportLiveRef.current = false;
    promoteRef.current = false;
    paintedZoomRef.current = zoomRef.current;
    setPan(previous => previous.x === panRef.current.x && previous.y === panRef.current.y ? previous : { ...panRef.current });
    setZoom(zoomRef.current);
  }, [cancelTouch, stopTransformAnimation, cancelRelease, canvasRef]);

  /** После жеста пальцем фиксируем камеру в состоянии React */
  const handleTouchEnd = useCallback((e: TouchEvent) => {
    /** Палец вне холста может оставаться на экране после завершения всех контактов камеры. */
    const finished = endTouch(e);
    if (finished && paintFrameRef.current) commitViewport();
  }, [endTouch, commitViewport]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchcancel', cancelViewportGesture, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', cancelViewportGesture);
    };
  }, [canvasRef, handleWheel, handleTouchStart, handleTouchMove, handleTouchEnd, cancelViewportGesture]);

  /** Потеря окна или смена геометрии не оставляют камеру с устаревшим прямоугольником жеста. */
  useEffect(() => {
    /** Синхронно завершает жест до смены фокуса либо геометрии окна. */
    const onBlur = () => cancelViewportGesture();
    /** Скрытая вкладка не обязана получать кадры для отложенной фиксации камеры. */
    const onVisibilityChange = () => { if (document.visibilityState === 'hidden') cancelViewportGesture(); };
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [cancelViewportGesture]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!mousePanningRef.current) return;
      const newPan = {
        x: lastPanPosition.x + (e.clientX - panStart.x),
        y: lastPanPosition.y + (e.clientY - panStart.y),
      };
      panRef.current = newPan;
      scheduleFlush(newPan, zoomRef.current);
    };
    /** Внешнее отпускание использует тот же конечный экранный адрес, что и отпускание внутри холста. */
    const onUp = (event: MouseEvent) => { if (mousePanningRef.current) handleMouseUp(event); };
    const preventPageZoom = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    if (isPanning) {
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    }
    document.addEventListener('wheel', preventPageZoom, { passive: false });
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('wheel', preventPageZoom);
    };
  }, [isPanning, panStart, lastPanPosition, scheduleFlush, handleMouseUp]);

  return {
    pan,
    zoom,
    setPan,
    setZoom,
    panRef,
    zoomRef,
    isPanning,
    viewportLiveRef,
    /** React и прямая отрисовка используют одну политику продвижения слоя, отличную от владения жестом. */
    promoteLayerRef: promoteRef,
    animateTransform,
    triggerTransformAnimation,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomLevel,
    zoomFromCenter,
    getContainerDimensions,
    scheduleStateFlush,
    scheduleFlush,
    handleMouseDown,
    handleMouseUp,
    handleContextMenu,
  };
}
