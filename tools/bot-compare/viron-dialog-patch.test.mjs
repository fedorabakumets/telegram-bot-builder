/** @fileoverview Проверяет доступный маршрут VIRON на настоящем обработчике диалога. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { patchVironDialog } from './viron-dialog-patch.mjs';

/**
 * Создаёт проект с актуальным снимком кода опроса.
 * @returns Минимальные данные проекта для применения патча.
 */
function fixture() {
  return { nodes: [{ id: 'bot-code-all-exchangers', data: {
    code: readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8'),
  } }] };
}

/** Патч не изменяет исходные данные и повторно не меняет исправленный сценарий. */
test('выбор провайдера VIRON изолирован и идемпотентен', () => {
  const original = fixture();
  const result = patchVironDialog(original);
  assert.deepEqual(result.changed, ['bot-code-all-exchangers']);
  assert.ok(original.nodes[0].data.code.includes("'ручные реквизиты'"));
  assert.deepEqual(patchVironDialog(result.data), { data: result.data, changed: [] });
  assert.equal(result.data.nodes[0].data.code.split('\n').filter((line, index) =>
    line !== original.nodes[0].data.code.split('\n')[index]).length, 1);
});

/** Реальные шаги диалога должны обойти запрещённый ручной способ и прочитать новую цену. */
test('новые ответы VIRON ведут через провайдера 1 и СБП к цене 7530', () => {
  const code = patchVironDialog(fixture()).data.nodes[0].data.code;
  const harness = `# Русская проверка реального обработчика без запросов Telegram.
import ast, asyncio, logging, re, time as _time
from types import SimpleNamespace as S
source = ${JSON.stringify(code)}
tree = ast.parse(source)
names = {'_comparison_messages', '_bt', '_int', '_hit', '_say', '_tap', '_cap', '_scan', '_walk_poll'}
selected = [node for node in tree.body if
    isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in names or
    isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id in ('_CFG', '_PAY', '_FR') for target in node.targets)]
exec(compile(ast.Module(body=selected, type_ignores=[]), '<обработчик>', 'exec'))
entity = '@popol_ni_bot'
_comparison_cache = {entity: {}}
_amt, _W, _ns = '0.0011', 'кошелёк-проверки', {}
clicks, sent = [], []
sequence = 0
def publish(text, buttons=()):
    # Каждая публикация моделирует новое событие ответа, а не старую историю.
    global sequence
    sequence += 1
    rows = [[Button(label)] for label in buttons]
    message = S(id=sequence, out=False, text=text, buttons=rows, _comparison_received_at=sequence)
    _comparison_cache[entity] = {sequence: message}
class Button:
    def __init__(self, text): self.text, self.data = text, b'callback'
    async def click(self):
        clicks.append(self.text)
        if 'Ручные' in self.text: raise AssertionError('Ручные реквизиты требуют шесть сделок')
        if self.text == '💎 Купить': publish('Выберите валюту', ['Bitcoin (BTC)'])
        elif self.text == 'Bitcoin (BTC)': publish('Введите сумму BTC')
        elif self.text == 'Провайдер 1 (комиссия 28%)': publish('Выберите способ оплаты', ['🏦 СБП'])
        elif self.text == '🏦 СБП': publish('Вы получите: 0.0011 BTC\\nК оплате: 7 530 ₽', ['✅ Подтвердить'])
        else: raise AssertionError('Непредусмотренный клик: ' + self.text)
class Client:
    async def send_message(self, peer, text):
        sent.append(text)
        if text == '/start': publish('Выберите действие', ['💎 Купить'])
        elif text == _amt: publish('Введите адрес кошелька')
        elif text == _W: publish('Выберите провайдера платежей', ['🤝 Ручные реквизиты (22%)', '🍁 Провайдер 0 (30%)', 'Провайдер 1 (комиссия 28%)'])
        else: raise AssertionError('Непредусмотренное сообщение')
        return S(id=sequence)
client = Client()
async def no_wait(delay): pass
async def main():
    asyncio.sleep = no_wait
    value = await _walk_poll('viron', _CFG['viron'], {})
    assert value == 7530, value
    assert clicks == ['💎 Купить', 'Bitcoin (BTC)', 'Провайдер 1 (комиссия 28%)', '🏦 СБП'], clicks
    assert sent == ['/start', '0.0011', _W], sent
asyncio.run(main())`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
});
