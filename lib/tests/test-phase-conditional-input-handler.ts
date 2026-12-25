/** @fileoverview Проверка форматирования и компиляции обработчика условного ввода на Windows и Linux. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { generateConditionalInputHandler } from '../templates/conditional-input-handler/conditional-input-handler.renderer';
import {
  validParamsMinimal, validParamsWithNodes, validParamsWithInput, validParamsWithSkipButtons,
} from '../templates/conditional-input-handler/conditional-input-handler.fixture';

for (const [name, params] of Object.entries({
  'пустой граф': validParamsMinimal, 'переходы': validParamsWithNodes,
  'ввод': validParamsWithInput, 'пропуск': validParamsWithSkipButtons,
})) {
  test('Условный ввод, ' + name, () => {
    const code = generateConditionalInputHandler(params);
    assert.ok(!/\r|\n{3}|^[ \t]+$/m.test(code), 'В блоке остались пустые строки или возврат каретки');
    assert.match(code, /waiting_for_conditional_input/);
    execFileSync(process.env.RUNNER_PYTHON || 'python', [
      '-X', 'utf8', '-c', `import sys, asyncio, logging
from types import SimpleNamespace
from unittest.mock import AsyncMock
user_id = 1
user_data = {1: {'waiting_for_conditional_input': {'input_variable': 'city'}}}
message = SimpleNamespace(text='Тула')
get_moscow_time = lambda: None
update_user_data_in_db = AsyncMock(return_value=True)
exec(compile(sys.stdin.read(), '<conditional>', 'exec'))
asyncio.run(handle())
assert user_data[1] == {'city': 'Тула'}
update_user_data_in_db.assert_awaited_once_with(1, 'city', 'Тула')`,
    ], { input: 'async def handle():\n' + code });
  });
}
