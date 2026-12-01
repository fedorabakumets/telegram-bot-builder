/** @fileoverview SVG-портал в видимую область холста: длинные связи не расширяют слой всех карточек. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { connectionSvgStyle } from './connection-svg-style';
import { readConnectionCamera, syncBoundedConnectionSvgs } from './bounded-connections-viewport';

/** Параметры фиксированного SVG с точной геометрией во внутренних мировых координатах. */
interface BoundedConnectionsSvgProps {
  /** Исходные пути и определения стрелок. */ children: ReactNode;
  /** Порядок относительно карточек и других SVG. */ zIndex: number;
  /** Сохраняет существующий селектор основного слоя связей. */ connections?: boolean;
}

/**
 * Переносит SVG за пределы трансформируемого содержимого, не меняя данные и пути связей.
 * @param props - Геометрия и порядок слоя.
 * @returns SVG, ограниченный окном редактора; вне редактора остаётся обычным локальным SVG.
 */
export function BoundedConnectionsSvg({ children, zIndex, connections }: BoundedConnectionsSvgProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const root = svgRef.current?.closest<HTMLElement>('[data-canvas-drop-zone]');
    if (!root) return;
    if (root !== viewport) setViewport(root);
    const camera = readConnectionCamera(root);
    syncBoundedConnectionSvgs(root, camera.pan, camera.zoom);
  }, [viewport, children]);
  useLayoutEffect(() => {
    if (!viewport || typeof ResizeObserver === 'undefined') return;
    /** Изменение размеров окна не требует рендера всех линий. */
    const update = () => {
      const camera = readConnectionCamera(viewport);
      syncBoundedConnectionSvgs(viewport, camera.pan, camera.zoom);
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [viewport]);
  const svg = <svg ref={svgRef} data-canvas-bounded-svg="" data-canvas-connections={connections || undefined}
    style={connectionSvgStyle(zIndex, true)}>
    <g data-canvas-edge-world="">{children}</g>
  </svg>;
  return viewport ? createPortal(svg, viewport) : svg;
}
