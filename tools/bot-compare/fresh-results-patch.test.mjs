/** @fileoverview Проверяет аварийный сценарий реального продового кода без запросов Telegram. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { patchFreshComparisonResults, patchCalcResultOrder } from './fresh-results-patch.mjs';

/**
 * Возвращает сценарий со снимком реального кода и старыми назначениями Vortex.
 * @returns Минимальное окружение для исполнения настоящего сценария.
 */
function fixture() {
  const code = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8').split('\n').slice(1).join('\n');
  return { nodes: [
    { id: 'bot-code-all-exchangers', data: { code } },
    { id: 'bot-setv-init', data: { assignments: [
      { id: 'old', variable: 'vortex_payment', mode: 'text', value: '0' },
      { id: 'header', variable: 'compare_btc_rate_line', mode: 'conditional', value: '' },
    ] } },
    { id: 'bot-setv-calc-btc', data: { assignments: [
      { variable: 'vortex_payment_raw', value: '' },
      { variable: 'vortex_payment_label', value: '' },
      { variable: 'imperia_payment', value: '' },
    ] } },
  ] };
}

/**
 * Запускает настоящий изменённый код с аварией подписки либо коротким таймаутом.
 * @param code - Исправленный код сценария Python.
 * @param mode - Вид отказа общего клиента или воркера.
 * @param headerCase - Согласованность сохранённых рублей и текущей суммы BTC.
 * @returns Ничего; нарушение ожидаемого результата завершает проверку ошибкой.
 */
function executeFailure(code, mode, headerCase = 'stale') {
  const harness = `import asyncio, ast, logging, textwrap
from types import SimpleNamespace as S
source = ${JSON.stringify(code)}
ast.parse(source)
namespace = {'vortex_payment_raw': 6776, 'vortex_payment': 6776, 'imperia_payment': 7300,
             'compare_summary': 'СТАРЫЙ ИТОГ', 'compare_min_pay': 6776,
             'compare_max_pay': 9000, 'compare_savings': 2224}
real_wait = asyncio.wait_for
class Client:
    def __init__(self): self.handlers = []
    def add_event_handler(self, callback, builder): self.handlers.append((callback, builder))
    def remove_event_handler(self, callback, builder): self.handlers.remove((callback, builder))
    async def ensure_event_subscription(self):
        if '${mode}' == 'subscription': raise RuntimeError('EVENT_CURSOR_EXPIRED (409)')
        if '${mode}' == 'partial':
            namespace.update(lucky_payment=7100, lucky_btc=.001, lucky_rate=7100000)
    async def send_message(self, entity, message):
        await asyncio.sleep(3600)
async def short_wait(awaitable, timeout):
    return await real_wait(awaitable, timeout=.02 if timeout == 150 else timeout)
client = Client()
persisted = {'compare_in_progress': '1'}
async def set_user_var(user_id, key, value): persisted[key] = value
scope = {'_ns': namespace, 'user_data': {'user_btc': '0.001', 'user_amount': '${headerCase === 'matching' ? '5564.825' : '10000'}', 'btc_rub': '${headerCase === 'invalid' ? '{btc_rub}' : '5564825'}', 'rate_source': 'coingecko'}, 'user_id': 1,
         'callback_query': None, 'bot': None, 'client': client, 'logging': logging,
         'set_user_var': set_user_var,
         'events': S(NewMessage=lambda **kw: object(), MessageEdited=lambda **kw: object())}
exec('async def run():\\n' + textwrap.indent(source, '    '), scope)
async def main():
    asyncio.wait_for = short_wait
    task = asyncio.create_task(scope['run']())
    if '${mode}' == 'cancelled':
        await asyncio.sleep(.005)
        task.cancel()
        try: await task
        except asyncio.CancelledError: pass
        else: raise AssertionError('Отмена была подавлена')
    else:
        await task
    assert not client.handlers, 'Подписки не очищены'
    assert not [item for item in asyncio.all_tasks() if item is not asyncio.current_task() and not item.done()], 'Остались фоновые задачи'
    assert int(namespace['vortex_payment_raw']) == 0, namespace
    assert int(namespace['vortex_payment']) == 0, namespace
    assert int(namespace['imperia_payment']) == 0, namespace
    assert namespace['compare_in_progress'] == '0'
    assert persisted['compare_in_progress'] == '0', 'Флаг опроса должен сохраняться и при внешней отмене'
    assert 'СТАРЫЙ' not in namespace['compare_summary']
    assert '6 776' not in namespace['compare_summary']
    assert namespace['compare_savings'] == 0
    assert namespace['compare_limit_notice']
    assert '10 000' not in namespace['compare_btc_rate_line'], 'Прежние рубли не соответствуют текущей сумме BTC'
    assert '0.001 BTC' in namespace['compare_btc_rate_line']
    assert ('₽ →' in namespace['compare_btc_rate_line']) == ('${headerCase}' == 'matching')
    if '${mode}' == 'partial':
        assert namespace['compare_min_pay'] == 7100
        assert '7 100' in namespace['compare_summary']
    else:
        assert namespace['compare_min_pay'] == 0
        assert 'нет доступных цен' in namespace['compare_summary']
asyncio.run(main())`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
}

