/** @fileoverview Ограниченное окно строк переменной высоты с измерением видимых элементов журнала. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { terminalIndexAt, terminalOffsets, terminalVisibleRange } from './terminal-virtual-range';
import { measureTerminalRows } from './terminal-virtual-measure';

/** Запись журнала для вычисления геометрии. */
interface VirtualLine { /** Устойчивый идентификатор. */ id: string; }

/**
 * Ограничивает DOM окна журнала, сохраняя полные данные для поиска и экспорта.
 * @param containerRef - Настоящая область прокрутки.
 * @param lines - Все отфильтрованные строки.
 * @param follow - Следует ли пользователь за концом потока.
 * @param layoutKey - Масштаб, подсветка и формат даты, меняющие переносы строк.
 * @returns Геометрия окна, измеритель строк и прокрутка к произвольному индексу.
 */
export function useTerminalVirtualRows(containerRef: RefObject<HTMLDivElement>, lines: readonly VirtualLine[], follow: boolean, layoutKey: string) {
  const heights = useRef(new Map<string, number>());
  const elements = useRef(new Map<string, HTMLDivElement>());
  const observer = useRef<ResizeObserver | null>(null);
  const [revision, setRevision] = useState(0);
  const [viewport, setViewport] = useState({ top: 0, height: 600, width: 0 });
  const previousLayout = useRef(layoutKey);
  /** Поиск удерживает точную строку при уточнении высот, пока пользователь сам не прокрутит журнал. */
  const targetId = useRef<string | null>(null);
  const programmedTop = useRef<number | null>(null);
  /** Явный возврат к хвосту отличается от ещё не закоммиченной паузы после команды поиска. */
  const previousFollow = useRef(follow);
  /** Считывает только область прокрутки; одинаковая геометрия не запускает повторный рендер. */
  const readViewport = useCallback(() => {
    const element = containerRef.current;
    if (!element || element.clientHeight <= 0) return;
    const next = { top: element.scrollTop, height: element.clientHeight, width: element.clientWidth };
    setViewport(previous => previous.top === next.top && previous.height === next.height && previous.width === next.width ? previous : next);
  }, [containerRef]);
  const offsets = useMemo(() => terminalOffsets(lines, heights.current), [lines, revision]);
  const totalSize = offsets[offsets.length - 1];
  /** Стабильная команда навигации не повторяет поиск при обычном добавлении логов. */
  const geometry = useRef({ offsets, lines });
  geometry.current = { offsets, lines };
  const committed = useRef({ offsets, lines });
  const range = terminalVisibleRange(offsets, viewport.top, viewport.height);

  /** Нулевая высота скрытой вкладки не стирает ранее измеренную строку. */
  const registerRow = useCallback((id: string, element: HTMLDivElement | null) => {
    const previous = elements.current.get(id);
    if (previous && previous !== element) observer.current?.unobserve(previous);
    if (element) { elements.current.set(id, element); observer.current?.observe(element); }
    else elements.current.delete(id);
  }, []);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    readViewport();
    let previousWidth = container.clientWidth;
    const resize = new ResizeObserver(entries => {
      let changed = false;
      if (container.clientWidth > 0 && previousWidth !== container.clientWidth) {
        previousWidth = container.clientWidth; heights.current.clear(); changed = true;
        measureTerminalRows(elements.current, heights.current);
      }
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.lineId;
        if (!id) continue;
        const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
        if (height > 0 && Math.abs((heights.current.get(id) ?? 0) - height) > 0.5) {
          heights.current.set(id, height); changed = true;
        }
      }
      if (changed) setRevision(value => value + 1);
      readViewport();
    });
    observer.current = resize;
    resize.observe(container); elements.current.forEach(element => resize.observe(element));
    return () => { resize.disconnect(); observer.current = null; };
  }, [containerRef, readViewport]);

  useLayoutEffect(() => {
    if (previousLayout.current === layoutKey) return;
    previousLayout.current = layoutKey; heights.current.clear();
    measureTerminalRows(elements.current, heights.current); setRevision(value => value + 1);
  }, [layoutKey]);
  useLayoutEffect(() => {
    const ids = new Set(lines.map(line => line.id));
    heights.current.forEach((_, id) => { if (!ids.has(id)) heights.current.delete(id); });
    const container = containerRef.current;
    if (!container || container.clientHeight <= 0) return;
    const before = committed.current;
    if (follow && !previousFollow.current) targetId.current = null;
    previousFollow.current = follow;
    if (follow && !targetId.current) container.scrollTop = Math.max(0, totalSize - (container.clientHeight || 600));
    else {
      const target = targetId.current ? lines.findIndex(line => line.id === targetId.current) : -1;
      const anchor = terminalIndexAt(before.offsets, viewport.top);
      const index = target >= 0 ? target : lines.findIndex(line => line.id === before.lines[anchor]?.id);
      if (index >= 0 && (target >= 0 || before.offsets !== offsets)) {
        container.scrollTop = Math.max(0, offsets[index] + (target >= 0
          ? -(container.clientHeight || 600) / 2 : viewport.top - before.offsets[anchor]));
      }
    }
    programmedTop.current = container.scrollTop;
    committed.current = { offsets, lines };
    readViewport();
  }, [lines, offsets, totalSize, follow, viewport.height, viewport.width, viewport.top, containerRef, readViewport]);

  /** Находит ещё не смонтированную строку по её префиксной позиции. */
  const scrollToIndex = useCallback((index: number) => {
    const container = containerRef.current;
    if (!container || index < 0 || index >= geometry.current.lines.length) return;
    targetId.current = geometry.current.lines[index].id;
    container.scrollTop = Math.max(0, geometry.current.offsets[index] - (container.clientHeight || 600) / 2);
    programmedTop.current = container.scrollTop;
    readViewport();
  }, [containerRef, readViewport]);
  /** Отличает собственную программную прокрутку от пользовательского ухода с результата поиска. */
  const onScroll = useCallback(() => {
    if (Math.abs((containerRef.current?.scrollTop ?? 0) - (programmedTop.current ?? 0)) > 1) targetId.current = null;
    readViewport();
  }, [containerRef, readViewport]);
  return { start: range.start, end: range.end, offsets, totalSize, registerRow, onScroll, scrollToIndex };
}
