/** @fileoverview Типы временного соединения и совместимого начала мышью или касанием. */
import type { RefObject } from 'react';
import type { Node } from '@/types/bot';
import type { PortType } from '../canvas-node/port-colors';
import type { PortStartEvent } from '../canvas-node/port-start-event';

/** Временная линия до подтверждения целевого узла. */
export interface DraftConnection {
  /** Идентификатор исходного узла. */
  fromNodeId: string;
  /** Тип исходящего порта. */
  portType: PortType;
  /** Идентификатор кнопки, если соединение принадлежит кнопке. */
  buttonId?: string;
  /** Начальная горизонтальная координата холста. */
  startX: number;
  /** Начальная вертикальная координата холста. */
  startY: number;
  /** Текущая горизонтальная координата холста. */
  currentX: number;
  /** Текущая вертикальная координата холста. */
  currentY: number;
}
/** Параметры подтверждённой пользователем связи. */
export interface ConnectionCompletion {
  /** Идентификатор исходного узла. */
  sourceNodeId: string;
  /** Идентификатор целевого узла. */
  targetNodeId: string;
  /** Тип порта, создающего связь. */
  portType: PortType;
  /** Идентификатор кнопки, если он задан. */
  buttonId?: string;
}
/** Исходные данные и граница жизненного цикла жеста. */
export interface UseConnectionDragParams {
  /** Узлы текущего листа. */
  nodes: Node[];
  /** Масштаб холста в процентах. */
  zoom: number;
  /** Смещение камеры. */
  pan: { /** Горизонтальное смещение. */ x: number; /** Вертикальное смещение. */ y: number };
  /** Живой масштаб до отложенного React-коммита камеры. */
  zoomRef?: { /** Текущее значение масштаба. */ current: number };
  /** Живое смещение до отложенного React-коммита камеры. */
  panRef?: { /** Текущее значение смещения. */ current: { /** Координата X. */ x: number; /** Координата Y. */ y: number } };
  /** Контейнер холста. */
  canvasRef: RefObject<HTMLDivElement>;
  /** Фактические размеры узлов. */
  nodeSizes: Map<string, { /** Ширина узла. */ width: number; /** Высота узла. */ height: number }>;
  /** Подтверждает ровно одну связь при завершении над целевым узлом. */
  onConnectionComplete: (params: ConnectionCompletion) => void;
  /** Ключ проекта и листа для отмены жеста при смене рабочей области. */
  scopeKey?: string | number;
}
/** Состояние и совместимый обработчик исходящего порта. */
export interface UseConnectionDragResult {
  /** Временная линия либо отсутствие жеста. */
  draftConnection: DraftConnection | null;
  /** Идентификатор целевого узла под указателем. */
  hoveredTargetNodeId: string | null;
  /** Начинает связь мышью либо одним активным касанием. */
  handlePortMouseDown: (event: PortStartEvent, nodeId: string, portType: PortType,
    buttonId?: string, portCenter?: { /** Экранная горизонтальная координата. */ x: number; /** Экранная вертикальная координата. */ y: number }) => void;
}
