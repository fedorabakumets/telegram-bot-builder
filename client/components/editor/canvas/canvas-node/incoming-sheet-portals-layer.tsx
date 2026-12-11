/**
 * @fileoverview Слой ВХОДЯЩИХ порталов на холсте
 *
 * Рендерит входящие порталы (ноды с других листов, ведущие к нодам текущего листа)
 * и рисует пунктирные SVG-линии от порталов к целевым нодам.
 * Цвет оформления — бирюзовый (#14b8a6), отличается от фиолетового исходящих.
 *
 * @module canvas-node/incoming-sheet-portals-layer
 */

import { memo, useMemo } from 'react';
import { Node } from '@/types/bot';
import { SheetPortal } from '../canvas/utils/collect-cross-sheet-links';
import { HTTP_ROUTE_LABELS } from './http-routing-connections';
import { IncomingSheetPortalNode } from './incoming-sheet-portal-node';
import { computeIncomingPortalPositions, computeIncomingPortalLines } from './sheet-portal-positions';
import { BoundedConnectionsSvg } from './bounded-connections-svg';
import { connectionBoundsAttribute } from './connection-viewport-geometry';

/**
 * Свойства слоя входящих порталов
 */
interface IncomingSheetPortalsLayerProps {
  /** Массив входящих порталов для отображения */
  portals: SheetPortal[];
  /** Ноды текущего листа */
  nodes: Node[];
  /** Карта реальных размеров нод */
  nodeSizes: Map<string, { width: number; height: number }>;
  /** Колбэк навигации на исходный лист (одиночный клик) */
  onNavigate: (sheetId: string) => void;
  /** Колбэк навигации к ноде-источнику с фокусом (двойной клик) */
  onNavigateNode?: (sourceNodeId: string) => void;
}

/**
 * Слой входящих порталов с SVG-линиями к целевым нодам
 *
 * @param props - Свойства компонента
 * @returns JSX элемент слоя входящих порталов
 */
function IncomingSheetPortalsLayerComponent({ portals, nodes, nodeSizes, onNavigate, onNavigateNode }: IncomingSheetPortalsLayerProps) {
  /** Позиции входящих порталов (слева от нод) */
  const portalPositions = useMemo(
    () => computeIncomingPortalPositions(portals, nodes),
    [portals, nodes],
  );

  /** Линии от порталов к целевым нодам */
  const lines = useMemo(
    () => computeIncomingPortalLines(portals, portalPositions, nodes, nodeSizes),
    [portals, portalPositions, nodes, nodeSizes],
  );

  if (portals.length === 0) return null;

  return (
    <>
      {/* SVG-слой пунктирных линий от входящих порталов */}
      <BoundedConnectionsSvg zIndex={4}>
        {lines.map(({ key, x1, y1, x2, y2, httpPort }) => {
          const dx = Math.abs(x2 - x1);
          const curve = Math.max(60, dx * 0.4);
          /** Разводим линии успеха и ошибки, даже если исходный портал и цель у них общие. */
          const bend = httpPort === 'http_success' ? -12 : httpPort === 'http_error' ? 12 : 0;
          const d = `M ${x1},${y1} C ${x1 + curve},${y1 + bend} ${x2 - curve},${y2 + bend} ${x2},${y2}`;

          return (
            <g key={key} data-canvas-edge-bounds={connectionBoundsAttribute(d)} data-canvas-edge-path={d}>
            <path data-canvas-edge-geometry=""
              d={d}
              fill="none"
              stroke={httpPort ? HTTP_ROUTE_LABELS[httpPort].color : '#14b8a6'}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              strokeOpacity={0.5}
            />
            </g>
          );
        })}
      </BoundedConnectionsSvg>

      {/* Входящие порталы */}
      {portals.map(portal => {
        const pos = portalPositions.get(portal.sheetId);
        if (!pos) return null;
        return (
          <IncomingSheetPortalNode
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

/** Сохраняет слой входящих порталов при панорамировании без изменений его узлов и связей. */
export const IncomingSheetPortalsLayer = memo(IncomingSheetPortalsLayerComponent);
