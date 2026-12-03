/** @fileoverview Возвращает полный опрос с iZi Ex и Love Exchange, исключая MonaxBTC. */

/**
 * Снимает тестовую изоляцию и восстанавливает меню по резервной копии до тестов.
 * @param data - Текущий сценарий проекта.
 * @param baseline - Сценарий до временной изоляции обменников.
 * @returns Копия проекта и идентификаторы изменённых нод.
 */
export function restoreAllExchangers(data, baseline) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const originals = baseline.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? baseline.nodes ?? [];
  const before = new Map(nodes.map(node => [node.id, JSON.stringify(node)]));
  /**
   * Получает существующую ноду выбранного сценария.
   * @param id - Идентификатор ноды.
   * @param source - Набор нод текущего сценария либо резервной копии.
   * @returns Нода сценария.
   */
  const get = (id, source = nodes) => {
    const node = source.find(item => item.id === id);
    if (!node) throw new Error(`Не найдена нода ${id}`);
    return node;
  };
  const code = get('bot-code-all-exchangers');
  const filter = "_bots = [(key, name) for key, name in _bots if key in ('izi', 'love', 'monax')]\n";
  if (!code.data.code.includes(filter) && !code.data.code.includes("_DISABLED_BOTS = {'imperia', 'monax'}")) {
    throw new Error('Неизвестный режим ограничения опроса');
  }
  code.data.code = code.data.code.replace(filter, '')
    .replace(/^# Временная изоляция[^\n]*\n/m, '')
    .replace('# Love временно исключён из опроса; конфигурация сохранена для возврата',
      '# Imperia и MonaxBTC временно исключены; обработчики сохранены для возврата')
    .replace(/^_DISABLED_BOTS = .*$/m, "_DISABLED_BOTS = {'imperia', 'monax'}");
  const format = get('bot-setv-format-btc');
  const override = format.data.assignments.find(item => item.id === 'izi_only_output');
  const love = override && JSON.parse(override.value).find(item => item.name === 'Love Exchange');
  format.data.assignments = format.data.assignments.filter(item => item.id !== 'izi_only_output');
  const help = format.data.assignments.find(item => item.variable === 'compare_read_help');
  if (help) help.value = help.value.replace(/\n🎁 MonaxBTC:[^\n]*/g, '');
  const calc = get('bot-setv-calc-btc');
  calc.data.assignments = calc.data.assignments.filter(item => !(item.mode === 'json_push'
    && item.variable === 'bot_compare_results' && JSON.parse(item.value).name === 'MonaxBTC'));
  if (!calc.data.assignments.some(item => item.mode === 'json_push' && JSON.parse(item.value).name === 'Love Exchange')) {
    if (!love) throw new Error('Не найдена строка актуального Love Exchange');
    calc.data.assignments.push({ id: 'love_current_push', variable: 'bot_compare_results',
      mode: 'json_push', value: JSON.stringify(love), skipIfEmpty: '' });
  }
  const init = get('bot-setv-init');
  init.data.assignments = init.data.assignments.filter(item => item.id !== 'izi_init_compare_mode');
  const title = init.data.assignments.find(item => item.variable === 'compare_title');
  if (title) title.value = '💱 Сравнение курсов';
  for (const id of ['msg-compare-hub', 'kb-compare-hub', 'bot-msg-choose-currency']) {
    get(id).data = structuredClone(get(id, originals).data);
  }
  const ask = get('bot-msg-choose-currency');
  ask.data.messageText = ask.data.messageText.replace('13 обменников', '15 обменников')
    .replace('около минуты', 'около двух минут');
  return { data: next, changed: nodes.filter(node => JSON.stringify(node) !== before.get(node.id)).map(node => node.id) };
}
