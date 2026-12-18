/** @fileoverview Правая панель аккаунта с изменяемой и запоминаемой шириной. */
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useAccountWindowDrag } from './use-account-window-drag';

const storageKey = 'telegram-account-panel-width';

/** Читает ширину без сохранения данных аккаунта. @returns Сохранённая ширина или исходное значение. */
function readWidth() {
  try {
    const value = Number(localStorage.getItem(storageKey));
    if (Number.isFinite(value) && value >= 280 && value <= 1600) return value;
  } catch { /* Недоступное хранилище не мешает работе панели. */ }
  return 416;
}

/**
 * Изменяет ширину правой панели мышью или стрелками на границе.
 * @param props - Содержимое выбранного аккаунта.
 * @returns Панель с доступным разделителем.
 */
export function ResizableAccountPanel({ children, order = 0, onFocus }: {
  /** Содержимое настроек аккаунта. */ children: ReactNode;
  /** Порядок окна среди соседних. */ order?: number;
  /** Поднимает активное окно. */ onFocus?: () => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const windowDrag = useAccountWindowDrag(element, order * 24);
  const drag = useRef<{ /** Активный указатель. */ id: number;
    /** Начальная координата. */ x: number; /** Исходная ширина. */ width: number } | null>(null);
  const [width, setWidth] = useState(readWidth);
  const [maximum, setMaximum] = useState(640);

  /** Ограничивает ширину, оставляя видимой часть холста. @param value - Желаемая ширина. */
  function resize(value: number) {
    const next = Math.max(Math.min(280, maximum), Math.min(maximum, Math.round(value)));
    setWidth(next);
    try { localStorage.setItem(storageKey, String(next)); } catch { /* Ширина остаётся в памяти. */ }
  }

  /** Пересчитывает доступную ширину при изменении размеров рабочей области. */
  useLayoutEffect(() => {
    const parent = element.current?.parentElement;
    if (!parent) return;
    /** Оставляет на холсте не менее 160 пикселей. */
    const update = () => setMaximum(Math.max(280, parent.clientWidth - 24));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  /** Начинает растягивание за левую границу. @param event - Нажатие указателя. */
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    drag.current = { id: event.pointerId, x: event.clientX, width: element.current?.offsetWidth ?? width };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  return <div ref={element} className="absolute h-[calc(100%-16px)] min-h-0 rounded-xl border border-border bg-background shadow-xl [&_header]:touch-none [&_header]:cursor-grab"
    onPointerDownCapture={onFocus} onPointerDown={windowDrag.start} onPointerMove={windowDrag.move}
    onPointerUp={windowDrag.stop} onPointerCancel={windowDrag.stop} onLostPointerCapture={windowDrag.stop}
    style={{ width: Math.min(width, maximum), maxWidth: '100%', right: `clamp(0px, ${windowDrag.position.right}px, calc(100% - ${Math.min(width, maximum)}px))`,
      top: `clamp(0px, ${windowDrag.position.top}px, 16px)`, zIndex: 20 + order }}>
    <div role="separator" aria-label="Ширина панели аккаунта" aria-orientation="vertical" tabIndex={0}
      aria-valuemin={280} aria-valuemax={maximum} aria-valuenow={Math.min(width, maximum)}
      title="Потяните границу для изменения ширины"
      className="absolute inset-y-0 -left-1 z-30 w-2 touch-none cursor-col-resize hover:bg-primary/25 focus-visible:bg-primary/25 focus-visible:outline-none"
      onPointerDown={start} onPointerMove={event => {
        const current = drag.current;
        if (current?.id === event.pointerId) resize(current.width + current.x - event.clientX);
      }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }} onDoubleClick={() => resize(416)}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault(); resize(Math.min(width, maximum) + (event.key === 'ArrowLeft' ? 24 : -24));
      }} />
    <div className="h-full overflow-hidden rounded-xl">{children}</div>
  </div>;
}
