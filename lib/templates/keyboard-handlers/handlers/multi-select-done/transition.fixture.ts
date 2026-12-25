/**
 * @fileoverview Генерация цепочки двух узлов множественного выбора с переходом по «Готово».
 */
import assert from 'node:assert/strict';
import { botDataSchema } from '../../../../../shared/schema/tables/bot-sheets';
import { generatePythonCode } from '../../../../bot-generator';
import type { MultiSelectDoneTemplateParams } from './multi-select-done.params';

/**
 * Проверяет вызов обработчика назначения и выделяет его код из готового бота.
 * @param params - Пара исходного и целевого узлов
 * @returns Код бота и обработчика целевого узла
 */
export function generateTransition(params: MultiSelectDoneTemplateParams) {
  const { id, variableName, continueButtonTarget, targetNode } = params.multiSelectNodes[0];
  assert.ok(targetNode);
  const bot = botDataSchema.parse({
    nodes: [
      {
        id, type: 'message', position: { x: 0, y: 0 },
        data: { ...targetNode.data, keyboardType: 'inline', multiSelectVariable: variableName, continueButtonTarget },
      },
      { ...targetNode, position: { x: 0, y: 100 } },
    ],
  });
  const code = generatePythonCode(bot, { userDatabaseEnabled: true });
  const done = code.split('async def handle_multi_select_done(')[1].split('\nasync def ')[0];
  assert.ok(done.includes(`await handle_callback_${targetNode.id}(callback_query, state=state)`));
  const target = code.split(`async def handle_callback_${targetNode.id}(`)[1].split('\nasync def ')[0];
  return { code, target };
}
