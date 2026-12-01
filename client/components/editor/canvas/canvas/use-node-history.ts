/** @fileoverview История снимков до действия с корректной отменой, повтором и областью проекта/листа. */
import { useCallback, useRef, useState } from 'react';
import type { Node } from '@shared/schema';

/** Изолированный снимок и исходный массив для отсечения повторного начала той же команды. */
interface Snapshot {
  /** Узлы до команды, независимо от последующих изменений. */
  nodes: Node[];
  /** Исходная неизменяемая ссылка на массив. */
  source: Node[];
}
/** История одной рабочей области. */
interface History {
  /** Проект и лист, которым принадлежат команды. */
  scope: string;
  /** Состояния перед выполненными командами. */
  past: Snapshot[];
  /** Состояния, доступные для повторения. */
  future: Snapshot[];
  /** Начало жеста до первого фактического изменения узлов. */
  pending?: Snapshot;
}
/**
 * Копирует снимок без двойного преобразования большого массива в JSON и обратно.
 * @param nodes - Текущие узлы.
 * @returns Изолированные данные и исходная ссылка.
 */
function snapshot(nodes: Node[]): Snapshot { return { nodes: structuredClone(nodes), source: nodes }; }

/**
 * Сохраняет состояние до команды; текущее состояние для redo захватывает непосредственно при undo.
 * @param nodes - Актуальные узлы редактора.
 * @param restore - Устанавливает узлы при отмене или повторении.
 * @param scope - Уникальная область проекта и листа.
 * @returns Совместимые команды истории и доступность переходов.
 */
export function useNodeHistory(nodes: Node[], restore: (nodes: Node[]) => void, scope = 'default') {
  const historyRef = useRef<History>({ scope, past: [], future: [] });
  if (historyRef.current.scope !== scope) historyRef.current = { scope, past: [], future: [] };
  const history = historyRef.current;
  /** Нажатие или отмена жеста без перемещения сохраняют прежнюю ветку повторения. */
  if (history.pending && history.pending.source !== nodes) {
    history.past.push(history.pending);
    if (history.past.length > 50) history.past.shift();
    history.pending = undefined;
    history.future = [];
  }
  const currentRef = useRef({ nodes, restore });
  currentRef.current = { nodes, restore };
  const [, refresh] = useState(0);

  /** Запоминает начало команды; в стек она попадёт только после фактического изменения узлов. */
  const saveToHistory = useCallback(() => {
    const history = historyRef.current;
    const current = currentRef.current.nodes;
    if (history.pending?.source === current) return;
    history.pending = snapshot(current);
  }, []);
  /** Отбрасывает начало отменённого жеста, не затрагивая выполненные команды и redo. */
  const cancelHistorySnapshot = useCallback(() => { historyRef.current.pending = undefined; }, []);

  /**
   * Переносит снимки между ограниченными стеками без таймеров подавления следующей команды.
   * @param redo - Направление повторения вместо отмены.
   * @param steps - Число команд.
   */
  const move = useCallback((redo: boolean, steps: number) => {
    const history = historyRef.current;
    history.pending = undefined;
    const source = redo ? history.future : history.past;
    const target = redo ? history.past : history.future;
    let current = currentRef.current.nodes;
    let changed = false;
    const count = Number.isFinite(steps) ? Math.min(50, Math.max(0, Math.floor(steps))) : 0;
    for (let step = 0; step < count; step++) {
      /** Начало команды без фактического изменения не является отдельной отменой. */
      while (source[source.length - 1]?.source === current) source.pop();
      const previous = source.pop();
      if (!previous) break;
      target.push(snapshot(current));
      if (target.length > 50) target.shift();
      current = previous.nodes;
      changed = true;
    }
    if (!changed) return;
    currentRef.current.nodes = current;
    currentRef.current.restore(current);
    refresh(version => version + 1);
  }, []);
  /** Отменяет ближайшую выполненную команду. */
  const undo = useCallback(() => move(false, 1), [move]);
  /** Повторяет ближайшую отменённую команду. */
  const redo = useCallback(() => move(true, 1), [move]);
  /** Отменяет заданное число команд одним обновлением узлов. */
  const undoSteps = useCallback((steps: number) => move(false, steps), [move]);
  return { saveToHistory, cancelHistorySnapshot, undo, redo, undoSteps,
    canUndo: historyRef.current.past.some(item => item.source !== nodes),
    canRedo: historyRef.current.future.length > 0 };
}
