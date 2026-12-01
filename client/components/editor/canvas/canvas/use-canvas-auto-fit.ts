/** @fileoverview Авто-FIT с ранней облегчённой камерой больших листов и отменой устаревших таймеров. */
import { useEffect, useLayoutEffect, useRef, useCallback, useState, type MutableRefObject } from 'react';
import type { Node } from '@/types/bot';
import { areNodeSizesReady, buildNodesKey } from './canvas-fit-readiness';

/** Настройки одного вызова камеры. */
export interface CanvasFitOptions {
  /** Разрешена ли анимация; стартовый обзор применяется до первого тяжёлого кадра без перехода. */
  animate?: boolean;
}
/** Настройки автоматического вписывания листа. */
interface UseCanvasAutoFitParams {
  /** Область проекта и листа, различающая импортированные графы с одинаковыми ID. */
  scopeKey?: string;
  /** Включено ли автоматическое вписывание. */
  autoFitOnLoad?: boolean;
  /** Запрещено ли двигать камеру при удалённой синхронизации. */
  suppressAutoFit?: boolean;
  /** Принудительный запрос, игнорирующий настройку смены листов. */
  fitTrigger?: number;
  /** Узлы текущего листа. */
  nodes: Node[];
  /** Известные реальные размеры без подмены приблизительными значениями. */
  nodeSizes: Map<string, { /** Ширина узла. */ width: number; /** Высота узла. */ height: number }>;
  /** Последняя команда расчёта камеры с безопасным размером неизвестной карточки. */
  fitToContentRef: MutableRefObject<(options?: CanvasFitOptions) => void>;
}

/**
 * Применяет стартовый FIT большого листа до тяжёлого кадра, сохраняя дальнейшую пользовательскую камеру.
 * @param options - Текущий лист и политика камеры.
 * @returns Готовность стартовой камеры, привязанная к составу конкретного листа.
 */
export function useCanvasAutoFit(options: UseCanvasAutoFitParams): { /** Готова ли начальная камера текущего листа. */ initialViewportReady: boolean } {
  const { autoFitOnLoad, suppressAutoFit, fitTrigger, scopeKey, nodes, nodeSizes, fitToContentRef } = options;
  /** Длина области исключает коллизии разделителей; новый запрос FIT создаёт самостоятельную стартовую камеру. */
  const key = `${scopeKey?.length ?? 0}:${scopeKey ?? ''}:${fitTrigger ?? 0}:${buildNodesKey(nodes)}`;
  const latest = useRef({ key, autoFitOnLoad, suppressAutoFit });
  latest.current = { key, autoFitOnLoad, suppressAutoFit };
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const lastKey = useRef('');
  const first = useRef(true);
  const forced = useRef(false);
  const previousTrigger = useRef(fitTrigger);
  const pendingKey = useRef<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallback = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Отменяет все отложенные команды прежнего листа или прежней политики камеры. */
  const clearTimers = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (fallback.current) clearTimeout(fallback.current);
    debounce.current = null; fallback.current = null; pendingKey.current = null;
  }, []);
  /** Проверяет актуальность команды непосредственно перед изменением камеры. */
  const canFit = useCallback((scope: string) => latest.current.key === scope
    && !!latest.current.autoFitOnLoad && !latest.current.suppressAutoFit, []);
  /** Сохраняет возможность отключить вписывание при смене листа после первой загрузки. */
  const allowSheetFit = useCallback(() => {
    if (first.current || forced.current) return true;
    try { return localStorage.getItem('canvas-auto-fit-sheet') !== 'false'; } catch { return true; }
  }, []);
  /** Планирует одну уточнённую команду и не допускает позднего срабатывания старой области. */
  const scheduleFit = useCallback((scope: string) => {
    clearTimers(); lastKey.current = scope; first.current = false; forced.current = false;
    debounce.current = setTimeout(() => {
      debounce.current = null;
      if (canFit(scope)) fitToContentRef.current();
    }, 180);
  }, [clearTimers, canFit, fitToContentRef]);

  useLayoutEffect(() => {
    clearTimers();
  }, [key, autoFitOnLoad, suppressAutoFit, fitTrigger, clearTimers]);

  useLayoutEffect(() => {
    if (fitTrigger !== previousTrigger.current) {
      previousTrigger.current = fitTrigger;
      if (fitTrigger) { forced.current = true; lastKey.current = ''; }
    }
    if (nodes.length < 80 || !autoFitOnLoad || suppressAutoFit) return;
    if (!allowSheetFit()) { setReadyKey(key); return; }
    if (readyKey === key) return;
    /** Размеры неизвестных карточек оценивает команда FIT, не требуя монтировать весь граф. */
    fitToContentRef.current({ animate: false });
    lastKey.current = key; first.current = false; forced.current = false;
    setReadyKey(key);
  }, [key, nodes.length, autoFitOnLoad, suppressAutoFit, fitTrigger, allowSheetFit, fitToContentRef, readyKey]);

  useEffect(() => {
    if (!autoFitOnLoad || !nodes.length || suppressAutoFit) {
      clearTimers();
      if (suppressAutoFit) { lastKey.current = key; forced.current = false; }
      return;
    }
    /** Поздние измерения после ручного зума не должны возвращать большой лист в стартовый обзор. */
    if (lastKey.current === key) return;
    if (!allowSheetFit()) { lastKey.current = key; return; }
    if (areNodeSizesReady(nodes, nodeSizes)) { scheduleFit(key); return; }
    if (pendingKey.current === key) return;
    pendingKey.current = key;
    fallback.current = setTimeout(() => {
      fallback.current = null; pendingKey.current = null;
      if (canFit(key)) scheduleFit(key);
    }, 700);
  }, [autoFitOnLoad, suppressAutoFit, fitTrigger, key, nodes, nodeSizes, allowSheetFit, canFit, clearTimers, scheduleFit]);
  useEffect(() => clearTimers, [clearTimers]);

  return { initialViewportReady: nodes.length < 80 || !autoFitOnLoad || !!suppressAutoFit || readyKey === key };
}
