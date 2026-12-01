/** @fileoverview Однозначная идентичность порта внутри конкретного узла. */
/**
 * Различает одноимённые кнопки разных клавиатур без коллизий разделителей.
 * @param nodeId - Исходный узел.
 * @param buttonId - Порт кнопки либо ветви.
 * @returns Ключ локальной геометрии.
 */
export function buttonPortKey(nodeId: string, buttonId: string): string {
  return JSON.stringify([nodeId, buttonId]);
}
