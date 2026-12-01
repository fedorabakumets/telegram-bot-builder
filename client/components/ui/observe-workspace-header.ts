/** @fileoverview Наблюдение за шапкой без повторных измерений из-за её собственной смены высоты. */

/**
 * Измеряет адаптивную шапку при смене ширины и содержимого, исключая измерительные копии.
 * @param header - Контейнер адаптивной строки.
 * @param contents - Элементы, текст и состав которых определяют требуемую ширину.
 * @param measure - Пересчёт видимых подписей и расположения элементов.
 * @returns Отключение наблюдателей и ожидающего кадра.
 */
export function observeWorkspaceHeader(header: HTMLElement, contents: HTMLElement[], measure: () => void): () => void {
  let frame = 0;
  let width: number | undefined;
  let disposed = false;
  /** Объединяет несколько причин в один пересчёт следующего кадра. */
  const schedule = () => {
    if (disposed || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; measure(); });
  };
  const resize = new ResizeObserver(entries => {
    const entry = entries.find(item => item.target === header);
    if (!entry || entry.contentRect.width === width) return;
    width = entry.contentRect.width;
    schedule();
  });
  const mutation = new MutationObserver(records => {
    /** Вставка и удаление пробной копии не являются изменением пользовательского содержимого. */
    const relevant = records.some(record => record.type !== 'childList'
      || [...record.addedNodes, ...record.removedNodes].some(node =>
        !(node instanceof HTMLElement && node.hasAttribute('data-workspace-measurement'))));
    if (relevant) schedule();
  });
  resize.observe(header);
  for (const content of contents) mutation.observe(content, { subtree: true, childList: true, characterData: true });
  measure();
  void document.fonts?.ready.then(schedule);
  return () => {
    disposed = true;
    resize.disconnect();
    mutation.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
