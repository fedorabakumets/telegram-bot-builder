/**
 * @fileoverview Мемоизированная обёртка одной ноды холста.
 *
 * Назначение — отвязать рендер ноды от каждого кадра зума/пана. Раньше
 * `CanvasContent` на каждый кадр создавал инлайн-колбэки и прокидывал
 * меняющиеся `zoom`/`pan` в каждую `CanvasNode`, из-за чего все ноды
 * (с `box-shadow`/`ring`/превью) ре-рендерились и ре-растеризовались
 * 60 раз в секунду. На масштабе 75%+ площадь растеризации больше, поэтому
 * кадры не укладывались в бюджет и холст мигал.
 *
 * Здесь все пропсы стабильны во время зума (рефы и стабильные колбэки из
 * родителя, плюс булевы-примитивы), а `node.id` биндится в нуль-арные
 * замыкания внутри. `React.memo` пропускает ре-рендер, пока пропсы не
 * изменились по значению — значит во время чистого зума нода не трогается.
 */

import type { PortStartEvent } from './port-start-event';
import { memo, useCallback } from 'react';
import { Node } from '@/types/bot';
import { CanvasNode } from './canvas-node';
import type { HttpStatusBranchAction } from './http-status-branch-action';
import { PortType } from './port-colors';

/**
 * Свойства мемоизированной обёртки ноды.
 *
 * Колбэки принимают `nodeId`/`sheetId` — это позволяет родителю передавать
 * стабильные ссылки (без инлайн-замыканий на каждый рендер), а биндинг
 * `node.id` выполняется здесь.
 */
interface CanvasNodeItemProps {
  /** Узел для отображения */
  node: Node;
  /** Обзорный режим для мелкого масштаба, без тяжёлого содержимого неактивных карточек. */
  overview?: boolean;
  /** Уже прогретое содержимое остаётся смонтированным, но скрытым в визуальном обзоре. */
  retainDetails?: boolean;
  /** Размер настоящей карточки либо отдельная начальная оценка. */
  overviewSize?: { /** Ширина карточки. */ width: number; /** Высота карточки. */ height: number };
  /** Все узлы со всех листов (стабильная ссылка, мемоизируется в родителе) */
  allNodes: Node[];
  /** Выделен ли узел */
  isSelected: boolean;
  /** Узел выделен рамкой (мульти-выделение) — отдельная индиго-подсветка */
  isMultiSelected?: boolean;
  /** Узел является целью активного drag-соединения */
  isConnectionTarget: boolean;
  /** Узел является источником активного drag-соединения */
  isConnectionSource: boolean;
  /** Узел связан с перетаскиваемым узлом */
  isConnectedToDragging: boolean;
  /** Узел подсвечивается из-за hover по линии/узлу */
  isHoveredByConnection: boolean;
  /** Принудительная подсветка (имитация hover из сайдбара) */
  forceHover: boolean;
  /** Ref-зеркало масштаба */
  zoomRef: React.MutableRefObject<number>;
  /** Ref-зеркало смещения холста */
  panRef: React.MutableRefObject<{ x: number; y: number }>;
  /** Список листов для перемещения узла */
  sheets?: Array<{ id: string; name: string }>;
  /** ID проекта */
  projectId?: number;
  /** Выбор узла (id-aware, стабильный) */
  onNodeSelect: (nodeId: string) => void;
  /** Явно открывает свойства узла на текущем устройстве. */
  onNodeEditProperties?: (nodeId: string) => void;
  /** Команда одиночной HTTP-ноды возле выходного порта. */
  onHttpStatusBranch?: HttpStatusBranchAction;
  /** Shift+клик по узлу — переключение в мульти-выделении (id-aware, стабильный) */
  onShiftClick?: (nodeId: string) => void;
  /** Удаление узла (id-aware, стабильный) */
  onNodeDelete: (nodeId: string) => void;
  /** Дублирование узла (id-aware, стабильный) */
  onNodeDuplicate?: (nodeId: string, targetPosition?: { x: number; y: number }) => void;
  /** Дублирование через контекстное меню (id-aware, стабильный) */
  onNodeDuplicateAtPosition?: (nodeId: string) => void;
  /** Перемещение узла (id-aware, стабильный) */
  onNodeMove: (nodeId: string, position: { x: number; y: number }) => void;
  /** Начало перемещения (id-aware, стабильный) */
  onNodeMoveStart?: (nodeId: string) => void;
  /** Конец перемещения (id-aware, стабильный) */
  onNodeMoveEnd?: (nodeId: string) => void;
  /** Отменяет локальный черновик без сохранения проекта. */
  onNodeMoveCancel?: (nodeId: string) => void;
  /** Перемещение узла в другой лист (id-aware, стабильный) */
  onMoveNodeToSheet?: (nodeId: string, sheetId: string) => void;
  /** Установка флага перетаскивания (стабильный) */
  setIsNodeBeingDragged?: (isDragging: boolean) => void;
  /** Изменение размера узла (стабильный) */
  onSizeChange: (nodeId: string, size: { width: number; height: number }) => void;
  /** Начало drag-to-connect от порта (стабильный) */
  onPortMouseDown?: (e: PortStartEvent, nodeId: string, portType: PortType, buttonId?: string, portCenter?: { x: number; y: number }) => void;
  /** Hover по узлу (стабильный) */
  onHover?: (nodeId: string | null) => void;
  /** Монтирование порта кнопки (стабильный) */
  onButtonPortMount?: (nodeId: string, buttonId: string, offset: { x: number; y: number }) => void;
}

