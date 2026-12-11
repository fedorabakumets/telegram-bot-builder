/** @fileoverview Кнопка одного шага масштаба с ускоренным повтором при удержании. */
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react';

/** Свойства кнопки изменения масштаба. */
interface CanvasZoomStepButtonProps {
  /** Выполняет один шаг увеличения или уменьшения. */
  onStep: () => void;
  /** Достигнут предел масштаба. */
  disabled: boolean;
  /** Классы оформления кнопки. */
  className: string;
  /** Подсказка и доступное имя кнопки. */
  title: string;
  /** Иконка направления изменения масштаба. */
  children: ReactNode;
}

/**
 * Выполняет шаг сразу и повторяет его, пока кнопка удерживается.
 * @param props - Свойства кнопки.
 * @returns Кнопка с поддержкой указателя и клавиатуры.
 */
export function CanvasZoomStepButton({ onStep, disabled, className, title, children }: CanvasZoomStepButtonProps) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = useRef(onStep);

  /** Отменяет следующий шаг удержания. */
  const stop = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  /** Подхватывает актуальный обработчик и останавливается на пределе масштаба. */
  useLayoutEffect(() => {
    step.current = onStep;
    if (disabled) stop();
  }, [onStep, disabled, stop]);

  /** Завершает удержание при уходе из окна или размонтировании кнопки. */
  useEffect(() => {
    /** Останавливает повторы при скрытии вкладки. */
    const stopWhenHidden = () => { if (document.hidden) stop(); };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stopWhenHidden);
    };
  }, [stop]);

  /**
   * Начинает повтор после короткой паузы и постепенно ускоряет его.
   * @param event - Нажатие основного указателя.
   */
  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0 || !event.isPrimary) return;
    stop();
    let delay = 400;
    /** Назначает следующий шаг до вызова обработчика, чтобы его можно было отменить при обновлении. */
    const repeat = () => {
      delay = Math.max(delay * 0.7, 50);
      timer.current = setTimeout(repeat, delay);
      step.current();
    };
    timer.current = setTimeout(repeat, delay);
    step.current();
  };

  return (
    <button
      type="button"
      className={`${className} touch-manipulation select-none`}
      title={title}
      aria-label={title}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onBlur={stop}
      onClick={event => { if (event.detail === 0) onStep(); }}
    >
      {children}
    </button>
  );
}
