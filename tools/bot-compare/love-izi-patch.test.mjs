/** @fileoverview Проверяет котировки Love из кнопок и изоляцию двух обменников. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loveFlowCode, patchLoveAndIzi } from './love-izi-patch.mjs';

/**
 * Проверяет обработчик Love на новых экранах, отличая рыночный эквивалент от цены СБП.
 * @param mode - Успешный ответ, молчание или неверный объём BTC.
 * @returns Ничего; нарушение протокола приводит к ошибке проверки.
 */
function simulate(mode) {
  const base = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8');
  const harness = `import asyncio, ast, logging, re, time
from types import SimpleNamespace as S
tree = ast.parse(${JSON.stringify(base)})
names = {'_comparison_messages','_bt','_int','_hit','_say','_tap','_find'}
exec(compile(ast.Module(body=[node for node in tree.body if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef)) and node.name in names],type_ignores=[]),'<исходные обработчики>','exec'))
exec(${JSON.stringify(loveFlowCode)})
mode = '${mode}'
_amt, _ns, _comparison_cache = '0.0011', {}, {}
sent, clicks = [], []
tick = 0
def now():
    global tick
    tick += .2
    return tick
_time = S(time=now)
original_sleep = asyncio.sleep
async def no_wait(delay): await original_sleep(0)
asyncio.sleep = no_wait
def publish(text, buttons):
    message = S(id=len(sent)+len(clicks),out=False,text=text,buttons=[[Button(label)] for label in buttons],_comparison_received_at=now())
    _comparison_cache['@LoveExchangeBtc_bot'] = {message.id:message}
class Button:
    def __init__(self,text): self.text,self.data=text,b'callback'
    async def click(self):
        clicks.append(self.text)
        assert self.text == '👉Купить ВТС👈', 'Не нажимаем оплату'
        publish('Укажите сумму в ₽ или в BTC.',[])
class Client:
    async def send_message(self,entity,text):
        assert entity == '@LoveExchangeBtc_bot'
        sent.append(text)
        if mode == 'silent': return S(id=len(sent))
        if text == '/start': publish('Добро пожаловать',['👉Купить ВТС👈'])
        elif text == _amt: publish('Вы ввели: '+('0.00044' if mode=='wrong' else _amt)+' BTC\\nЭквивалент: 5426.53 ₽', ['🔄СБП 7868₽','🅰️ Альфа 7488₽'])
        else: raise AssertionError(text)
        return S(id=len(sent))
client = Client()
value = asyncio.run(_love())
if mode == 'success':
    assert value == 7868, value
    assert sent == ['/start','0.0011'] and clicks == ['👉Купить ВТС👈']
else:
    assert value == 0
    assert not re.search(r'\\d',_ns['love_skip_reason'])
`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
}

/** Цена берётся из СБП, а не из рыночного эквивалента или более дешёвой другой кнопки. */
test('Love возвращает цену СБП без нажатия оплаты', () => simulate('success'));
/** Нет ответа — нет подстановки прежней цены. */
test('молчание Love не создаёт котировку', () => simulate('silent'));
/** Другой объём BTC не является текущим предложением. */
test('несовпадающий объём BTC отклоняется', () => simulate('wrong'));
/** Проверяем выбор двух обработчиков и две строки вывода при сохранении остальных. */
test('патч включает только iZi и актуальный Love, сохраняя прежние обработчики', () => {
  const source = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8')
    + "\n# Временная изоляция iZi Ex: тест\n_bots = [(key, name) for key, name in _bots if key == 'izi']\nasync def _izi(): pass\n_fns = {'izi': _izi}\n";
  const data = { nodes: [
    { id: 'bot-code-all-exchangers', data: { code: source } },
    { id: 'bot-setv-init', data: { assignments: [{ variable: 'compare_title', value: '' }] } },
    { id: 'bot-setv-calc-btc', data: { assignments: [{ variable: 'love_payment_label', falseValue: '' }] } },
    { id: 'bot-setv-format-btc', data: { assignments: [{ id: 'izi_only_output', value: '[{"name":"iZi Ex"}]' }] } },
    { id: 'msg-compare-hub', data: {} },
    { id: 'kb-compare-hub', data: { buttons: [{ id: 'btn-hub-bots' }] } },
    { id: 'bot-msg-choose-currency', data: { messageText: 'Тестовый опрос только iZi Ex.' } },
  ] };
  const result = patchLoveAndIzi(data);
  assert.ok(result.data.nodes[0].data.code.includes("if key in ('izi', 'love')"));
  assert.ok(!result.data.nodes[0].data.code.includes('@Exchange_Love_Bot'));
  assert.ok(result.data.nodes[0].data.code.includes('async def _lucky():'));
  assert.deepEqual(JSON.parse(result.data.nodes[3].data.assignments[0].value).map(item => item.name), ['iZi Ex','Love Exchange']);
  assert.deepEqual(patchLoveAndIzi(result.data).changed, []);
  assert.ok(data.nodes[0].data.code.includes('@Exchange_Love_Bot'));
});
