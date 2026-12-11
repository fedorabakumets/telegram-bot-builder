/** @fileoverview Включает совместный тест Love Exchange и iZi Ex без остальных обменников. */

/** Обработчик останавливается на котировке в кнопках и не создаёт платёжную заявку. */
export const loveFlowCode = String.raw`async def _love():
    """Читает цену СБП за текущую сумму BTC у актуального бота Love Exchange."""
    _e = '@LoveExchangeBtc_bot'
    _ns['love_skip_reason'] = '⚠️ обменник не завершил расчёт'

    async def _screen(_predicate, _stage, _timeout=10):
        """Ждёт свежий экран текущего обхода, не используя историю."""
        _message = await _find(_e, _predicate, _timeout)
        if _message is None:
            _ns['love_skip_reason'] = '⚠️ обменник не ответил на текущий шаг'
            logging.warning(f'compare love: нет ответа на шаге {_stage}')
        return _message

    await _say(_e, '/start')
    _message = await _screen(lambda m: 'купить втс' in _bt(m).lower(), 'buy')
    if _message is None or not await _tap(_message, 'купить втс'):
        return 0
    _message = await _screen(lambda m: 'сумм' in (m.text or '').lower()
                            and any(word in (m.text or '').lower() for word in ('укажи', 'введи')), 'amount')
    if _message is None:
        return 0
    await _say(_e, _amt)
    _message = await _screen(lambda m: re.search(r'сбп\s*([\d][\d\s\xa0]*)\s*₽', _bt(m).lower()), 'quote', 30)
    if _message is None:
        return 0
    _btc = re.search(r'вы ввели[^\d]*([\d]+(?:[.,][\d]+)?)\s*btc', (_message.text or '').lower())
    if not _btc or abs(float(_btc.group(1).replace(',', '.')) - float(_amt)) > 1e-9:
        _ns['love_skip_reason'] = '⚠️ ответ обменника не соответствует запрошенной сумме'
        return 0
    # Эквивалент в тексте не является ценой покупки; берём только кнопку СБП.
    _payment = re.search(r'сбп\s*([\d][\d\s\xa0]*)\s*₽', _bt(_message).lower())
    return _int(_payment.group(1)) if _payment else 0


`;

/**
 * Добавляет Love к изолированному iZi Ex, сохраняя выключенные обработчики.
 * @param data - Прочитанный актуальный сценарий проекта.
 * @returns Копия проекта и идентификаторы изменённых нод.
 */
export function patchLoveAndIzi(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  /**
   * Получает существующую ноду по идентификатору.
   * @param id - Идентификатор ноды.
   * @returns Нода проекта.
   */
  const get = id => {
    const node = nodes.find(item => item.id === id);
    if (!node) throw new Error(`Не найдена нода ${id}`);
    return node;
  };
  const node = get('bot-code-all-exchangers');
  if (node.data.code.includes('async def _love():')) return { data: next, changed: [] };
  let code = node.data.code;
  if (!code.includes("if key == 'izi'")) throw new Error('Ожидался изолированный тест iZi Ex');
  code = code.replace("'@Exchange_Love_Bot'", "'@LoveExchangeBtc_bot'");
  code = code.replace("_DISABLED_BOTS = {'love', 'imperia'}", "_DISABLED_BOTS = {'imperia'}");
  code = code.replace("if key == 'izi'", "if key in ('izi', 'love')");
  code = code.replace('# Временная изоляция iZi Ex:', '# Временная изоляция iZi Ex и Love Exchange:');
  code = code.replace('async def _izi():', loveFlowCode + 'async def _izi():');
  code = code.replace("_fns = {'izi':", "_fns = {'love': _love, 'izi':");
  node.data.code = code;
  const init = get('bot-setv-init');
  init.data.assignments.find(item => item.variable === 'compare_title').value = '💱 Тест iZi Ex и Love Exchange';
  const calc = get('bot-setv-calc-btc');
  calc.data.assignments.find(item => item.variable === 'love_payment_label').falseValue = '{love_skip_reason}';
  const output = get('bot-setv-format-btc').data.assignments.find(item => item.id === 'izi_only_output');
  if (!output) throw new Error('Не найдена временная фильтрация результата');
  const rows = JSON.parse(output.value);
  rows.push({ name: 'Love Exchange', marker: '{love_marker}', url: 'https://t.me/LoveExchangeBtc_bot?start=ref_8913602387',
    rate: '{love_display_rate}', btc: '{love_btc}', payment_label: '{love_payment_label}', commission_label: '{love_commission_label}',
    raw_rate: '{love_comm_rate_fmt}', sort_key: '{love_sort_key}', type: '🤖' });
  output.value = JSON.stringify(rows);
  get('msg-compare-hub').data.messageText = '💱 <b>Тест iZi Ex и Love Exchange</b>\n\nВременно сравниваются только эти два обменника. Остальные настройки сохранены.';
  get('kb-compare-hub').data.buttons.find(item => item.id === 'btn-hub-bots').text = '🤖 Сравнить iZi Ex и Love';
  const ask = get('bot-msg-choose-currency');
  ask.data.messageText = ask.data.messageText.replace('Тестовый опрос только iZi Ex.', 'Тестовый опрос iZi Ex и Love Exchange.');
  return { data: next, changed: [node.id, init.id, calc.id, 'bot-setv-format-btc', 'msg-compare-hub', 'kb-compare-hub', ask.id] };
}
