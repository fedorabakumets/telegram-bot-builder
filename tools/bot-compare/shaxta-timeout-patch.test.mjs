/** @fileoverview Проверяет поздний ответ Shaxta на настоящем обработчике с виртуальным временем. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { patchShaxtaTimeout } from './shaxta-timeout-patch.mjs';

/**
 * Возвращает проект со снимком действующего диалога Shaxta.
 * @returns Сценарий для применения патча.
 */
function fixture() {
  return {nodes:[{id:'bot-code-all-exchangers',data:{code:readFileSync(new URL('./fresh-results.fixture.py',import.meta.url),'utf8')}}]};
}

/**
 * Проигрывает задержанный ответ с последующим расчётом, не нажимая получение реквизитов.
 * @param delay - Задержка первого ответа обменника в секундах.
 * @returns Ничего; неверная цена либо действия вызывают ошибку.
 */
function simulate(delay) {
  const source = patchShaxtaTimeout(fixture()).data.nodes[0].data.code;
  const harness = `import ast, asyncio, logging, re
from types import SimpleNamespace as S
tree=ast.parse(${JSON.stringify(source)})
names={'_comparison_messages','_bt','_int','_hit','_say','_tap','_cap','_scan','_walk_poll','_exchange_limit_reply','_shaxta_limit_reply','_exchange_limit_reason'}
selected=[node for node in tree.body if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef)) and node.name in names or isinstance(node,ast.Assign) and any(isinstance(target,ast.Name) and target.id in ('_CFG','_PAY','_FR') for target in node.targets)]
exec(compile(ast.Module(body=selected,type_ignores=[]),'<обработчик Shaxta>','exec'))
clock, sequence, pending = 0,0,False
entity='@shaxta24_bot'
_amt,_W,_ns='0.0011','кошелёк-проверки',{}
_comparison_cache={entity:{}}
sent,clicks=[],[]
_time=S(time=lambda:clock)
def publish(text,labels=()):
    global sequence
    sequence+=1
    message=S(id=sequence,out=False,text=text,buttons=[[Button(label)] for label in labels],_comparison_received_at=clock)
    _comparison_cache[entity]={sequence:message}
class Button:
    def __init__(self,label): self.text,self.data=label,b'callback'
    async def click(self):
        clicks.append(self.text)
        if self.text=='Купить': publish('Выберите валюту',['BTC'])
        elif self.text=='BTC': publish('Введите сумму в BTC')
        elif self.text=='СБП🔥 (7 491 ₽)': publish('Введите адрес для получения.')
        else: raise AssertionError('Не нажимаем получение реквизитов: '+self.text)
class Client:
    async def send_message(self,peer,text):
        global pending
        assert peer==entity
        sent.append(text)
        if text=='/start': pending=True
        elif text==_amt: publish('Выберите способ оплаты',['СБП🔥 (7 491 ₽)'])
        elif text==_W: publish('Предварительный расчёт:\\nСумма ➖ 7 491 р.\\nК получению ➖ 0.00110000 BTC',['Получить реквизиты'])
        else: raise AssertionError(text)
        return S(id=sequence)
client=Client()
real_sleep=asyncio.sleep
async def sleep(seconds):
    global clock,pending
    clock+=seconds
    if pending and clock>=${delay}:
        pending=False
        publish('Привет! Чтобы совершить операцию, жми Купить',['Купить'])
    await real_sleep(0)
asyncio.sleep=sleep
price=asyncio.run(_walk_poll('shaxta',_CFG['shaxta'],{}))
assert _CFG['shaxta']['to']==90
if ${delay}<90:
    assert price==7491,price
    assert sent==['/start','0.0011',_W],sent
    assert clicks==['Купить','BTC','СБП🔥 (7 491 ₽)'],clicks
else:
    assert price==0
    assert sent==['/start']
    assert _ns['shaxta_skip_reason']=='⚠️ обменник не ответил вовремя'
`;
  execFileSync(process.env.PYTHON ?? 'python',['-'],{input:harness,timeout:10000});
}

/** Ранее наблюдавшийся ответ через пятьдесят секунд теперь успевает пройти весь диалог. */
test('ответ через 50 секунд приводит к текущей цене Shaxta',()=>simulate(50));
/** Ограничение остаётся конечным, без слепого повторного старта и старой цены. */
test('ответ за пределами окна оставляет явный таймаут',()=>simulate(95));
/** Другие сроки и обработчики не меняются, повторное применение безопасно. */
test('патч меняет только Shaxta и идемпотентен',()=>{
  const before=fixture();
  const result=patchShaxtaTimeout(before);
  assert.deepEqual(result.changed,['bot-code-all-exchangers']);
  assert.deepEqual(patchShaxtaTimeout(result.data).changed,[]);
  const vortex=line=>line.split('\n').find(value=>value.trim().startsWith("'vortex':"));
  assert.equal(vortex(before.nodes[0].data.code),vortex(result.data.nodes[0].data.code));
});
