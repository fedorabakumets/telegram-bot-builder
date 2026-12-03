/** @fileoverview Подключает MonaxBTC к тестовому сравнению iZi Ex и Love Exchange. */

/** Обработчик читает детали заявки, сохраняя условия аккаунта без подтверждения оплаты. */
export const monaxFlowCode = String.raw`async def _monax():
    """Получает цену СБП за заданное количество BTC и примечание о первом обмене."""
    _e = '@MonaxBTC_bot'
    _ns['monax_skip_reason'] = '⚠️ обменник не завершил расчёт'
    _ns['monax_offer_note'] = 'условия текущего аккаунта'

    async def _screen(_predicate, _stage):
        """Ожидает актуальный экран, различая одинаковые кнопки выбора BTC."""
        def _blocked(message):
            """Распознаёт явный отказ обменника для аккаунта опроса."""
            _text = (message.text or '').lower()
            return 'аккаунт заблокирован' in _text or 'доступ к боту ограничен' in _text
        _message = await _find(_e, lambda m: _predicate(m) or _blocked(m), 12)
        if _message is not None and _blocked(_message):
            _ns['monax_skip_reason'] = '⛔ аккаунт опроса заблокирован обменником'
            _ns['monax_offer_note'] = 'котировка недоступна — рабочий аккаунт заблокирован'
            logging.warning('compare monax: аккаунт опроса заблокирован обменником')
            return None
        if _message is None:
            _ns['monax_skip_reason'] = '⚠️ обменник не ответил на текущий шаг'
            logging.warning(f'compare monax: нет ответа на шаге {_stage}')
        return _message

    await _say(_e, '/start')
    _message = await _screen(lambda m: 'купить' in _bt(m).lower(), 'buy')
    if _message is None or not await _tap(_message, 'купить'):
        return 0
    _message = await _screen(lambda m: 'выберите валюту' in (m.text or '').lower()
                            and 'btc' in _bt(m).lower(), 'currency')
    if _message is None or not await _tap(_message, 'btc'):
        return 0
    _message = await _screen(lambda m: 'как вы хотите ввести сумму' in (m.text or '').lower()
                            and 'btc' in _bt(m).lower(), 'amount_mode')
    if _message is None or not await _tap(_message, 'btc'):
        return 0
    _message = await _screen(lambda m: 'введите сумму в btc' in (m.text or '').lower(), 'amount')
    if _message is None:
        return 0
    await _say(_e, _amt)
    _message = await _screen(lambda m: 'выберите способ оплаты' in (m.text or '').lower()
                            and 'сбп' in _bt(m).lower(), 'payment')
    if _message is None or not await _tap(_message, 'сбп'):
        return 0
    _message = await _screen(lambda m: 'адрес btc' in (m.text or '').lower()
                            and any(word in (m.text or '').lower() for word in ('пришли', 'введи')), 'wallet')
    if _message is None:
        return 0
    await _say(_e, _W)
    _message = await _screen(lambda m: 'сумма покупки' in (m.text or '').lower()
                            and 'к оплате' in (m.text or '').lower() and 'сбп' in (m.text or '').lower(), 'quote')
    if _message is None:
        return 0
    _text = (_message.text or '').lower()
    _btc = re.search(r'сумма покупки[^\d]*([\d]+(?:[.,][\d]+)?)\s*btc', _text)
    _payment = re.search(r'к оплате[^\d]*([\d][\d\s\xa0]*)\s*(?:rub|₽)', _text)
    if not _btc or not _payment or abs(float(_btc.group(1).replace(',', '.')) - float(_amt)) > 1e-9:
        _ns['monax_skip_reason'] = '⚠️ ответ обменника не соответствует запрошенной сумме'
        return 0
    _first = re.search(r'первый обмен\s*:\s*(\d+(?:[.,]\d+)?%)', _text)
    if _first:
        _ns['monax_offer_note'] = 'Первый обмен: ' + _first.group(1)
    return _int(_payment.group(1))


`;

/**
 * Расширяет текущий тест до трёх обменников, сохраняя отключённые настройки.
 * @param data - Актуальные данные проекта из базы.
 * @returns Копия проекта и идентификаторы изменённых нод.
 */
