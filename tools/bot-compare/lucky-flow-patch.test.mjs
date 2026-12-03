/** @fileoverview Проверяет Lucky на реальных меню и отсутствии ответа без обращения к Telegram. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { luckyFlowCode, patchLuckyFlow } from './lucky-flow-patch.mjs';

/**
 * Проигрывает последовательность экранов Lucky и проверяет допустимые действия.
 * @param scenario - Успешный обход, молчание или отсутствие поддерживаемой оплаты.
 * @returns Ничего; ошибки протокола прерывают тест.
 */
function simulate(scenario) {
  const harness = `import asyncio, re
from types import SimpleNamespace as S
source = ${JSON.stringify(luckyFlowCode)}
scenario = '${scenario}'
def message(text='', buttons=()): return S(text=text, buttons=buttons)
screens = [message(buttons=['💎 Купить 💎']), message('Выберите криптовалюту для покупки', ['Купить BTC','Купить USDT']),
           message('Выберите метод оплаты для покупки BTC:', ['Сим-карта (30%)','СБП Трансгран (15%)','Альфа (15%)']),
           message('Выберите способ ввода суммы:', ['В рублях (к отправке)','В токенах (к получению)']),
           message('Введите сумму в токенах (к получению):'), message('Введите адрес кошелька:'),
           message('🍀 Подтверждение заказа:\\n🍀 Сумма: 5153 RUB\\n🍀 Комиссия сервиса: 15%\\n🍀 Итого: 5153 RUB', ['Подтвердить','Отменить'])]
if scenario == 'silent': screens=[]
if scenario == 'unsupported': screens=screens[:3]; screens[-1].buttons=['Сим-карта (30%)']
if scenario == 'no_amount_prompt': screens=screens[:4]
if scenario == 'no_wallet_prompt': screens=screens[:5]
sent=[]
clicks=[]
state={}
async def say(entity, value): sent.append(value); return len(sent)
async def find(entity, predicate, timeout):
    if not screens: return None
    current=screens.pop(0)
    assert predicate(current), (current.text,current.buttons)
    return current
async def tap(current, needle):
    selected=next((label for label in current.buttons if needle in label.lower()), None)
    assert selected, (current.buttons,needle)
    clicks.append(selected)
    return selected
scope={'_ns':state,'_amt':'0.001','_W':'КошелёкДляТеста','_say':say,'_find':find,'_tap':tap,
       '_bt':lambda m: ' | '.join(m.buttons),'_int':lambda value:int(re.sub(r'\\D','',value)),
       're':re,'logging':S(warning=lambda *args:None)}
exec(source,scope)
result=asyncio.run(scope['_lucky']())
assert not any('подтвердить' in label.lower() for label in clicks)
assert not any('сим-карта' in label.lower() for label in clicks)
if scenario=='success':
    assert result==5153
    assert sent==['/start','0.001','КошелёкДляТеста']
    assert clicks==['💎 Купить 💎','Купить BTC','СБП Трансгран (15%)','В токенах (к получению)']
else:
    assert result==0
    assert not re.search(r'\\d',state['lucky_skip_reason']), 'Причина без цены не должна превращаться в число'
    assert sent==(['/start','0.001'] if scenario=='no_wallet_prompt' else ['/start']),sent
if scenario=='silent': assert state['lucky_skip_reason']=='⚠️ обменник не отвечает'
`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
}

/** Историческое меню Lucky содержит SIMCARD перед СБП: выбираем именно СБП. */
test('Lucky выбирает СБП и читает итог, не подтверждая покупку', () => simulate('success'));
/** Молчащий бот должен получить только стартовую команду. */
test('Lucky без ответа не получает сумму и кошелёк', () => simulate('silent'));
/** Сравнение СБП и карт не включает стоимость мобильного оператора. */
test('Lucky без СБП и карты останавливается перед выбором SIMCARD', () => simulate('unsupported'));
/** Режим ввода ещё не является разрешением отправить сумму. */
test('Lucky ждёт явный запрос суммы', () => simulate('no_amount_prompt'));
/** Отправка суммы ещё не является запросом адреса. */
test('Lucky ждёт явный запрос кошелька', () => simulate('no_wallet_prompt'));
/** Повторное применение не размножает функции и не меняет чужие узлы. */
test('патч Lucky идемпотентен и сохраняет остальные функции', () => {
  const project = { nodes: [
    { id: 'bot-code-all-exchangers', data: { code: 'async def _lucky():\n    return 0\n\nasync def _litebit():\n    return 42\n' } },
    { id: 'bot-setv-calc-btc', data: { assignments: [{ variable: 'lucky_payment_label', falseValue: '⚠️ нет данных' }] } },
  ] };
  const patched = patchLuckyFlow(project);
  assert.deepEqual(patched.changed, ['bot-code-all-exchangers', 'bot-setv-calc-btc']);
  assert.ok(patched.data.nodes[0].data.code.endsWith('async def _litebit():\n    return 42\n'));
  assert.equal(patched.data.nodes[1].data.assignments[0].falseValue, '{lucky_skip_reason}');
  assert.deepEqual(patchLuckyFlow(patched.data).changed, []);
});
