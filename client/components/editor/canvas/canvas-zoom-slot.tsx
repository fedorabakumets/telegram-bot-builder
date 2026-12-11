/** @fileoverview Место для кнопок масштаба рядом с поиском компонентов. */
import { createContext, useContext, useState, type ReactNode } from 'react';

/** Место, куда холст может вывести кнопки, и способ его зарегистрировать. */
interface CanvasZoomSlotContext {
  /** Контейнер в строке поиска. */
  target: HTMLDivElement | null;
  /** Колбэк для подключения и отключения контейнера. */
  setTarget: (target: HTMLDivElement | null) => void;
}

const ZoomSlotContext = createContext<CanvasZoomSlotContext | null>(null);

/**
 * Связывает холст и строку поиска в пределах одного редактора.
 * @param props - Содержимое редактора.
 * @returns Редактор с доступом к контейнеру кнопок.
 */
export function CanvasZoomSlotProvider({ children }: { /** Содержимое редактора. */ children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return <ZoomSlotContext.Provider value={{ target, setTarget }}>{children}</ZoomSlotContext.Provider>;
}

/**
 * Регистрирует место для кнопок в строке поиска.
 * @returns Контейнер, который скрыт, пока в нём нет кнопок.
 */
export function CanvasZoomSlot() {
  const slot = useContext(ZoomSlotContext);
  return slot && <div ref={slot.setTarget} data-canvas-zoom-slot className="shrink-0 empty:hidden" />;
}

/**
 * Возвращает контейнер для кнопок рядом с поиском компонентов.
 * @returns Контейнер или null, если поиск отсутствует.
 */
export function useCanvasZoomSlot() {
  return useContext(ZoomSlotContext)?.target ?? null;
}