/**
 * Мемоизированная обёртка ноды холста.
 *
 * @param props - Свойства обёртки
 * @returns JSX элемент ноды
 */
function CanvasNodeItemComponent({
  node,
  overview,
  retainDetails,
  overviewSize,
  allNodes,
  isSelected,
  isMultiSelected,
  isConnectionTarget,
  isConnectionSource,
  isConnectedToDragging,
  isHoveredByConnection,
  forceHover,
  zoomRef,
  panRef,
  sheets,
  projectId,
  onNodeSelect,
  onNodeEditProperties,
  onHttpStatusBranch,
  onShiftClick,
  onNodeDelete,
  onNodeDuplicate,
  onNodeDuplicateAtPosition,
  onNodeMove,
  onNodeMoveStart,
  onNodeMoveEnd,
  onNodeMoveCancel,
  onMoveNodeToSheet,
  setIsNodeBeingDragged,
  onSizeChange,
  onPortMouseDown,
  onHover,
  onButtonPortMount,
}: CanvasNodeItemProps) {
  /** Стабильная привязка узла не пересоздаёт нативные drag-слушатели на каждом кадре предпросмотра. */
  const handleMove = useCallback((position: Node['position']) => onNodeMove(node.id, position), [node.id, onNodeMove]);
  /** Привязывает измерение к исходному узлу, сохраняя callback при движениях камеры. */
  const handleButtonPortMount = useCallback((buttonId: string, offset: { x: number; y: number }) =>
    onButtonPortMount?.(node.id, buttonId, offset), [node.id, onButtonPortMount]);
  return (
    <CanvasNode
      node={node}
      overview={overview}
      retainDetails={retainDetails}
      overviewSize={overviewSize}
      allNodes={allNodes}
      isSelected={isSelected}
      isMultiSelected={isMultiSelected}
      onClick={() => onNodeSelect(node.id)}
      onHttpStatusBranch={onHttpStatusBranch}
      onEditProperties={onNodeEditProperties ? () => onNodeEditProperties(node.id) : undefined}
      onShiftClick={onShiftClick ? () => onShiftClick(node.id) : undefined}
      onDelete={() => onNodeDelete(node.id)}
      onDuplicate={onNodeDuplicate ? (targetPosition) => onNodeDuplicate(node.id, targetPosition) : undefined}
      onDuplicateAtPosition={onNodeDuplicateAtPosition ? () => onNodeDuplicateAtPosition(node.id) : undefined}
      onMove={handleMove}
      onMoveStart={() => onNodeMoveStart?.(node.id)}
      onMoveEnd={() => onNodeMoveEnd?.(node.id)}
      onMoveCancel={() => onNodeMoveCancel?.(node.id)}
      zoomRef={zoomRef}
      panRef={panRef}
      setIsNodeBeingDragged={setIsNodeBeingDragged}
      onSizeChange={onSizeChange}
      onPortMouseDown={onPortMouseDown}
      isConnectionTarget={isConnectionTarget}
      isConnectionSource={isConnectionSource}
      isConnectedToDragging={isConnectedToDragging}
      isHoveredByConnection={isHoveredByConnection}
      forceHover={forceHover}
      onHover={onHover}
      onButtonPortMount={onButtonPortMount ? handleButtonPortMount : undefined}
      sheets={sheets}
      onMoveToSheet={onMoveNodeToSheet ? (sheetId) => onMoveNodeToSheet(node.id, sheetId) : undefined}
      projectId={projectId}
    />
  );
}

/**
 * Мемоизированная нода. Ре-рендерится только при изменении собственных пропсов
 * (по значению для примитивов и по ссылке для объектов/колбэков). Во время зума
 * все пропсы стабильны, поэтому ре-рендер не происходит.
 */
export const CanvasNodeItem = memo(CanvasNodeItemComponent);
