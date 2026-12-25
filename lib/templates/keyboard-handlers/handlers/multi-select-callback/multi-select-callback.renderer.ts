/**
 * @fileoverview Функция рендеринга шаблона multi-select callback обработчика
 * @module templates/handlers/multi-select-callback/multi-select-callback.renderer
 */

import type { MultiSelectCallbackTemplateParams } from './multi-select-callback.params';
import { multiSelectCallbackParamsSchema } from './multi-select-callback.schema';
import { renderPartialTemplate } from '../../../template-renderer';
import { normalizeMultiSelectAdjust } from '../multi-select-layout';

/**
 * Генерация Python кода обработчика multi-select callback с валидацией параметров
 * @param params - Параметры для генерации
 * @returns Сгенерированный Python код
 *
 * @example
 * ```typescript
 * const code = generateMultiSelectCallback({
 *   multiSelectNodes: [
 *     {
 *       id: 'node_123',
 *       shortNodeId: 'abc123',
 *       selectionButtons: [...],
 *       regularButtons: [...],
 *       completeButton: { text: 'Готово', target: 'next' },
 *     },
 *   ],
 *   allNodeIds: ['node_123', 'next'],
 * });
 * ```
 */
export function generateMultiSelectCallback(params: MultiSelectCallbackTemplateParams): string {
  /** Повторный выбор соблюдает тот же предел ширины, что и первое сообщение. */
  const validated = multiSelectCallbackParamsSchema.parse({
    ...params,
    multiSelectNodes: params.multiSelectNodes.map(node => ({
      ...node,
      adjustCode: normalizeMultiSelectAdjust(node.adjustCode, 'inline'),
      keyboardLayoutWidth: Math.min(node.keyboardLayoutWidth ?? 0, 8),
    })),
  });
  /** При совпадении префиксов проверяем сначала более длинный ключ и допустимые значения кнопок. */
  const nodePrefixes = validated.multiSelectNodes.flatMap(node => {
    const values = [...new Set(node.selectionButtons.flatMap(button => [button.value, button.valueTruncated]))];
    return [...new Set([node.id, node.shortNodeId])].map(prefix => ({
      id: node.id, prefix, values: JSON.stringify(values),
    }));
  }).sort((left, right) => right.prefix.length - left.prefix.length);
  return renderPartialTemplate('keyboard-handlers/handlers/multi-select-callback/multi-select-callback.py.jinja2', {
    ...validated, nodePrefixes,
  });
}