/** Старые aliases и итог очищаются ещё до любого обращения к общему аккаунту. */
test('полный сброс aliases и идемпотентность патча', () => {
  const original = fixture();
  const result = patchFreshComparisonResults(original);
  assert.deepEqual(result.changed, ['bot-setv-init', 'bot-code-all-exchangers']);
  const assignments = result.data.nodes[1].data.assignments;
  for (const variable of ['vortex_payment_raw', 'imperia_payment', 'sanchez_payment_rub', 'compare_min_pay']) {
    assert.equal(assignments.find(item => item.variable === variable).value, '0');
  }
  assert.ok(!original.nodes[0].data.code.includes('# Сброс результатов текущего запроса'));
  assert.deepEqual(patchFreshComparisonResults(result.data).data, result.data);
});

/** Ошибка подписки не должна выпускать старую цену Vortex и старую сводку. */
test('EVENT_CURSOR_EXPIRED даёт честный пустой результат и очищает подписки', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'subscription');
});

/** Прерванные воркеры не оставляют фоновые запросы и прежние цены. */
test('таймаут текущего обхода очищает старый результат', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'timeout');
});

/** Успевшая прийти текущая цена остаётся в честной частичной сводке. */
test('при таймауте сохраняются только полученные в текущем обходе цены', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'partial');
});

/** Неожиданное падение воркера очищает все параллельные задачи. */
test('ошибка воркера отменяет остальные запросы и снимает подписки', () => {
  const code = patchFreshComparisonResults(fixture()).data.nodes[0].data.code
    .replace("async def _wrk():\n    while _q:", "async def _wrk():\n    if _q and _q[0] == 'lucky':\n        _q.pop(0)\n        await asyncio.sleep(.005)\n        raise RuntimeError('Сбой воркера')\n    while _q:");
  executeFailure(code, 'worker');
});

/** Внешняя отмена должна дойти до раннера после очистки локальных задач. */
test('CancelledError не подавляется и не оставляет фоновые задачи', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'cancelled');
});

/** Подтверждённая конвертация текущего запроса сохраняет полезный рублёвый заголовок. */
test('согласованная конвертация RUB в BTC остаётся в заголовке', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'subscription', 'matching');
});

/** Неподставленный шаблон курса не должен разрушать безопасный итог запроса. */
test('некорректный прежний курс оставляет заголовок только с BTC', () => {
  executeFailure(patchFreshComparisonResults(fixture()).data.nodes[0].data.code, 'subscription', 'invalid');
});

/** Строка результата фиксируется только после вычисления всех свежих полей. */
test('после сброса Vortex и Crypto Flow получают свежие rate и marker до json_push', () => {
  const assignments = [{ id: 'clear', mode: 'expression', variable: 'bot_compare_results', value: '[]' }];
  for (const key of ['vortex', 'cf']) {
    assignments.push({ id: `push_${key}`, mode: 'json_push', variable: 'bot_compare_results',
      value: JSON.stringify({ name: key, rate: `{${key}_display_rate}`, marker: `{${key}_marker}`, payment_label: `{${key}_payment_label}` }) });
    assignments.push({ id: `rate_${key}`, mode: 'expression', variable: `${key}_display_rate`,
      value: `int({${key}_sort_key}) if int({${key}_sort_key}) > 0 else 1` });
    assignments.push({ id: `marker_${key}`, mode: 'conditional', variable: `${key}_marker`, value: '',
      conditionVariable: `{${key}_payment}`, conditionOperator: 'greater_than', conditionValue: '0', trueValue: '✅', falseValue: '⚠️' });
  }
  const original = { nodes: [{ id: 'bot-setv-calc-btc', data: { assignments } }] };
  const result = patchCalcResultOrder(original);
  assert.deepEqual(result.changed, ['bot-setv-calc-btc']);
  assert.deepEqual(patchCalcResultOrder(result.data).changed, []);
  assert.deepEqual(result.data.nodes[0].data.assignments.slice(-2).map(item => item.id), ['push_vortex', 'push_cf']);
  const harness = `import json, re
assignments = json.loads(${JSON.stringify(JSON.stringify(result.data.nodes[0].data.assignments))})
values = {}
for key, payment in [('vortex', 6774), ('cf', 6200)]:
    values.update({key+'_payment':payment, key+'_sort_key':1000000000-payment,
                   key+'_display_rate':0, key+'_marker':'⚠️', key+'_payment_label':str(payment)+' ₽'})
def expand(text): return re.sub(r'\\{([^{}]+)\\}', lambda match: str(values.get(match.group(1), match.group(0))), text)
for item in assignments:
    if item['mode'] == 'expression': values[item['variable']] = eval(expand(item['value']), {'int':int}, {})
    elif item['mode'] == 'conditional':
        values[item['variable']] = item['trueValue'] if float(expand(item['conditionVariable'])) > float(item['conditionValue']) else item['falseValue']
    elif item['mode'] == 'json_push': values[item['variable']].append(json.loads(expand(item['value'])))
rows = values['bot_compare_results']
assert len(rows) == 2
assert [item['name'] for item in rows] == ['vortex', 'cf']
assert all(int(item['rate']) > 0 and item['marker'] == '✅' for item in rows), rows
assert [item['payment_label'] for item in rows] == ['6774 ₽', '6200 ₽']`;
  execFileSync(process.env.PYTHON ?? 'python', ['-'], { input: harness, timeout: 10000 });
});
