/** @fileoverview Нормализует десятичную запятую перед проверкой введённой суммы BTC. */

/**
 * Подключает замену запятой на точку к обоим переходам текстового ввода.
 * @param data - Актуальный сценарий проекта обменников.
 * @returns Копия сценария с нормализацией суммы до числовой проверки.
 */
export function patchBtcDecimalInput(data) {
  const next=structuredClone(data);
  const sheet=next.sheets.find(s=>s.nodes.some(n=>n.id==='bot-input-amount-btc'));
  const input=sheet?.nodes.find(n=>n.id==='bot-input-amount-btc');
  const sample=next.sheets.flatMap(s=>s.nodes).find(n=>n.id==='bot-setv-btc-001');
  if(!input || !sample) throw new Error('Не найдены рабочие ноды ввода BTC');
  const id='bot-setv-normalize-btc-input';
  if(!sheet.nodes.some(n=>n.id===id)) {
    const node=structuredClone(sample);
    node.id=id;
    node.position={x:input.position.x+220,y:input.position.y};
    node.data.assignments=[{id:'btc-decimal-comma',mode:'str_replace',variable:'user_btc',value:',',replaceWith:'.'}];
    node.data.autoTransitionTo='bot-cond-validate-btc';
    node.data.enableAutoTransition=true;
    sheet.nodes.push(node);
  }
  input.data.autoTransitionTo=id;
  input.data.inputTargetNodeId=id;
  return next;
}
