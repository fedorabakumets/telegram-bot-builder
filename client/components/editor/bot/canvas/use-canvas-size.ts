/** @fileoverview Размеры холста из уведомлений браузера без синхронных измерений после записи стилей. */
import { useEffect, useState, type RefObject } from 'react';

/** Доступная область камеры в пикселях. */
interface CanvasSize {
  /** Ширина области. */ width: number;
  /** Высота области. */ height: number;
}

/**
 * Получает размеры из ResizeObserver и обновляет состояние только при их изменении.
 * @param canvasRef - Ссылка на неподвижный контейнер камеры.
 * @returns Последний размер, сообщённый браузером.
 */
export function useCanvasSize(canvasRef: RefObject<HTMLElement | null>): CanvasSize {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });
  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    /** Сохраняет размеры, не вызывая повторного рендера для одинаковых уведомлений. */
    const update = (width: number, height: number) => {
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    if (typeof ResizeObserver === 'undefined') {
      /** Старые браузеры измеряют область только при монтировании и изменении окна. */
      const measure = () => update(element.clientWidth, element.clientHeight);
      measure();
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(entries => {
      const rect = entries.find(entry => entry.target === element)?.contentRect;
      if (rect) update(rect.width, rect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [canvasRef]);
  return size;
}
