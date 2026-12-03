/** @fileoverview Проверяет маршрут MonaxBTC и сохранение персональных условий котировки. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { monaxFlowCode, patchMonaxTrio } from './monax-trio-patch.mjs';

/**
 * Исполняет настоящий обработчик с кэшем старых экранов и двумя одинаковыми кнопками BTC.
 * @param mode - Успешный первый обмен, повторный обмен, неверная сумма или молчание.
 * @returns Ничего; ошибка протокола завершает проверку с ошибкой.
 */
function simulate(mode) {
  const base = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8');
  const harness = `import ast, asyncio, logging, re
from types import SimpleNamespace as S
tree = ast.parse(${JSON.stringify(base)})
names = {'_comparison_messages','_bt','_int','_hit','_say','_tap','_find'}
exec(compile(ast.Module(body=[node for node in tree.body if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef)) and node.name in names],type_ignores=[]),'<исходные обработчики>','exec'))
exec(${JSON.stringify(monaxFlowCode)})
mode = '${mode}'
_amt, _W, _ns = '0.0011', 'кошелёк-проверки', {'monax_offer_note':'СТАРЫЙ БОНУС'}
_comparison_cache = {'@MonaxBTC_bot':{}}
sent, clicks = [], []
tick, sequence, current = 0, 0, ''
def now():
    global tick
    tick += .2
    return tick
_time = S(time=now)
original_sleep = asyncio.sleep
async def no_wait(delay): await original_sleep(0)
asyncio.sleep = no_wait
def publish(stage, text, labels=()):
    global sequence,current
    current,sequence = stage,sequence+1
    message = S(id=sequence,out=False,text=text,buttons=[[Button(stage,label)] for label in labels],_comparison_received_at=now())
    _comparison_cache['@MonaxBTC_bot'][sequence] = message
class Button:
    def __init__(self,stage,label): self.stage,self.text,self.data = stage,label,b'callback'
    async def click(self):
        assert self.stage == current, 'Нажата кнопка старого экрана: '+self.stage
        clicks.append(self.text)
        if current == 'home': publish('currency','Выберите валюту для покупки:', ['₿ BTC'])
        elif current == 'currency': publish('mode','Как вы хотите ввести сумму?', ['🇷🇺 RUB','₿ BTC'])
        elif current == 'mode': publish('amount','Введите сумму в BTC:')
        elif current == 'payment': publish('wallet','Пришлите ваш адрес BTC — на него придёт крипта после оплаты.')
        else: raise AssertionError('Нельзя нажимать подтверждение или постороннюю кнопку')
class Client:
    async def send_message(self,entity,text):
        assert entity == '@MonaxBTC_bot'
        sent.append(text)
        if mode == 'silent': return S(id=len(sent))
        if mode == 'blocked':
            publish('blocked','Доступ к боту ограничен. Ваш аккаунт заблокирован.')
            return S(id=len(sent))
        if text == '/start': publish('home','Меню',['⭐️ Купить ⭐️'])
        elif text == _amt:
            assert current == 'amount'
            publish('payment','Выберите способ оплаты:', ['📱 СБП','💳 Карта'])
        elif text == _W:
            assert current == 'wallet'
            btc = '0.00044000' if mode == 'wrong' else '0.00110000'
            note = '' if mode == 'repeat' else '\\nПервый обмен: 20%'
            publish('quote','Сумма покупки: '+btc+' BTC\\nСпособ оплаты: 📱 СБП'+note+'\\nК ОПЛАТЕ: 6891 RUB',['✅ Подтверждаю, перейти к оплате'])
        else: raise AssertionError(text)
        return S(id=len(sent))
client = Client()
price = asyncio.run(_monax())
if mode in ('success','repeat'):
    assert price == 6891, price
    assert clicks == ['⭐️ Купить ⭐️','₿ BTC','₿ BTC','📱 СБП'], clicks
    assert sent == ['/start','0.0011',_W], sent
    assert _ns['monax_offer_note'] == ('условия текущего аккаунта' if mode == 'repeat' else 'Первый обмен: 20%')
else:
    assert price == 0
    assert not re.search(r'\\d',_ns['monax_skip_reason'])
    if mode in ('silent','blocked'): assert sent == ['/start']
    if mode == 'blocked': assert 'аккаунт опроса заблокирован' in _ns['monax_skip_reason']
assert not any('Подтверждаю' in label for label in clicks)
`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
}

/** Оба выбора BTC относятся к разным экранам; цена читается без подтверждения. */
test('MonaxBTC проходит СБП до итоговой цены и сохраняет условие первого обмена', () => simulate('success'));
/** Персональное условие прошлого запроса не переносится на другой ответ. */
test('без отметки первого обмена старый бонус не подставляется', () => simulate('repeat'));
/** Котировка другого количества BTC не подходит для текущего сравнения. */
test('неверный объём BTC отклоняется', () => simulate('wrong'));
/** При молчании бот не получает ни сумму, ни кошелёк. */
test('молчание MonaxBTC оставляет пустую цену', () => simulate('silent'));
/** Явная блокировка не маскируется таймаутом и не приводит к слепым сообщениям. */
test('блокировка аккаунта отображается явно без суммы и кошелька', () => simulate('blocked'));
/** Три строки результата и только три обработчика остаются активными. */
test('патч сохраняет два обменника и добавляет Монаха идемпотентно', () => {
  const code = "_CFG = {\n}\n_bots = [('love','Love'),('izi','iZi Ex')]\n_bots = [(key,name) for key,name in _bots if key in ('izi', 'love')]\n_fns = {'love': _love}\nasync def _love(): pass\n# Сброс результатов текущего запроса\n";
  const data = { nodes: [
    { id:'bot-code-all-exchangers',data:{code} },
    { id:'bot-setv-init',data:{assignments:[{variable:'compare_title',value:''}]} },
    { id:'bot-setv-calc-btc',data:{assignments:[{id:'lucky_label',variable:'lucky_payment_label',falseValue:'{lucky_skip_reason}',mode:'conditional'}]} },
    { id:'bot-setv-format-btc',data:{assignments:[{id:'izi_only_output',value:'[{"name":"iZi Ex"},{"name":"Love Exchange"}]'},{variable:'compare_read_help',value:'Пояснение'}]} },
    { id:'msg-compare-hub',data:{} },
    { id:'kb-compare-hub',data:{buttons:[{id:'btn-hub-bots'}]} },
    { id:'bot-msg-choose-currency',data:{messageText:'Тестовый опрос iZi Ex и Love Exchange.'} },
  ] };
  const result = patchMonaxTrio(data);
  assert.ok(result.data.nodes[0].data.code.includes("if key in ('izi', 'love', 'monax')"));
  const rows = JSON.parse(result.data.nodes[3].data.assignments[0].value);
  assert.deepEqual(rows.map(row=>row.name),['iZi Ex','Love Exchange','MonaxBTC']);
  assert.equal(rows[2].payment_label,'{monax_payment_label}');
  assert.ok(result.data.nodes[3].data.assignments[1].value.includes('{monax_offer_note}'));
  assert.deepEqual(patchMonaxTrio(result.data).changed,[]);
  assert.ok(!data.nodes[0].data.code.includes('async def _monax():'));
});
