/** @fileoverview Проверяет восстановление после перезапуска и сохранение действующей блокировки. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {comparisonGuardCode,patchComparisonLock} from './comparison-lock-patch.mjs';

/**
 * Выполняет настоящий код защиты с хранилищем переменных пользователя.
 * @param mode - Проверяемое состояние процесса и времени начала запроса.
 */
function check(mode) {
  const script = `import asyncio,builtins,time,logging
builtins._tbb_comparison_runtime='current'
mode=${JSON.stringify(mode)}
user_id=1
user_data={'compare_in_progress':'1','compare_runtime_owner':'current','compare_started_at':str(time.time()-30)}
if mode=='restart': user_data['compare_runtime_owner']='previous'
if mode=='legacy': user_data.pop('compare_runtime_owner')
if mode=='expired': user_data['compare_started_at']=str(time.time()-1201)
if mode=='badtime': user_data['compare_started_at']='broken'
if mode=='free': user_data['compare_in_progress']='0'
_ns={}
saved={}
async def set_user_var(uid,key,value): saved[key]=value
source=${JSON.stringify(comparisonGuardCode)}
exec('async def run():\\n'+''.join('    '+line+'\\n' for line in source.splitlines()))
asyncio.run(run())
assert _ns['compare_guard_busy']==('1' if mode=='active' else '0')
assert saved['compare_runtime_owner']=='current'
if mode in ['restart','legacy','expired','badtime']: assert saved['compare_in_progress']=='0'
else: assert 'compare_in_progress' not in saved
`;
  execFileSync('python',['-c',script],{stdio:'pipe'});
}
for (const mode of ['restart','legacy','expired','badtime','free','active']) {
  test(`Защита блокировки: ${mode}`,()=>check(mode));
}
test('Все входы сохраняют прежние ветки, повторный патч ничего не меняет',()=>{
  const ids=['bot-cond-in-progress','bot-cond-in-progress-refresh','bot-cond-in-progress-amount'];
  const data={sheets:[{nodes:ids.map(id=>({id,type:'condition',position:{x:0,y:0},data:{variable:'compare_in_progress',branches:[{operator:'else',target:'original'}]}}))}]};
  const patched=patchComparisonLock(data);
  assert.equal(patched.sheets[0].nodes.length,6);
  for(const id of ids){
    const guard=patched.sheets[0].nodes.find(n=>n.id===id);
    const condition=patched.sheets[0].nodes.find(n=>n.id===guard.data.autoTransitionTo);
    assert.equal(condition.data.variable,'compare_guard_busy');
    assert.equal(condition.data.branches[0].target,'original');
  }
  assert.deepEqual(patchComparisonLock(patched),patched);
});
