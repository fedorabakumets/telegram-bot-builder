/** @fileoverview Проверяет Crypto Flow на устаревших событиях, callback-ошибках и новых правках сообщения. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cryptoFlowCode, patchCryptoFlowDialog } from './cryptoflow-dialog-patch.mjs';

/**
 * Проигрывает диалог с настоящими вспомогательными функциями и редактированием одного сообщения.
 * @param mode - Успех, устаревшая кнопка, потерянное подтверждение, неверная сумма, лимит или молчание.
 * @returns Ничего; нарушение протокола приводит к ошибке проверки.
 */
function simulate(mode) {
  const base=readFileSync(new URL('./fresh-results.fixture.py',import.meta.url),'utf8');
  const harness=`import ast,asyncio,logging,re,time
from datetime import datetime,timezone
from types import SimpleNamespace as S
tree=ast.parse(${JSON.stringify(base)})
names={'_comparison_messages','_bt','_int','_hit','_say','_tap'}
exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.name in names],type_ignores=[]),'<исходные функции>','exec'))
exec(${JSON.stringify(cryptoFlowCode)})
mode='${mode}'
epoch=time.time()
clock=0
_time=S(time=lambda:epoch+clock,monotonic=lambda:epoch+clock)
_amt,_ns='0.0011',{}
entity='@Crypto_Flow_exchange_bot'
_comparison_cache={}
sent,attempts,actions,reads=[],[],[],[]
current=None
class Error(RuntimeError):
    def __init__(self,code): self.code=code; super().__init__(code)
def publish(stage,text,labels,old=False,missing_date=False,stale=False):
    global current
    stamp=datetime.fromtimestamp(epoch+clock-(3600 if old else 0),timezone.utc).isoformat()
    message=S(id=99 if old else 501,out=False,text=text,buttons=[[Button(stage,label,stale)] for label in labels],
              date=None if missing_date else datetime.fromtimestamp(epoch-86400,timezone.utc).isoformat(),
              edit_date=None if missing_date else stamp,_comparison_received_at=epoch+clock+(.5 if old else 0))
    _comparison_cache.setdefault(entity,{})[message.id]=message
    if not old and not missing_date: current=message
    return message
class Button:
    def __init__(self,stage,label,stale): self.stage,self.text,self.stale,self.data=stage,label,stale,b'callback'
    async def click(self):
        attempts.append(self.text)
        if self.stale: raise Error('BUTTON_NOT_FOUND')
        actions.append(self.text)
        if self.stage=='home': publish('buy','Купить или продать BTC',['🌕 Купить BTC','Продать BTC'])
        elif self.stage=='buy': publish('amount','Введите cумму в рублях или количество BTC, которое хотите купить',[])
        else: raise AssertionError('Не нажимаем подтверждение покупки')
        if mode=='callback_timeout': raise Error('TELEGRAM_FAILED')
class Client:
    async def send_message(self,peer,text):
        assert peer==entity
        sent.append(text)
        if text=='/start':
            # Старые события могут прийти уже после очистки кэша при повторной подписке.
            publish('old_quote','Вы заплатите 100 RUB. Вы получите 0.0011 BTC',['✅ Подтвердить'],old=True)
            publish('unknown','Вы заплатите 200 RUB. Вы получите 0.0011 BTC',[],missing_date=True)
            if mode!='silent': publish('home','Добро пожаловать',['🪙 BTC','🪙 LTC'],stale=mode=='stale_button')
        elif text==_amt:
            if mode=='limit': publish('limit','Минимальная итоговая сумма обмена не должна быть меньше 5000 рублей, попробуйте ввести другую сумму',[])
            else: publish('quote','Предварительный расчёт. Вы заплатите 👉 6800.0 RUB\\nВы получите 👈 '+('0.00044' if mode=='wrong' else _amt)+' BTC 5673.0 рублей',['✅ Подтвердить','❌ Отменить'])
        else: raise AssertionError('Непредусмотренный ввод: '+text)
        return S(id=700+len(sent))
    async def get_messages(self,peer,ids):
        assert peer==entity and ids==501
        reads.append(ids)
        return publish('home','Добро пожаловать',['🪙 BTC','🪙 LTC'])
client=Client()
real_sleep=asyncio.sleep
async def sleep(delay):
    global clock
    clock+=delay
    await real_sleep(0)
asyncio.sleep=sleep
price=asyncio.run(_cf())
assert not any('Подтвердить' in label for label in actions)
if mode in ('success','stale_button','callback_timeout'):
    assert price==6800,price
    assert sent==['/start','0.0011'],sent
    assert actions==['🪙 BTC','🌕 Купить BTC'],actions
    assert reads==([501] if mode=='stale_button' else []),reads
    assert len(attempts)==(3 if mode=='stale_button' else 2),attempts
else:
    assert price==0,price
    assert not re.search(r'\\d',_ns['cf_skip_reason'])
    if mode=='silent': assert sent==['/start'] and not actions
    if mode=='limit': assert 'ниже лимита' in _ns['cf_skip_reason']
`;
  execFileSync(process.env.PYTHON??'python',['-'],{input:harness,timeout:10000});
}

/** Котировка читается из свежего редактирования старого сообщения, прошлые цены игнорируются. */
test('Crypto Flow возвращает текущие 6800 RUB, а не старую цену или рыночный эквивалент',()=>simulate('success'));
/** Повторять можно только callback, который брокер заведомо не нажал. */
test('BUTTON_NOT_FOUND перечитывает только конкретное сообщение и повторяет кнопку один раз',()=>simulate('stale_button'));
/** Отсутствие подтверждения не означает, что нажатие не выполнилось. */
test('callback без подтверждения не нажимается повторно, если следующий экран уже пришёл',()=>simulate('callback_timeout'));
/** Другая сумма не выдаётся за текущую котировку. */
test('несовпадающая сумма BTC отклоняется',()=>simulate('wrong'));
/** Отказ по сумме показывается причиной без фиктивной числовой цены. */
test('лимит обменника не превращается в цену',()=>simulate('limit'));
/** События прошлого обхода не разрешают отправку суммы при молчании текущего запроса. */
test('молчание не подставляет старую котировку',()=>simulate('silent'));
/** Остальные обработчики и сценарии не изменяются при повторной установке. */
test('патч подключает отдельный обработчик идемпотентно',()=>{
  const code=readFileSync(new URL('./fresh-results.fixture.py',import.meta.url),'utf8')+'\nasync def _love(): pass\n';
  const data={nodes:[{id:'bot-code-all-exchangers',data:{code}},{id:'bot-setv-calc-btc',data:{assignments:[{variable:'cf_payment_label',falseValue:'⚠️ нет данных'}]}}]};
  const result=patchCryptoFlowDialog(data);
  assert.ok(result.data.nodes[0].data.code.includes("'cf': _cf"));
  assert.ok(result.data.nodes[0].data.code.includes('async def _lucky():'));
  assert.equal(result.data.nodes[1].data.assignments[0].falseValue,'{cf_skip_reason}');
  assert.deepEqual(patchCryptoFlowDialog(result.data).changed,[]);
  assert.ok(!data.nodes[0].data.code.includes('async def _cf():'));
});
