/** @fileoverview Перетаскивание связей мышью и одним касанием с отменой при смене рабочей области. */
import { useState, useCallback, useRef, useEffect } from 'react';
import type { PortStartEvent } from '../canvas-node/port-start-event';
import type { DraftConnection, UseConnectionDragParams, UseConnectionDragResult } from './connection-drag-types';
import { bindConnectionDragEvents } from './connection-drag-events';
import { getCanvasViewportMetrics, screenPointToCanvasPoint } from './utils/canvas-coordinate-utils';
export type { DraftConnection } from './connection-drag-types';

/**
 * Подтверждает связь только по конечной точке жеста текущего проекта и листа.
 * @param params - Актуальные узлы, камера и обработчик сохранения связи.
 * @returns Временная линия, подсветка цели и обработчик начала с порта.
 */
export function useConnectionDrag({ nodes, zoom, pan, zoomRef, panRef, canvasRef, nodeSizes, onConnectionComplete,
  scopeKey }: UseConnectionDragParams): UseConnectionDragResult {
  const [draftConnection, setDraftConnection] = useState<DraftConnection | null>(null);
  const [hoveredTargetNodeId, setHoveredTargetNodeId] = useState<string | null>(null);
  const draftRef = useRef<DraftConnection | null>(null);
  const touchIdRef = useRef<number | null>(null);
  /** Нативные обработчики подключаются сразу, не ожидая рендера после touchstart. */
  const cleanupRef = useRef<(() => void) | null>(null);
  const draftScopeRef = useRef(scopeKey);
  const latestRef = useRef({ nodes, zoom, pan, zoomRef, panRef, nodeSizes, onConnectionComplete, scopeKey });
  latestRef.current = { nodes, zoom, pan, zoomRef, panRef, nodeSizes, onConnectionComplete, scopeKey };

  /** Удаляет временную линию без создания или сохранения связи. */
  const cancel = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    draftRef.current = null;
    touchIdRef.current = null;
    setDraftConnection(null);
    setHoveredTargetNodeId(null);
  }, []);

  /** Переводит экранную точку с учётом viewport, прокрутки, масштаба и смещения камеры. */
  const screenToCanvas = useCallback((x: number, y: number) => {
    const container = canvasRef.current?.parentElement ?? canvasRef.current;
    const viewport = getCanvasViewportMetrics(container);
    /** Нативный wheel/pinch уже мог изменить камеру, пока props ещё содержат предыдущий снимок. */
    const current = latestRef.current;
    return viewport ? screenPointToCanvasPoint(x, y, viewport,
      current.panRef?.current ?? current.pan, current.zoomRef?.current ?? current.zoom) : { x, y };
  }, [canvasRef]);

  /** Находит цель по конечной геометрии, исключая исходный узел. */
  const findNodeAtPoint = useCallback((x: number, y: number, sourceId: string): string | null => {
    const { nodes: currentNodes, nodeSizes: currentSizes } = latestRef.current;
    for (const node of currentNodes) {
      if (node.id === sourceId) continue;
      const size = currentSizes.get(node.id) ?? { width: 320, height: 200 };
      if (x >= node.position.x && x <= node.position.x + size.width
        && y >= node.position.y && y <= node.position.y + size.height) return node.id;
    }
    return null;
  }, []);

  /** Обновляет только активный черновик, не перенося его на другой лист. */
  const move = useCallback((screenX: number, screenY: number) => {
    const draft = draftRef.current;
    if (!draft) return;
    if (draftScopeRef.current !== latestRef.current.scopeKey
      || !latestRef.current.nodes.some(node => node.id === draft.fromNodeId)) { cancel(); return; }
    const { x, y } = screenToCanvas(screenX, screenY);
    if (x !== draft.currentX || y !== draft.currentY) {
      const updated = { ...draft, currentX: x, currentY: y };
      draftRef.current = updated;
      setDraftConnection(updated);
    }
    setHoveredTargetNodeId(findNodeAtPoint(x, y, draft.fromNodeId));
  }, [cancel, screenToCanvas, findNodeAtPoint]);

  /** Сначала завершает владение жестом, затем подтверждает ровно одну допустимую связь. */
  const complete = useCallback((screenX: number, screenY: number) => {
    const draft = draftRef.current;
    if (!draft) return;
    if (draftScopeRef.current !== latestRef.current.scopeKey
      || !latestRef.current.nodes.some(node => node.id === draft.fromNodeId)) { cancel(); return; }
    /** Скрытая геометрия за viewport не должна становиться целью отпускания над соседней панелью. */
    const viewport = (canvasRef.current?.parentElement ?? canvasRef.current)?.getBoundingClientRect();
    if (!viewport || !Number.isFinite(screenX) || !Number.isFinite(screenY)
      || screenX < viewport.left || screenY < viewport.top
      || screenX > viewport.left + viewport.width || screenY > viewport.top + viewport.height) { cancel(); return; }
    const { x, y } = screenToCanvas(screenX, screenY);
    const targetId = findNodeAtPoint(x, y, draft.fromNodeId);
    cancel();
    if (targetId) latestRef.current.onConnectionComplete({
      sourceNodeId: draft.fromNodeId, targetNodeId: targetId, portType: draft.portType, buttonId: draft.buttonId,
    });
  }, [cancel, screenToCanvas, findNodeAtPoint, canvasRef]);

  useEffect(() => {
    const draft = draftRef.current;
    if (draft && (draftScopeRef.current !== scopeKey || !nodes.some(node => node.id === draft.fromNodeId))) cancel();
  }, [scopeKey, nodes, cancel]);
  useEffect(() => () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    draftRef.current = null;
    touchIdRef.current = null;
  }, []);

  /**
   * Забирает мышь либо конкретный палец у обработчиков перетаскивания узла и камеры.
   * @param event - Начало жеста на исходящем порту.
   * @param nodeId - Идентификатор исходного узла.
   * @param portType - Тип создаваемой связи.
   * @param buttonId - Идентификатор кнопки, если задан.
   * @param portCenter - Точный экранный центр исходящего порта.
   */
  const handlePortMouseDown = useCallback((event: PortStartEvent, nodeId: string,
    portType: DraftConnection['portType'], buttonId?: string, portCenter?: { x: number; y: number }) => {
    event.stopPropagation();
    event.preventDefault();
    const touchEvent = 'touches' in event ? event : null;
    if (touchEvent && touchEvent.touches.length !== 1) { cancel(); return; }
    if (!touchEvent && 'button' in event && event.button !== 0) return;
    const touch = touchEvent ? touchEvent.changedTouches[0] ?? touchEvent.touches[0] : null;
    if (touchEvent && !touch) return;
    touchIdRef.current = touch?.identifier ?? null;
    const mouse = !touchEvent && 'clientX' in event ? event : null;
    const point = portCenter ?? (touch ? { x: touch.clientX, y: touch.clientY } : { x: mouse?.clientX ?? 0, y: mouse?.clientY ?? 0 });
    const node = latestRef.current.nodes.find(item => item.id === nodeId);
    const size = latestRef.current.nodeSizes.get(nodeId) ?? { width: 320, height: 200 };
    const start = node && !portCenter ? { x: node.position.x + size.width, y: node.position.y + size.height / 2 }
      : screenToCanvas(point.x, point.y);
    const draft: DraftConnection = { fromNodeId: nodeId, portType, buttonId,
      startX: start.x, startY: start.y, currentX: start.x, currentY: start.y };
    draftScopeRef.current = latestRef.current.scopeKey;
    draftRef.current = draft;
    cleanupRef.current?.();
    cleanupRef.current = bindConnectionDragEvents({ getTouchId: () => touchIdRef.current, move, complete, cancel });
    setHoveredTargetNodeId(null);
    setDraftConnection(draft);
  }, [cancel, screenToCanvas, move, complete]);
  return { draftConnection, hoveredTargetNodeId, handlePortMouseDown };
}
