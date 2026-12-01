/** @fileoverview Общий наблюдатель геометрии портов одного узла после загрузки медиа и изменения раскладки. */

/** Измеряет порт, возвращая отложенное уведомление только при изменении координат. */
type MeasurePort = () => (() => void) | undefined;
/** Наблюдатели привязаны к DOM и удаляются после отключения последнего порта. */
const nodes = new WeakMap<HTMLElement, { ports: Set<MeasurePort>; observer: ResizeObserver }>();

/**
 * Подписывает порт на изменение размеров узла; сначала читает все координаты, затем уведомляет React.
 * @param node - Внутренний элемент карточки без преобразования камеры.
 * @param measure - Чтение актуальной позиции порта.
 * @param port - Сам порт: его16→0→16 при скрытии preview наблюдается даже при неизменном размере карточки.
 * @returns Освобождение подписки и наблюдателя последнего порта.
 */
export function observePortLayout(node: HTMLElement, measure: MeasurePort, port?: HTMLElement): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  let entry = nodes.get(node);
  if (!entry) {
    const ports = new Set<MeasurePort>();
    const observer = new ResizeObserver(() => {
      // Скрытая удерживаемая карточка не имеет layout: сохраняем последние реальные координаты.
      if (node.offsetWidth < 1 || node.offsetHeight < 1) return;
      const notifications = [...ports].map(read => read());
      notifications.forEach(notify => notify?.());
    });
    entry = { ports, observer };
    nodes.set(node, entry);
    observer.observe(node);
  }
  entry.ports.add(measure);
  if (port && port !== node) entry.observer.observe(port);
  const subscription = entry;
  return () => {
    subscription.ports.delete(measure);
    /** Удалённый preview не удерживается наблюдателем остальных портов той же карточки. */
    if (port && port !== node) subscription.observer.unobserve(port);
    if (!subscription.ports.size) {
      subscription.observer.disconnect();
      nodes.delete(node);
    }
  };
}
