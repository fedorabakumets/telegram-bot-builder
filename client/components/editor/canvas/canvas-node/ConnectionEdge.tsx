/** @fileoverview Изолированная SVG-связь с локальным наведением и кнопкой удаления без рендера остальных путей. */
import { memo } from 'react';
import type { Connection } from './connections-layer';
import { useConnectionHover } from './use-connection-hover';

/** Стабильные параметры оформления связи. */
export interface ConnectionAppearance {
  /** Цвет линии и стрелки. */ color: string;
  /** Толщина основного контура. */ strokeWidth: number;
  /** Шаблон пунктирной линии. */ dashArray: string;
  /** Прозрачность неактивной связи. */ opacity: number;
  /** Идентификатор SVG-маркера стрелки. */ markerId: string;
}
/** Готовая геометрия одной связи, предоставленная кэшем слоя. */
interface ConnectionEdgeProps {
  /** Исходный и целевой узел, тип и необязательная кнопка. */ connection: Connection;
  /** Готовый путь Безье в координатах холста. */ d: string;
  /** Стабильное оформление типа связи. */ appearance: ConnectionAppearance;
  /** Связь относится к выделенному или перемещаемому узлу. */ active: boolean;
  /** Обзор убирает декоративные слои. */ overview: boolean;
  /** Изменение подсветки исходного и целевого узла. */ onConnectionHover?: (fromId: string | null, toId: string | null) => void;
  /** Явное удаление связи пользователем. */ onConnectionDelete?: (fromId: string, toId: string, type: Connection['type']) => void;
}

/**
 * Перемещает действие удаления непосредственно в DOM, не изменяя состояние родительского SVG.
 * @param props - Геометрия, оформление и действия одной связи.
 * @returns SVG-группа неизменяемой геометрии и локального наведения.
 */
function ConnectionEdgeComponent({ connection, d, appearance, active, overview, onConnectionHover, onConnectionDelete }: ConnectionEdgeProps) {
  const { fromId, toId, type } = connection;
  const hover = useConnectionHover({ onHoverChange: entered => onConnectionHover?.(entered ? fromId : null, entered ? toId : null) });
  return <g data-canvas-edge style={{ pointerEvents: 'all' }} onMouseEnter={hover.onMouseEnter} onMouseLeave={hover.onMouseLeave}>
    {!overview && <path d={d} fill="none" stroke={appearance.color} strokeWidth={appearance.strokeWidth + 2}
      strokeOpacity={active ? 0.35 : 0.1} strokeDasharray={appearance.dashArray || undefined} />}
    {!overview && active && <path d={d} fill="none" stroke={appearance.color} strokeWidth={appearance.strokeWidth + 6}
      strokeOpacity={0.25} strokeDasharray={appearance.dashArray || undefined} filter="url(#connection-glow)" />}
    <path d={d} fill="none" stroke={appearance.color}
      strokeWidth={active ? appearance.strokeWidth + 2 : hover.hovered ? appearance.strokeWidth + 1 : appearance.strokeWidth}
      strokeOpacity={active || hover.hovered ? 1 : appearance.opacity} strokeDasharray={appearance.dashArray || undefined}
      markerEnd={`url(#${active ? `${appearance.markerId}-active` : appearance.markerId})`}
      style={active ? { transition: 'stroke-opacity 0.2s, stroke-width 0.2s' } : undefined} />
    <path d={d} fill="none" stroke="transparent" strokeWidth={16} style={{ pointerEvents: 'stroke', cursor: 'pointer' }} onMouseMove={hover.onMouseMove} />
    {hover.hovered && onConnectionDelete && <g ref={hover.deleteButtonRef} data-connection-delete
      style={{ pointerEvents: 'all', cursor: 'pointer', visibility: 'hidden' }}
      onClick={event => { event.stopPropagation(); if (hover.canInteract()) onConnectionDelete(fromId, toId, type); }}>
      <circle r={10} fill="white" stroke={appearance.color} strokeWidth={1.5} />
      <line x1={-4} y1={-4} x2={4} y2={4} stroke="#ef4444" strokeWidth={2} strokeLinecap="round" />
      <line x1={4} y1={-4} x2={-4} y2={4} stroke="#ef4444" strokeWidth={2} strokeLinecap="round" />
    </g>}
  </g>;
}
/** Перемещение кнопки одной связи не рендерит геометрию соседних связей. */
export const ConnectionEdge = memo(ConnectionEdgeComponent);
