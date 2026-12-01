/** @fileoverview Префиксные высоты и ограниченное окно строк журнала без потери полного массива данных. */

/** Минимальная оценка строки учитывает вертикальные отступы и одну строку текста. */
export const TERMINAL_ESTIMATED_HEIGHT = 36;

/**
 * Рассчитывает позиции строк по устойчивым идентификаторам и измеренным высотам.
 * @param lines - Полный массив журнала.
 * @param measured - Измеренные ненулевые высоты.
 * @returns Начальные позиции всех строк и конечная высота списка.
 */
export function terminalOffsets(lines: readonly { /** Идентификатор записи. */ id: string }[], measured: ReadonlyMap<string, number>): number[] {
  const offsets = [0];
  for (const line of lines) offsets.push(offsets[offsets.length - 1] + (measured.get(line.id) ?? TERMINAL_ESTIMATED_HEIGHT));
  return offsets;
}

/** Возвращает первую строку, нижняя граница которой расположена после заданной позиции. */
export function terminalIndexAt(offsets: readonly number[], position: number): number {
  let low = 0, high = offsets.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (offsets[middle + 1] <= position) low = middle + 1;
    else high = middle;
  }
  return Math.min(low, offsets.length - 2);
}

/**
 * Выбирает только видимые строки и небольшой запас вокруг них.
 * @param offsets - Префиксные позиции полного списка.
 * @param top - Положение прокрутки.
 * @param height - Высота области; скрытый терминал использует конечную безопасную оценку.
 * @returns Полуоткрытый диапазон индексов.
 */
export function terminalVisibleRange(offsets: readonly number[], top: number, height: number): { /** Первый индекс. */ start: number; /** Индекс после последнего. */ end: number } {
  if (offsets.length <= 1) return { start: 0, end: 0 };
  const viewport = height > 0 ? height : 600;
  const total = offsets[offsets.length - 1];
  const boundedTop = Math.max(0, Math.min(top, Math.max(0, total - viewport)));
  return { start: terminalIndexAt(offsets, Math.max(0, boundedTop - 240)),
    end: Math.min(offsets.length - 1, terminalIndexAt(offsets, boundedTop + viewport + 240) + 1) };
}
