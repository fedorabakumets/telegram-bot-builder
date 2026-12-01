/** @fileoverview Наведение на связь без рендера SVG при каждом движении указателя и при жесте камеры. */
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';

/** Настройки локального наведения на одну связь. */
interface ConnectionHoverOptions {
  /** Запрещает наведение, когда взаимодействия слоя отключены. */
  disabled?: boolean;
  /** Сообщает только о начале и завершении наведения, а не о каждом пикселе движения. */
  onHoverChange?: (hovered: boolean) => void;
}
/** Экранная точка последнего события мыши. */
interface HoverPoint {
  /** Горизонтальная координата. */ x: number;
  /** Вертикальная координата. */ y: number;
}

/**
 * Перемещает только кнопку удаления, читая матрицу не чаще кадра и кэшируя её до ухода с линии.
 * @param options - Доступность взаимодействия и уведомление родителя.
 * @returns Состояние наведения, обработчики линии и ссылка кнопки удаления.
 */
export function useConnectionHover({ disabled = false, onHoverChange }: ConnectionHoverOptions = {}) {
  const [hovered, setHovered] = useState(false);
  const activeRef = useRef(false);
  const optionsRef = useRef({ disabled, onHoverChange });
  optionsRef.current = { disabled, onHoverChange };
  const contentRef = useRef<Element | null>(null);
  const worldRef = useRef<SVGGraphicsElement | null>(null);
  const buttonRef = useRef<SVGGElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const pendingRef = useRef<HoverPoint | null>(null);
  const positionedRef = useRef<HoverPoint | null>(null);
  const inverseRef = useRef<DOMMatrix | null>(null);

  /** Проверяет текущий DOM-маркер до измерений и перед подтверждением удаления. */
  const canInteract = useCallback(() => !optionsRef.current.disabled
    && !contentRef.current?.hasAttribute('data-viewport-gesture'), []);
  /** Снимает запланированное измерение без записи состояния React. */
  const cancelFrame = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    pendingRef.current = null;
  }, []);
  /** Скрывает действие и освобождает подсветку, в том числе при начале камеры. */
  const clearHover = useCallback(() => {
    cancelFrame();
    inverseRef.current = null;
    positionedRef.current = null;
    if (buttonRef.current) buttonRef.current.style.visibility = 'hidden';
    if (!activeRef.current) return;
    activeRef.current = false;
    setHovered(false);
    optionsRef.current.onHoverChange?.(false);
  }, [cancelFrame]);
  /** Применяет готовые координаты без перерендера путей или родительского SVG. */
  const applyPosition = useCallback(() => {
    const point = positionedRef.current;
    if (!point || !buttonRef.current || !activeRef.current || !canInteract()) return;
    buttonRef.current.setAttribute('transform', `translate(${point.x}, ${point.y})`);
    buttonRef.current.style.visibility = 'visible';
  }, [canInteract]);
  /** При позднем монтировании кнопки использует уже рассчитанную точку. */
  const deleteButtonRef = useCallback((element: SVGGElement | null) => {
    buttonRef.current = element;
    applyPosition();
  }, [applyPosition]);
  /** Запоминает последнее событие; React SyntheticEvent не удерживается до следующего кадра. */
  const schedulePoint = useCallback((event: MouseEvent<SVGElement>) => {
    if (!activeRef.current || !canInteract() || event.buttons !== 0) { clearHover(); return; }
    if ((event.target as Element).closest?.('[data-connection-delete]')) return;
    pendingRef.current = { x: event.clientX, y: event.clientY };
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const point = pendingRef.current;
      pendingRef.current = null;
      if (!point || !activeRef.current || !canInteract()) return;
      try {
        const inverse = inverseRef.current ?? worldRef.current?.getScreenCTM()?.inverse();
        if (!inverse) return;
        inverseRef.current = inverse;
        positionedRef.current = { x: inverse.a * point.x + inverse.c * point.y + inverse.e,
          y: inverse.b * point.x + inverse.d * point.y + inverse.f };
        applyPosition();
      } catch { clearHover(); }
    });
  }, [canInteract, clearHover, applyPosition]);
  /** Вход на линию разрешён только при неподвижной камере и отпущенных кнопках мыши. */
  const onMouseEnter = useCallback((event: MouseEvent<SVGGElement>) => {
    contentRef.current = event.currentTarget.closest('[data-canvas-drop-zone]')
      ?? event.currentTarget.closest('[data-canvas-content]');
    worldRef.current = event.currentTarget.closest<SVGGElement>('[data-canvas-edge-world]') ?? event.currentTarget.ownerSVGElement;
    if (!canInteract() || event.buttons !== 0) return;
    if (!activeRef.current) {
      activeRef.current = true;
      setHovered(true);
      optionsRef.current.onHoverChange?.(true);
    }
    schedulePoint(event);
  }, [canInteract, schedulePoint]);
  useEffect(() => {
    if (!hovered || !contentRef.current) return;
    if (!canInteract()) { clearHover(); return; }
    /** Даже быстрый begin/cancel в одной задаче меняет геометрию и отменяет старую позицию кнопки. */
    const observer = new MutationObserver(clearHover);
    observer.observe(contentRef.current, { attributes: true, attributeFilter: ['data-viewport-gesture'] });
    return () => observer.disconnect();
  }, [hovered, canInteract, clearHover]);
  useEffect(() => { if (disabled) clearHover(); }, [disabled, clearHover]);
  useEffect(() => () => {
    cancelFrame();
    if (activeRef.current) {
      activeRef.current = false;
      optionsRef.current.onHoverChange?.(false);
    }
  }, [cancelFrame]);
  return { hovered, onMouseEnter, onMouseLeave: clearHover, onMouseMove: schedulePoint, deleteButtonRef, canInteract };
}
