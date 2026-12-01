/** @fileoverview Пакетное измерение ограниченного окна строк после изменения переносов текста. */

/**
 * Перечитывает все смонтированные строки, включая строки без собственного события ResizeObserver.
 * @param elements - Ограниченный набор DOM текущего окна.
 * @param heights - Кеш ненулевых высот строк.
 * @returns Изменился ли кеш измерений.
 */
export function measureTerminalRows(elements: ReadonlyMap<string, HTMLDivElement>, heights: Map<string, number>): boolean {
  let changed = false;
  for (const [id, element] of elements) {
    const height = element.getBoundingClientRect().height;
    if (height > 0 && Math.abs((heights.get(id) ?? 0) - height) > 0.5) {
      heights.set(id, height); changed = true;
    }
  }
  return changed;
}