export function patchMonaxTrio(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  /**
   * Получает ноду, формат которой уже используется в рабочем сценарии.
   * @param id - Идентификатор ноды.
   * @returns Нода проекта.
   */
  const get = id => {
    const node = nodes.find(item => item.id === id);
    if (!node) throw new Error(`Не найдена нода ${id}`);
    return node;
  };
  const code = get('bot-code-all-exchangers');
  if (code.data.code.includes('async def _monax():')) {
    const start = code.data.code.indexOf('async def _monax():');
    const end = code.data.code.indexOf('async def _love():', start);
    if (end < 0) throw new Error('Не найдена граница обработчика MonaxBTC');
    const updated = code.data.code.slice(0, start) + monaxFlowCode + code.data.code.slice(end);
    const changed = updated !== code.data.code;
    code.data.code = updated;
    return { data: next, changed: changed ? [code.id] : [] };
  }
  let source = code.data.code;
  if (!source.includes("if key in ('izi', 'love')")) throw new Error('Ожидался тест iZi Ex и Love Exchange');
  source = source.replace('_CFG = {', "_CFG = {\n    'monax': {'e': '@MonaxBTC_bot', 'to': 90},");
  source = source.replace(/^_bots = \[(.*)\]$/m, "_bots = [$1, ('monax', 'MonaxBTC')]");
  source = source.replace("if key in ('izi', 'love')", "if key in ('izi', 'love', 'monax')");
  source = source.replace('async def _love():', monaxFlowCode + 'async def _love():');
  source = source.replace("_fns = {'love':", "_fns = {'monax': _monax, 'love':");
  source = source.replace('# Сброс результатов текущего запроса', "_ns.update(monax_payment=0, monax_btc=0, monax_rate=0, monax_skip_reason='⚠️ нет данных', monax_offer_note='условия текущего аккаунта')\n# Сброс результатов текущего запроса");
  code.data.code = source;
  const init = get('bot-setv-init');
  for (const [variable, value] of Object.entries({ monax_payment: '0', monax_btc: '0', monax_rate: '0',
    monax_skip_reason: '⚠️ нет данных', monax_offer_note: 'условия текущего аккаунта' })) {
    init.data.assignments.push({ id: `monax_init_${variable}`, variable, mode: 'text', value });
  }
  init.data.assignments.find(item => item.variable === 'compare_title').value = '💱 Тест iZi Ex, Love Exchange и MonaxBTC';
  const calc = get('bot-setv-calc-btc');
  const fields = calc.data.assignments.filter(item => item.variable?.startsWith('lucky_') && item.mode !== 'json_push');
  calc.data.assignments.push(...fields.map(item => JSON.parse(JSON.stringify(item).replaceAll('lucky', 'monax'))));
  const format = get('bot-setv-format-btc');
  const output = format.data.assignments.find(item => item.id === 'izi_only_output');
  if (!output) throw new Error('Не найдена фильтрация тестовых строк');
  const item = { name: 'MonaxBTC', marker: '{monax_marker}', url: 'https://t.me/MonaxBTC_bot?start=ref_8913602387',
    rate: '{monax_display_rate}', btc: '{monax_btc}', payment_label: '{monax_payment_label}', commission_label: '{monax_commission_label}',
    raw_rate: '{monax_comm_rate_fmt}', sort_key: '{monax_sort_key}', type: '🤖' };
  const rows = JSON.parse(output.value); rows.push(item); output.value = JSON.stringify(rows);
  calc.data.assignments.push({ id: 'monax_push', variable: 'bot_compare_results', mode: 'json_push', value: JSON.stringify(item), skipIfEmpty: '' });
  format.data.assignments.find(entry => entry.variable === 'compare_read_help').value += '\n🎁 MonaxBTC: {monax_offer_note}';
  get('msg-compare-hub').data.messageText = '💱 <b>Тест трёх обменников</b>\n\niZi Ex, Love Exchange и MonaxBTC. Остальные настройки сохранены.';
  get('kb-compare-hub').data.buttons.find(item => item.id === 'btn-hub-bots').text = '🤖 Сравнить три обменника';
  const ask = get('bot-msg-choose-currency');
  ask.data.messageText = ask.data.messageText.replace('Тестовый опрос iZi Ex и Love Exchange.', 'Тестовый опрос iZi Ex, Love Exchange и MonaxBTC.');
  return { data: next, changed: [code.id, init.id, calc.id, format.id, 'msg-compare-hub', 'kb-compare-hub', ask.id] };
}
