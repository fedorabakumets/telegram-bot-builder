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
  /** Только уже настроенная камера того же листа и ручного запроса может поглотить remote-состав. */
  const readyOwner = useRef<{ /** Область проекта и листа. */ scope?: string;
    /** Последний явный запрос FIT. */ trigger?: number } | null>(null);
  const lastKey = useRef('');
  const first = useRef(true);
  const forced = useRef(false);
  const previousTrigger = useRef(fitTrigger);
  /** Непрерывная область камеры меняется даже при посещении малого листа без завершённого FIT. */
  const previousScope = useRef(scopeKey);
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
      if (canFit(scope)) {
        fitToContentRef.current();
        /** Владение готовой камерой фиксируется после реального малого FIT, а не при постановке таймера. */
        readyOwner.current = { scope: scopeKey, trigger: fitTrigger };
      }
    }, 180);
  }, [clearTimers, canFit, fitToContentRef, scopeKey, fitTrigger]);

  useLayoutEffect(() => {
    /** Возврат на прежний ID листа после другой области не переиспользует старую готовность камеры. */
    if (previousScope.current !== scopeKey || previousTrigger.current !== fitTrigger) {
      previousScope.current = scopeKey;
      readyOwner.current = null;
      /** Сброс готовности не добавляет зависимость, которая отменила бы таймер нового малого листа. */
      setReadyKey(null);
    }
    clearTimers();
  }, [key, scopeKey, autoFitOnLoad, suppressAutoFit, fitTrigger, clearTimers]);

  useLayoutEffect(() => {
    if (fitTrigger !== previousTrigger.current) {
      previousTrigger.current = fitTrigger;
      if (fitTrigger) { forced.current = true; lastKey.current = ''; }
    }
    if (nodes.length < 80 || !autoFitOnLoad) return;
    if (suppressAutoFit) {
      /** Входящий состав не планирует поздний FIT пользовательской камеры; первая загрузка остаётся ожидающей. */
      if (readyOwner.current && readyOwner.current.scope === scopeKey && readyOwner.current.trigger === fitTrigger) {
        lastKey.current = key;
        if (readyKey !== key) setReadyKey(key);
      }
      return;
    }
    if (!allowSheetFit()) { readyOwner.current = { scope: scopeKey, trigger: fitTrigger }; setReadyKey(key); return; }
    if (readyKey === key && readyOwner.current) return;
    /** Размеры неизвестных карточек оценивает команда FIT, не требуя монтировать весь граф. */
    fitToContentRef.current({ animate: false });
    lastKey.current = key; first.current = false; forced.current = false;
    readyOwner.current = { scope: scopeKey, trigger: fitTrigger };
    setReadyKey(key);
  }, [key, scopeKey, nodes.length, autoFitOnLoad, suppressAutoFit, fitTrigger, allowSheetFit, fitToContentRef, readyKey]);

  useEffect(() => {
    if (!autoFitOnLoad || !nodes.length || suppressAutoFit) {
      clearTimers();
      if (suppressAutoFit) { lastKey.current = key; forced.current = false; }
      return;
    }
    /** Поздние измерения после ручного зума не должны возвращать большой лист в стартовый обзор. */
    if (lastKey.current === key) return;
    if (!allowSheetFit()) {
      /** Отключённый FIT нового листа также является завершённой пользовательской политикой камеры. */
      lastKey.current = key; readyOwner.current = { scope: scopeKey, trigger: fitTrigger }; return;
    }
    if (areNodeSizesReady(nodes, nodeSizes)) { scheduleFit(key); return; }
    if (pendingKey.current === key) return;
    pendingKey.current = key;
    fallback.current = setTimeout(() => {
      fallback.current = null; pendingKey.current = null;
      if (canFit(key)) scheduleFit(key);
    }, 700);
  }, [autoFitOnLoad, suppressAutoFit, fitTrigger, scopeKey, key, nodes, nodeSizes, allowSheetFit, canFit, clearTimers, scheduleFit]);
  useEffect(() => clearTimers, [clearTimers]);

  return { initialViewportReady: nodes.length < 80 || !autoFitOnLoad || !!suppressAutoFit || readyKey === key };
}
