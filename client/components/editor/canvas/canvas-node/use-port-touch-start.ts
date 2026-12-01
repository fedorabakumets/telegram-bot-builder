/** @fileoverview Непассивное начало соединения касанием без запуска перемещения узла или холста. */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { PortType } from './port-colors';
import type { PortStartHandler } from './port-start-event';

/**
 * Привязывает реальное касание к порту, не используя пассивный обработчик React.
 * @param portRef - Ссылка на круг выхода соединения.
 * @param portType - Тип создаваемой связи.
 * @param buttonId - Ветка либо кнопка исходного узла.
 * @param onStart - Общий обработчик начала соединения.
 */
export function usePortTouchStart(portRef: RefObject<HTMLElement | null>, portType: PortType, buttonId: string | undefined, onStart?: PortStartHandler): void {
  const latest = useRef({ portType, buttonId, onStart });
  latest.current = { portType, buttonId, onStart };
  useLayoutEffect(() => {
    const port = portRef.current;
    if (!port) return;
    /** Останавливает жест до обработчиков узла и передаёт центр именно выбранного порта.
     * @param event - Нативное касание с возможностью отмены стандартного жеста.
     */
    const start = (event: TouchEvent) => {
      event.stopPropagation();
      if (event.cancelable) event.preventDefault();
      if (event.touches.length !== 1) return;
      const rect = port.getBoundingClientRect();
      const current = latest.current;
      current.onStart?.(event, current.portType, current.buttonId, {
        x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
      });
    };
    port.addEventListener('touchstart', start, { passive: false });
    return () => port.removeEventListener('touchstart', start);
  }, [portRef]);
}
