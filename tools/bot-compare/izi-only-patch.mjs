/** @fileoverview Подключает котировку iZi Ex и временно изолирует её от остальных обменников. */

/** Сценарий читает только ответы текущего обхода и останавливается перед подтверждением. */
export const iziFlowCode = String.raw`async def _izi():
    """Получает окончательную цену СБП за запрошенный объём BTC."""
    _e = '@izi_ex_bot'
    _ns['izi_skip_reason'] = '⚠️ обменник не завершил расчёт'

    async def _screen(_predicate, _stage):
        """Ожидает нужный экран без чтения старой истории диалога."""
        _message = await _find(_e, _predicate, 10)
        if _message is None:
            _ns['izi_skip_reason'] = '⚠️ обменник не ответил на текущий шаг'
            logging.warning(f'compare izi: нет ответа на шаге {_stage}')
        return _message

    await _say(_e, '/start')
    for _stage, _needle in [('buy', 'купить'), ('btc', 'btc'), ('pay', 'сбп ру'), ('mode', 'в btc')]:
        _message = await _screen(lambda m: _needle in _bt(m).lower(), _stage)
        if _message is None or not await _tap(_message, _needle):
            return 0
        logging.info(f'compare izi: шаг {_stage}')
    _message = await _screen(lambda m: 'введите' in (m.text or '').lower()
                            and 'сумм' in (m.text or '').lower() and 'btc' in (m.text or '').lower(), 'amount')
    if _message is None:
        return 0
    await _say(_e, _amt)
    _message = await _screen(lambda m: 'введите адрес' in (m.text or '').lower()
                            and 'кошел' in (m.text or '').lower(), 'wallet')
    if _message is None:
        return 0
    await _say(_e, _W)
    _message = await _screen(lambda m: 'вы платите' in (m.text or '').lower()
                            and 'вы получите' in (m.text or '').lower(), 'quote')
    if _message is None:
        return 0
    _text = (_message.text or '').lower()
    _pay = re.search(r'вы платите[^\d]*([\d][\d\s\xa0]*)\s*₽', _text)
    _btc = re.search(r'вы получите[^\d]*([\d]+(?:[.,][\d]+)?)\s*btc', _text)
    if not _pay or not _btc or abs(float(_btc.group(1).replace(',', '.')) - float(_amt)) > 1e-9:
        _ns['izi_skip_reason'] = '⚠️ ответ обменника не соответствует запрошенной сумме'
        return 0
    return _int(_pay.group(1))


`;

/**
 * Добавляет iZi Ex, оставляя прежние обработчики и расчёты для последующего возврата.
 * @param data - Сценарий проекта из живой базы.
 * @returns Копия проекта и идентификаторы изменённых нод.
 */
export function patchIziOnly(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  /**
   * Получает существующую ноду без создания несовместимого формата данных.
   * @param id - Идентификатор ноды.
   * @returns Рабочая нода сценария.
   */
  const get = id => {
    const node = nodes.find(item => item.id === id);
    if (!node) throw new Error(`Не найдена нода ${id}`);
    return node;
  };
  const code = get('bot-code-all-exchangers');
  if (code.data.code.includes('# Временная изоляция iZi Ex')) return { data: next, changed: [] };
  let source = code.data.code;
  source = source.replace('_CFG = {', "_CFG = {\n    'izi': {'e': '@izi_ex_bot', 'to': 70},");
  source = source.replace(/^_bots = \[(.*)\]$/m, "_bots = [$1, ('izi', 'iZi Ex')]");
  const selection = '_bots = [(key, name) for key, name in _bots if key not in _DISABLED_BOTS]';
  if (!source.includes(selection)) throw new Error('Изменилась структура списка опроса');
  source = source.replace(selection, selection + "\n# Временная изоляция iZi Ex: удалите этот фильтр для возврата остальных.\n_bots = [(key, name) for key, name in _bots if key == 'izi']");
  source = source.replace('async def _lucky():', iziFlowCode + 'async def _lucky():');
  source = source.replace("_fns = {'lucky':", "_fns = {'izi': _izi, 'lucky':");
  const reset = '# Сброс результатов текущего запроса';
  if (!source.includes(reset)) throw new Error('Не найдена защита от старых результатов');
  source = source.replace(reset, "_ns.update(izi_payment=0, izi_btc=0, izi_rate=0, izi_skip_reason='⚠️ нет данных', compare_results_arr='[]')\n" + reset);
  code.data.code = source;

  const init = get('bot-setv-init');
  for (const [variable, value] of Object.entries({ izi_payment: '0', izi_btc: '0', izi_rate: '0',
    izi_skip_reason: '⚠️ нет данных', compare_results_arr: '[]', compare_mode: 'bots',
    compare_title: '💱 Тест iZi Ex' })) {
    const existing = init.data.assignments.find(item => item.variable === variable);
    const assignment = { id: existing?.id ?? `izi_init_${variable}`, variable, mode: 'text', value };
    if (existing) Object.assign(existing, assignment); else init.data.assignments.push(assignment);
  }
  const calc = get('bot-setv-calc-btc');
  const lucky = calc.data.assignments.filter(item => item.variable?.startsWith('lucky_') && item.mode !== 'json_push');
  const izi = lucky.map(item => JSON.parse(JSON.stringify(item).replaceAll('lucky', 'izi')));
  const commission = izi.find(item => item.variable === 'izi_commission_label');
  commission.value = 'включена в курс';
  calc.data.assignments.push(...izi);
  const item = { name: 'iZi Ex', marker: '{izi_marker}', url: 'https://t.me/izi_ex_bot?start=ad_torlinkbot',
    rate: '{izi_display_rate}', btc: '{izi_btc}', payment_label: '{izi_payment_label}',
    commission_label: '{izi_commission_label}', raw_rate: '{izi_comm_rate_fmt}', sort_key: '{izi_sort_key}', type: '🤖' };
  const row = { id: 'izi_push', variable: 'bot_compare_results', mode: 'json_push', value: JSON.stringify(item), skipIfEmpty: '' };
  calc.data.assignments.push(row);
  /** Отдельное назначение отключает только вывод чужих строк; сами расчёты сохранены. */
  const format = get('bot-setv-format-btc');
  format.data.assignments.unshift({ id: 'izi_only_output', variable: 'bot_compare_results', mode: 'text', value: JSON.stringify([item]) });
  const hub = get('msg-compare-hub');
  hub.data.messageText = '💱 <b>Тест iZi Ex</b>\n\nВременно опрашивается только iZi Ex. Остальные обменники сохранены для обратного включения.';
  const keyboard = get('kb-compare-hub');
  keyboard.data.buttons = keyboard.data.buttons.filter(button => ['btn-hub-bots', 'btn-hub-back'].includes(button.id));
  keyboard.data.buttons.find(button => button.id === 'btn-hub-bots').text = '🤖 Проверить iZi Ex';
  keyboard.data.keyboardLayout.rows = keyboard.data.buttons.map(button => ({ buttonIds: [button.id] }));
  get('bot-msg-choose-currency').data.messageText = '{compare_title}\n📊 <b>СБП/Карта → Bitcoin</b>\n\n<b>Как задать сумму?</b>\n\n💰 <b>В рублях</b> — сколько готовы потратить\n₿ <b>В BTC</b> — сколько хотите получить\n\n<i>Тестовый опрос только iZi Ex.</i>';
  return { data: next, changed: [code.id, init.id, calc.id, format.id, hub.id, keyboard.id, 'bot-msg-choose-currency'] };
}
