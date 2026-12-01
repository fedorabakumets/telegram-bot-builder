/** @fileoverview Локальный черновик перемещения узлов без изменения проекта до завершения жеста. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Node } from '@/types/bot';

/** Параметры локального жеста перемещения. */
interface DragPreviewOptions {
  /** Проект и лист, которым принадлежит жест. */ scopeKey: string;
  /** Актуальные узлы активного листа. */ nodes: Node[];
  /** Множественное выделение; группа фиксируется при начале жеста. */ selectedNodeIds?: Set<string>;
  /** Фиксирует один узел в данных проекта. */ onNodeMove: (id: string, position: Node['position']) => void;
  /** Фиксирует группу одним изменением листа. */ onNodesUpdate?: (nodes: Node[]) => void;
  /** Сохраняет историю перед началом жеста. */ onNodeMoveStart?: (id: string) => void;
  /** Завершает жест и его журналирование. */ onNodeMoveEnd?: (id: string) => void;
  /** Снимает состояние drag без фиксации отменённого жеста. */ onNodeMoveCancel?: (id: string) => void;
}
/** Черновик одной группы с неизменными исходными координатами. */
interface DragDraft {
  /** Область исходного проекта и листа. */ scopeKey: string;
  /** Авторитетный массив до жеста; его замена отменяет локальный черновик. */ sourceNodes: Node[];
  /** Узел, за который перемещают группу. */ anchorId: string;
  /** Исходные координаты группы. */ originals: Map<string, Node['position']>;
  /** Последние координаты, включая ещё не нарисованный кадр. */ positions: Map<string, Node['position']>;
}

/**
 * Рисует узлы и соединения локально не чаще кадра и фиксирует проект только на отпускании.
 * @param options - Узлы, выделение и обработчики фиксации проекта.
 * @returns Узлы предпросмотра и стабильные обработчики жеста.
 */
export function useNodeDragPreview(options: DragPreviewOptions) {
  const latest = useRef(options);
  latest.current = options;
  const draft = useRef<DragDraft | null>(null);
  const frame = useRef<number | null>(null);
  const [positions, setPositions] = useState<Map<string, Node['position']>>(new Map());
  /** Убирает отложенный кадр, чтобы он не восстановил черновик после завершения. */
  const cancelFrame = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);
  useEffect(() => cancelFrame, [cancelFrame]);
  useEffect(() => {
    const current = draft.current;
    if (!current || (current.scopeKey === options.scopeKey && current.sourceNodes === options.nodes)) return;
    cancelFrame(); draft.current = null; setPositions(new Map());
    latest.current.onNodeMoveCancel?.(current.anchorId);
  }, [options.scopeKey, options.nodes, cancelFrame]);
  /** Запоминает только координаты выбранной группы и границу команды отмены. */
  const start = useCallback((id: string) => {
    cancelFrame();
    const current = latest.current;
    const group = current.onNodesUpdate && current.selectedNodeIds?.has(id) ? current.selectedNodeIds : new Set([id]);
    const originals = new Map(current.nodes.filter(node => group.has(node.id)).map(node => [node.id, { ...node.position }]));
    draft.current = { scopeKey: current.scopeKey, sourceNodes: current.nodes, anchorId: id, originals, positions: new Map() };
    current.onNodeMoveStart?.(id);
  }, [cancelFrame]);
  /** Объединяет все события указателя до очередного кадра без изменения проекта. */
  const move = useCallback((id: string, position: Node['position']) => {
    const current = draft.current;
    const anchor = current?.originals.get(id);
    if (!current || current.scopeKey !== latest.current.scopeKey || current.sourceNodes !== latest.current.nodes
      || current.anchorId !== id || !anchor) return;
    const previous = current.positions.get(id) ?? anchor;
    if (previous.x === position.x && previous.y === position.y) return;
    current.positions = new Map(Array.from(current.originals, ([nodeId, original]) => [nodeId, {
      x: original.x + position.x - anchor.x, y: original.y + position.y - anchor.y,
    }]));
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      if (draft.current) setPositions(draft.current.positions);
    });
  }, []);
  /** Фиксирует последнюю позицию из ref, даже когда последний кадр ещё не нарисован. */
  const end = useCallback((id: string) => {
    cancelFrame();
    const current = draft.current;
    draft.current = null;
    if (!current || current.scopeKey !== latest.current.scopeKey || current.sourceNodes !== latest.current.nodes) return;
    if (current?.anchorId === id) {
      const changed = Array.from(current.positions).some(([nodeId, position]) => {
        const original = current.originals.get(nodeId)!;
        return original.x !== position.x || original.y !== position.y;
      });
      if (changed) {
        if (current.positions.size > 1 && latest.current.onNodesUpdate) {
          latest.current.onNodesUpdate(latest.current.nodes.map(node => current.positions.has(node.id)
            ? { ...node, position: current.positions.get(node.id)! } : node));
        } else {
          latest.current.onNodeMove(id, current.positions.get(id)!);
        }
        latest.current.onNodeMoveEnd?.(id);
      } else {
        latest.current.onNodeMoveCancel?.(id);
      }
    }
    setPositions(new Map());
  }, [cancelFrame]);
  /** Удаляет только локальные координаты отменённого жеста. */
  const cancel = useCallback((id: string) => {
    const current = draft.current;
    cancelFrame(); draft.current = null; setPositions(new Map());
    if (current?.scopeKey === latest.current.scopeKey) latest.current.onNodeMoveCancel?.(id);
  }, [cancelFrame]);
  const previewNodes = useMemo(() => positions.size === 0 || draft.current?.scopeKey !== options.scopeKey
    || draft.current?.sourceNodes !== options.nodes ? options.nodes : options.nodes.map(node => {
    const position = positions.get(node.id);
    return position ? { ...node, position } : node;
  }), [options.nodes, options.scopeKey, positions]);
  return { previewNodes, start, move, end, cancel };
}
