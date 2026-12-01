/** @fileoverview Точные layout-координаты порта без чтения экранной геометрии и влияния камеры. */
/**
 * Возвращает правый край/центр OutputPort относительно border-box обёртки узла.
 * CSS-инвариант порта: translateY(-50%), поэтому высота/2 центра и сдвиг −высота/2 сокращаются.
 * offsetLeft/Top отсчитываются от padding origin offsetParent: его границу добавляем отдельно.
 * @param port - Выходной порт с фиксированным translateY(-50%).
 * @param node - Внутренняя карточка, чей offsetParent является обёрткой узла.
 * @returns Координаты в системе layout, не зависящие от pan/zoom и hover масштаба.
 */
export function readOutputPortLayout(port: HTMLElement, node: HTMLElement): { /** Координата X. */ x: number; /** Координата Y. */ y: number } {
  let x = port.offsetLeft + port.offsetWidth;
  let y = port.offsetTop;
  for (let parent = port.offsetParent as HTMLElement | null; parent && parent !== node;
    parent = parent.offsetParent as HTMLElement | null) {
    x += parent.offsetLeft + parent.clientLeft;
    y += parent.offsetTop + parent.clientTop;
  }
  x += node.offsetLeft + node.clientLeft;
  y += node.offsetTop + node.clientTop;
  const wrapper = node.offsetParent as HTMLElement | null;
  x += wrapper?.clientLeft ?? 0;
  y += wrapper?.clientTop ?? 0;
  return { x, y };
}
