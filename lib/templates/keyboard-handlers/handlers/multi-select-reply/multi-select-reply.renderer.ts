/**
 * @fileoverview Функция рендеринга шаблона multi-select reply обработчика
 * @module templates/handlers/multi-select-reply/multi-select-reply.renderer
 */

import type { MultiSelectReplyTemplateParams } from './multi-select-reply.params';
import { multiSelectReplyParamsSchema } from './multi-select-reply.schema';
import { renderPartialTemplate } from '../../../template-renderer';
import { normalizeMultiSelectAdjust } from '../multi-select-layout';

/**
 * Генерация Python кода обработчика multi-select reply с валидацией параметров
 * @param params - Параметры для генерации
 * @returns Сгенерированный Python код
 *
 * @example
 * ```typescript
 * const code = generateMultiSelectReply({
 *   multiSelectNodes: [
 *     {
 *       id: 'node_123',
 *       variableName: 'user_interests',
 *       selectionButtons: [...],
 *       regularButtons: [...],
 *       gotoButtons: [...],
 *       completeButton: { text: 'Готово' },
 *     },
 *   ],
 *   allNodes: [...],
 *   allNodeIds: ['node_123'],
 * });
 * ```
 */
export function generateMultiSelectReply(params: MultiSelectReplyTemplateParams): string {
  /** Повторный выбор соблюдает тот же предел ширины, что и первое сообщение. */
  const validated = multiSelectReplyParamsSchema.parse({
    ...params,
    multiSelectNodes: params.multiSelectNodes.map(node => ({
      ...node,
      adjustCode: normalizeMultiSelectAdjust(node.adjustCode, 'reply'),
      keyboardLayoutWidth: Math.min(node.keyboardLayoutWidth ?? 0, 12),
    })),
  });
  return renderPartialTemplate('keyboard-handlers/handlers/multi-select-reply/multi-select-reply.py.jinja2', validated);
}
