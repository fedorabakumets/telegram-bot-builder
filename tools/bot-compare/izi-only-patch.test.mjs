/** @fileoverview Проверяет изолированный опрос iZi Ex и отсутствие старых предложений в результате. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { patchFreshComparisonResults } from './fresh-results-patch.mjs';
import { patchIziOnly } from './izi-only-patch.mjs';

/**
 * Создаёт минимальный проект с настоящим обработчиком и рабочими форматами назначений.
 * @returns Сценарий до подключения iZi Ex.
 */
function fixture() {
  const code = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8').split('\n').slice(1).join('\n');
  const nodes = [
    { id: 'bot-code-all-exchangers', data: { code } },
    { id: 'bot-setv-init', data: { assignments: [] } },
    { id: 'bot-setv-calc-btc', data: { assignments: [
      { id: 'fmt', variable: 'lucky_payment_fmt', mode: 'format_number', value: '{lucky_payment}' },
      { id: 'label', variable: 'lucky_payment_label', mode: 'conditional', trueValue: '{lucky_payment_fmt} ₽', falseValue: '{lucky_skip_reason}' },
      { id: 'commission', variable: 'lucky_commission_label', mode: 'text', value: '—' },
    ] } },
    { id: 'bot-setv-format-btc', data: { assignments: [{ id: 'save', variable: 'bot_compare_results_arr', mode: 'text', value: '{bot_compare_results}' }] } },
    { id: 'msg-compare-hub', data: { messageText: '' } },
    { id: 'kb-compare-hub', data: { buttons: [{ id: 'btn-hub-bots' }, { id: 'btn-hub-sites' }, { id: 'btn-hub-all' }, { id: 'btn-hub-back' }], keyboardLayout: {} } },
    { id: 'bot-msg-choose-currency', data: { messageText: '' } },
  ];
  return patchFreshComparisonResults({ nodes }).data;
}

/**
 * Исполняет настоящий общий опрос с reply-клавиатурами и новыми событиями iZi Ex.
 * @param mode - Успешная котировка, молчание или несовпадающий объём BTC.
 * @returns Ничего; нарушение протокола приводит к ошибке проверки.
 */
function simulate(mode) {
  const data = patchIziOnly(fixture()).data;
  const code = data.nodes[0].data.code;
  const harness = `import asyncio, logging, re, time, textwrap
from types import SimpleNamespace as S
source = ${JSON.stringify(code)}
mode = '${mode}'
tick = 0
def now():
    global tick
    tick += .2
    return tick
time.time = now
original_sleep = asyncio.sleep
async def no_wait(delay): await original_sleep(0)
asyncio.sleep = no_wait
state = {'vortex_payment_raw': 6776, 'compare_results_arr': '[{"name":"СТАРЫЙ САЙТ"}]'}
sent, handlers = [], []
class Button:
    def __init__(self, client, text): self.client, self.text, self.data = client, text, None
    async def click(self): return await self.client.send_message('@izi_ex_bot', self.text)
class Client:
    def add_event_handler(self, callback, builder): handlers.append((callback, builder))
    def remove_event_handler(self, callback, builder): handlers.remove((callback, builder))
    async def ensure_event_subscription(self): pass
    async def send_message(self, entity, text):
        assert entity == '@izi_ex_bot', 'Запущен другой обменник: ' + entity
        sent.append(text)
        assert text != '✅ Подтвердить'
        if mode == 'silent': return S(id=len(sent))
        screens = {
            '/start': ('Главное меню', ['🛒 Купить']),
            '🛒 Купить': ('Выберите криптовалюту', ['₿ BTC · BTC', 'Ł LTC · LTC']),
            '₿ BTC · BTC': ('Выберите способ оплаты. Курс: 7066075 ₽', ['⚡ СБП РУ · 7 066 075 ₽']),
            '⚡ СБП РУ · 7 066 075 ₽': ('Как хотите указать сумму?', ['💵 В RUB', '₿ В BTC']),
            '₿ В BTC': ('Введите сумму, которую хотите получить (в BTC)', []),
            '0.0011': ('Введите адрес кошелька для получения криптовалюты', []),
            'кошелёк-проверки': ('Вы платите: 7 773 ₽ · СБП РУ\\nВы получите: '
                + ('0.00044' if mode == 'wrong_amount' else '0.0011') + ' BTC', ['✅ Подтвердить']),
        }
        assert text in screens, text
        body, labels = screens[text]
        message = S(id=len(sent), out=False, text=body, buttons=[[Button(self, label)] for label in labels])
        for callback, builder in list(handlers):
            if builder.kind == 'new': await callback(S(message=message))
        return S(id=len(sent))
async def save(user_id, key, value): state[key] = value
scope = {'_ns':state,'user_data':{'user_btc':'0.0011'},'user_id':1,'callback_query':None,'bot':None,
         'client':Client(),'logging':logging,'set_user_var':save,
         'events':S(NewMessage=lambda **kw:S(kind='new'), MessageEdited=lambda **kw:S(kind='edit'))}
source = source.replace("_W = 'bc1q5at58r5qlwuclpvk4hv0c0wughe69evxle068q'", "_W = 'кошелёк-проверки'")
exec('async def run():\\n' + textwrap.indent(source, '    '), scope)
asyncio.run(scope['run']())
assert not handlers
assert state['compare_in_progress'] == '0'
assert state['vortex_payment_raw'] == '0'
assert state['compare_results_arr'] == '[]'
if mode == 'success':
    assert state['izi_payment'] == 7773, state
    assert state['izi_btc'] == .0011
    assert state['compare_min_pay'] == 7773
    assert sent == ['/start','🛒 Купить','₿ BTC · BTC','⚡ СБП РУ · 7 066 075 ₽','₿ В BTC','0.0011','кошелёк-проверки'],sent
else:
    assert state['izi_payment'] == 0
    assert state['compare_min_pay'] == 0
    assert not re.search(r'\\d',state['izi_skip_reason'])
    if mode == 'silent': assert sent == ['/start']
`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
}

/** Динамический курс берётся из текста текущей reply-кнопки, итог — из проверки заявки. */
test('iZi Ex проходит реальный опрос до цены без подтверждения', () => simulate('success'));
/** При отсутствии ответа не используются предыдущие котировки и не отправляется кошелёк. */
test('молчание iZi Ex оставляет пустую цену', () => simulate('silent'));
/** Цена другого количества BTC не должна попадать в сравнение. */
test('несовпадающая сумма в котировке отклоняется', () => simulate('wrong_amount'));
/** Временная изоляция сохраняет прежние обработчики и оставляет единственную строку вывода. */
test('остальные обработчики сохранены, вывод содержит только iZi Ex', () => {
  const original = fixture();
  const result = patchIziOnly(original);
  const code = result.data.nodes[0].data.code;
  assert.ok(code.includes('async def _lucky():') && code.includes("'viron':"));
  const format = result.data.nodes.find(node => node.id === 'bot-setv-format-btc');
  assert.deepEqual(JSON.parse(format.data.assignments[0].value).map(item => item.name), ['iZi Ex']);
  const init = result.data.nodes.find(node => node.id === 'bot-setv-init');
  assert.equal(init.data.assignments.find(item => item.variable === 'compare_mode').value, 'bots');
  assert.deepEqual(patchIziOnly(result.data).changed, []);
  assert.ok(!original.nodes[0].data.code.includes('async def _izi():'));
});
