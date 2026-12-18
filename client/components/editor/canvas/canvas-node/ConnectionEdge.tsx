/** @fileoverview Изолированная SVG-связь с локальным наведением и кнопкой удаления без рендера остальных путей. */
import { memo, useLayoutEffect, useRef } from 'react';
import type { Connection } from './connections-layer';
import { useConnectionHover } from './use-connection-hover';
import { refreshClippedConnectionPresentation } from './apply-clipped-connection-path';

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
  /** Явное удаление связи пользователем. */ onConnectionDelete?: (fromId: string, toId: string, type: Connection['type'], buttonId?: string) => void;
}

/**
 * Перемещает действие удаления непосредственно в DOM, не изменяя состояние родительского SVG.
 * @param props - Геометрия, оформление и действия одной связи.
 * @returns SVG-группа неизменяемой геометрии и локального наведения.
 */
function ConnectionEdgeComponent({ connection, d, appearance, active, overview, onConnectionHover, onConnectionDelete }: ConnectionEdgeProps) {
  const { fromId, toId, type } = connection;
  const hover = useConnectionHover({ onHoverChange: entered => onConnectionHover?.(entered ? fromId : null, entered ? toId : null) });
  const rootRef = useRef<SVGGElement>(null);
  /** Клоны интервалов повторяют новый hover/active, сохраняя обрезанную геометрию. */
  useLayoutEffect(() => refreshClippedConnectionPresentation(rootRef.current), [d, appearance, active, overview, hover.hovered]);
  return <g ref={rootRef} data-canvas-edge style={{ pointerEvents: 'all' }}
    onMouseEnter={hover.onMouseEnter} onMouseLeave={hover.onMouseLeave} onMouseMove={hover.onMouseMove}>
    {!overview && <g data-canvas-edge-role-group="shadow"><path data-canvas-edge-geometry data-canvas-edge-role="shadow" d={d} fill="none" stroke={appearance.color} strokeWidth={appearance.strokeWidth + 2}
      strokeOpacity={active ? 0.35 : 0.1} strokeDasharray={appearance.dashArray || undefined} /></g>}
    {!overview && active && <g data-canvas-edge-role-group="glow"><path data-canvas-edge-geometry data-canvas-edge-role="glow" d={d} fill="none" stroke={appearance.color} strokeWidth={appearance.strokeWidth + 6}
      strokeOpacity={0.25} strokeDasharray={appearance.dashArray || undefined} filter="url(#connection-glow)" /></g>}
    <g data-canvas-edge-role-group="line">
    <path data-canvas-edge-geometry data-canvas-edge-role="line"
      data-canvas-edge-marker={active ? `${appearance.markerId}-active` : appearance.markerId}
      d={d} fill="none" stroke={appearance.color}
      strokeWidth={active ? appearance.strokeWidth + 2 : hover.hovered ? appearance.strokeWidth + 1 : appearance.strokeWidth}
      strokeOpacity={active || hover.hovered ? 1 : appearance.opacity} strokeDasharray={appearance.dashArray || undefined}
      markerEnd={`url(#${active ? `${appearance.markerId}-active` : appearance.markerId})`}
      style={active ? { transition: 'stroke-opacity 0.2s, stroke-width 0.2s' } : undefined} /></g>
    <g data-canvas-edge-role-group="hit"><path data-canvas-edge-geometry data-canvas-edge-role="hit" d={d} fill="none" stroke="transparent" strokeWidth={16} style={{ pointerEvents: 'stroke', cursor: 'pointer' }} /></g>
    {hover.hovered && onConnectionDelete && <g ref={hover.deleteButtonRef} data-connection-delete
      style={{ pointerEvents: 'all', cursor: 'pointer', visibility: 'hidden' }}
      onClick={event => {
        event.stopPropagation();
        if (!hover.canInteract()) return;
        /** Для совпадающих целей цикла нужен идентификатор конкретного выхода. */
        const port = connection.buttonId;
        if (port === 'loop-body' || port === 'loop-after') onConnectionDelete(fromId, toId, type, port);
        else onConnectionDelete(fromId, toId, type);
      }}>
      <circle r={10} fill="white" stroke={appearance.color} strokeWidth={1.5} />
      <line x1={-4} y1={-4} x2={4} y2={4} stroke="#ef4444" strokeWidth={2} strokeLinecap="round" />
      <line x1={4} y1={-4} x2={-4} y2={4} stroke="#ef4444" strokeWidth={2} strokeLinecap="round" />
    </g>}
  </g>;
}
/** Перемещение кнопки одной связи не рендерит геометрию соседних связей. */
export const ConnectionEdge = memo(ConnectionEdgeComponent);
