/** @fileoverview Настоящие размеры только актуальных узлов текущего проекта и листа. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CanvasSpatialSize } from './canvas-spatial-types';

/** Измерения одного листа без неограниченного архива ранее посещённых проектов. */
interface Measurements {
  /** Область идентификаторов карточек. */
  scopeKey: string;
  /** Настоящие размеры текущих карточек. */
  sizes: Map<string, CanvasSpatialSize>;
}

/** Удаляет исчезнувшие ID, сохраняя прежнюю ссылку при отсутствии изменений.
 * @param state - Последний набор измерений.
 * @param scopeKey - Текущий проект и лист.
 * @param ids - Актуальные идентификаторы.
 * @returns Измерения текущей области без исторических записей.
 */
function reconcileMeasurements(state: Measurements, scopeKey: string, ids: ReadonlySet<string>): Measurements {
  if (state.scopeKey !== scopeKey) return { scopeKey, sizes: new Map() };
  if ([...state.sizes.keys()].every(id => ids.has(id))) return state;
  return { scopeKey, sizes: new Map([...state.sizes].filter(([id]) => ids.has(id))) };
}

/**
 * Не отдаёт размеры другого листа даже на первом рендере и отвергает его запоздалый observer.
 * @param scopeKey - Проект и лист текущего холста.
 * @param nodes - Актуальные узлы; изменения положения не очищают реальные размеры.
 * @returns Реальный кэш и обработчик измерений текущей области.
 */
export function useScopedNodeMeasurements(scopeKey: string, nodes: readonly { /** ID карточки. */ id: string }[]) {
  const ids = useMemo(() => new Set(nodes.map(node => node.id)), [nodes]);
  const token = useMemo(() => ({ scopeKey }), [scopeKey]);
  const current = useRef({ token, ids });
  current.current = { token, ids };
  const [state, setState] = useState<Measurements>(() => ({ scopeKey, sizes: new Map() }));
  const visible = useMemo(() => reconcileMeasurements(state, scopeKey, ids), [state, scopeKey, ids]);
  /** Очищает сам сохранённый кэш, а не только возвращаемую проекцию. */
  useLayoutEffect(() => {
    setState(previous => reconcileMeasurements(previous, scopeKey, ids));
  }, [scopeKey, ids]);
  /** Принимает только конечные положительные размеры от ещё актуального observer.
   * @param nodeId - Идентификатор измеренной карточки.
   * @param size - Настоящий border-box в координатах холста.
   */
  const handleNodeSizeChange = useCallback((nodeId: string, size: CanvasSpatialSize) => {
    if (current.current.token !== token || !current.current.ids.has(nodeId)
      || !Number.isFinite(size.width) || !Number.isFinite(size.height) || size.width < 1 || size.height < 1) return;
    setState(previous => {
      if (current.current.token !== token || !current.current.ids.has(nodeId)) return previous;
      const clean = reconcileMeasurements(previous, scopeKey, current.current.ids);
      const old = clean.sizes.get(nodeId);
      if (old?.width === size.width && old.height === size.height) return clean;
      const sizes = new Map(clean.sizes);
      sizes.set(nodeId, { width: size.width, height: size.height });
      return { scopeKey, sizes };
    });
  }, [token, scopeKey]);
  return { nodeSizes: visible.sizes, handleNodeSizeChange };
}
