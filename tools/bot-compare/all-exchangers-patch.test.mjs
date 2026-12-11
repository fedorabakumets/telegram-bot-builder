/** @fileoverview Проверяет активную очередь всех обменников и исключение заблокированного MonaxBTC. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { restoreAllExchangers } from './all-exchangers-patch.mjs';

/**
 * Создаёт тестовый сценарий на основе настоящего списка обработчиков.
 * @returns Текущие данные и исходное меню до временных тестов.
 */
function fixture() {
  const original = readFileSync(new URL('./fresh-results.fixture.py', import.meta.url), 'utf8');
  const source = original.replace(/^_bots = \[(.*)\]$/m, "_bots = [$1, ('izi', 'iZi Ex'), ('monax', 'MonaxBTC')]")
    .replace("_DISABLED_BOTS = {'love', 'imperia'}", "_DISABLED_BOTS = {'imperia'}")
    + "\n# Временная изоляция трёх обменников\n_bots = [(key, name) for key, name in _bots if key in ('izi', 'love', 'monax')]\n";
  const rows = ['ScoobyChange','Capitalist','LiteBit','Sanchez','CrazyBTC','INFINITY','Lucky','CASPER',
    'MPL BTC','VIRON','Vortex','Crypto Flow','Shaxta','iZi Ex','MonaxBTC'];
  const nodes = [
    { id: 'bot-code-all-exchangers', data: { code: source } },
    { id: 'bot-setv-format-btc', data: { assignments: [
      { id: 'izi_only_output', value: JSON.stringify([{name:'iZi Ex'},{name:'Love Exchange'},{name:'MonaxBTC'}]) },
      { variable: 'compare_read_help', value: 'Цена\n🎁 MonaxBTC: {monax_offer_note}' },
    ] } },
    { id: 'bot-setv-calc-btc', data: { assignments: rows.map(name => ({mode:'json_push',variable:'bot_compare_results',value:JSON.stringify({name})})) } },
    { id: 'bot-setv-init', data: { assignments: [{id:'izi_init_compare_mode',variable:'compare_mode',value:'bots'},{variable:'compare_title',value:'Тест'}] } },
    { id:'msg-compare-hub',data:{} }, { id:'kb-compare-hub',data:{} }, { id:'bot-msg-choose-currency',data:{} },
  ];
  const baseline = { nodes: [
    { id:'msg-compare-hub',data:{messageText:'Сравнение курсов'} },
    { id:'kb-compare-hub',data:{buttons:[{id:'btn-hub-bots'},{id:'btn-hub-sites'},{id:'btn-hub-all'}]} },
    { id:'bot-msg-choose-currency',data:{messageText:'13 обменников, около минуты'} },
  ] };
  return { data:{nodes},baseline };
}

/** Исполняем настоящий выбор очереди, чтобы MonaxBTC не получил даже стартовую команду. */
test('активны пятнадцать обработчиков с iZi и Love, без MonaxBTC и Imperia', () => {
  const {data,baseline} = fixture();
  const result = restoreAllExchangers(data,baseline);
  const source = result.data.nodes[0].data.code;
  const harness = `import ast
tree=ast.parse(${JSON.stringify(source)})
selected=[node for node in tree.body if isinstance(node,ast.Assign) and any(isinstance(target,ast.Name) and target.id in ('_bots','_DISABLED_BOTS') for target in node.targets)]
exec(compile(ast.Module(body=selected,type_ignores=[]),'<очередь>','exec'))
keys={key for key,name in _bots}
assert len(keys)==15,keys
assert {'izi','love','vortex','viron','lucky'} <= keys
assert not {'monax','imperia'} & keys
`;
  execFileSync(process.env.PYTHON ?? 'python',['-'],{input:harness,timeout:10000});
  const rows = result.data.nodes[2].data.assignments.filter(item=>item.mode==='json_push').map(item=>JSON.parse(item.value).name);
  assert.equal(rows.length,15);
  assert.ok(rows.includes('Love Exchange') && rows.includes('iZi Ex') && !rows.includes('MonaxBTC'));
  assert.ok(!result.data.nodes[1].data.assignments.some(item=>item.id==='izi_only_output'));
  assert.ok(!result.data.nodes[3].data.assignments.some(item=>item.id==='izi_init_compare_mode'));
  assert.equal(result.data.nodes[5].data.buttons.length,3);
  assert.ok(result.data.nodes[6].data.messageText.includes('15 обменников'));
});

/** Повторное применение не размножает строки, а исходный тестовый сценарий не меняется. */
test('возврат полного сравнения идемпотентен', () => {
  const {data,baseline}=fixture();
  const result=restoreAllExchangers(data,baseline);
  assert.deepEqual(restoreAllExchangers(result.data,baseline).changed,[]);
  assert.ok(data.nodes[0].data.code.includes("if key in ('izi', 'love', 'monax')"));
});
