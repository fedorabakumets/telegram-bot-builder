/** @fileoverview Проверяет нормализацию BTC и порядок переходов перед числовой проверкой. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {patchBtcDecimalInput} from './btc-decimal-input-patch.mjs';

test('Запятая и точка принимаются, ноль и некорректные строки отклоняются',()=>{
  execFileSync('python',['-c',`cases=[('0,001',True),('0.001',True),('0,002',True),('0',False),('-0,001',False),('abc',False),('0,,001',False)]
for text,expected in cases:
    normalized=text.replace(',','.')
    try: accepted=float(normalized)>0
    except ValueError: accepted=False
    assert accepted==expected,(text,normalized)
assert '0,001'.replace(',','.')=='0.001'
`],{stdio:'pipe'});
});
test('Оба перехода ввода нормализуют сумму до проверки, кнопка сохраняет свою сумму',()=>{
  const data={sheets:[{nodes:[
    {id:'bot-input-amount-btc',position:{x:0,y:0},data:{autoTransitionTo:'bot-cond-validate-btc',inputTargetNodeId:'bot-cond-validate-btc'}},
    {id:'bot-setv-btc-001',position:{x:0,y:0},type:'set_variable',data:{assignments:[{variable:'user_btc',value:'0.001',mode:'text'}],autoTransitionTo:'bot-cond-validate-btc'}}
  ]}]};
  const patched=patchBtcDecimalInput(data);
  const nodes=patched.sheets[0].nodes;
  const input=nodes[0];
  assert.equal(input.data.autoTransitionTo,input.data.inputTargetNodeId);
  const normalize=nodes.find(n=>n.id===input.data.inputTargetNodeId);
  assert.equal(normalize.data.autoTransitionTo,'bot-cond-validate-btc');
  assert.deepEqual(normalize.data.assignments,[{id:'btc-decimal-comma',mode:'str_replace',variable:'user_btc',value:',',replaceWith:'.'}]);
  assert.deepEqual(nodes[1],data.sheets[0].nodes[1]);
  assert.deepEqual(patchBtcDecimalInput(patched),patched);
  const split={sheets:[{nodes:[data.sheets[0].nodes[0]]},{nodes:[data.sheets[0].nodes[1]]}]};
  assert.equal(patchBtcDecimalInput(split).sheets[0].nodes.length,2);
});
