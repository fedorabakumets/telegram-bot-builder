/**
 * @fileoverview Слой исходящих порталов на холсте
 *
 * Рендерит все порталы к другим листам и рисует пунктирные SVG-линии
 * от нод-источников к соответствующим порталам.
 *
 * @module canvas-node/sheet-portals-layer
 */

import { memo, useMemo } from 'react';
import { Node } from '@/types/bot';
import { SheetPortal } from '../canvas/utils/collect-cross-sheet-links';
import { HTTP_ROUTE_LABELS } from './http-routing-connections';
import { SheetPortalNode } from './sheet-portal-node';
import { computePortalPositions, computePortalLines } from './sheet-portal-positions';
import { BoundedConnectionsSvg } from './bounded-connections-svg';
import { connectionBoundsAttribute } from './connection-viewport-geometry';

/**
 * Свойства слоя порталов
 */
interface SheetPortalsLayerProps {
  /** Массив порталов для отображения */
  portals: SheetPortal[];
  /** Ноды текущего листа */
  nodes: Node[];
  /** Карта реальных размеров нод */
  nodeSizes: Map<string, { width: number; height: number }>;
  /** Измеренные позиции строк исходов HTTP. */
  buttonPortYOffsets?: ReadonlyMap<string, { x: number; y: number }>;
  /** Колбэк навигации на другой лист (одиночный клик) */
  onNavigate: (sheetId: string) => void;
  /** Колбэк навигации к целевой ноде с фокусом (двойной клик) */
  onNavigateNode?: (targetNodeId: string) => void;
}

/**
 * Слой исходящих порталов с SVG-линиями от нод-источников
 *
 * @param props - Свойства компонента
 * @returns JSX элемент слоя порталов
 */
function SheetPortalsLayerComponent({ portals, nodes, nodeSizes, buttonPortYOffsets, onNavigate, onNavigateNode }: SheetPortalsLayerProps) {
  /** Позиции порталов */
  const portalPositions = useMemo(
    () => computePortalPositions(portals, nodes, nodeSizes),
    [portals, nodes, nodeSizes],
  );

  /** Линии от нод-источников к порталам */
  const lines = useMemo(
    () => computePortalLines(portals, portalPositions, nodes, nodeSizes, buttonPortYOffsets),
    [portals, portalPositions, nodes, nodeSizes, buttonPortYOffsets],
  );

  if (portals.length === 0) return null;

  return (
    <>
      {/* SVG-слой пунктирных линий к порталам */}
      <BoundedConnectionsSvg zIndex={4}>
        {lines.map(({ key, x1, y1, x2, y2, httpPort }) => {
          const dx = Math.abs(x2 - x1);
          const curve = Math.max(60, dx * 0.4);
          const d = `M ${x1},${y1} C ${x1 + curve},${y1} ${x2 - curve},${y2} ${x2},${y2}`;

          return (
            <g key={key} data-canvas-edge-bounds={connectionBoundsAttribute(d)} data-canvas-edge-path={d}>
            <path data-canvas-edge-geometry=""
              d={d}
              fill="none"
              stroke={httpPort ? HTTP_ROUTE_LABELS[httpPort].color : '#a855f7'}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              strokeOpacity={0.5}
            />
            </g>
          );
        })}
      </BoundedConnectionsSvg>

      {/* Порталы-ноды */}
      {portals.map(portal => {
        const pos = portalPositions.get(portal.sheetId);
        if (!pos) return null;
        return (
          <SheetPortalNode
            key={portal.sheetId}
            portal={portal}
            position={pos}
            onNavigateSheet={onNavigate}
            onNavigateNode={onNavigateNode}
          />
        );
      })}
    </>
  );
}

/** Не перерисовывает порталы и их подсказки при изменении только камеры родительского холста. */
export const SheetPortalsLayer = memo(SheetPortalsLayerComponent);
