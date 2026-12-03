/** @fileoverview Исправляет выбор СБП в Lucky и прекращает обход при отсутствии ответов. */

/** Последовательность работает только с актуальными событиями текущего обхода. */
export const luckyFlowCode = String.raw`async def _lucky():
    """Получает котировку СБП без слепого ввода суммы и подтверждения покупки."""
    _e = '@LuckyExchange_Bot'
    _ns['lucky_skip_reason'] = '⚠️ обменник не завершил расчёт'

    async def _screen(_predicate, _stage, _timeout=8):
        """Ждёт конкретный экран; отсутствие ответа прерывает оставшиеся действия."""
        _message = await _find(_e, _predicate, _timeout)
        if _message is None:
            _ns['lucky_skip_reason'] = ('⚠️ обменник не отвечает' if _stage == 'start'
                                         else '⚠️ обменник не ответил на текущий шаг')
            logging.warning(f'compare lucky: нет ответа на шаге {_stage}')
        return _message

    await _say(_e, '/start')
    _m = await _screen(lambda m: 'купить' in _bt(m).lower(), 'start', 10)
    if _m is None:
        return 0
    await _tap(_m, 'купить')
    _m = await _screen(lambda m: 'купить btc' in _bt(m).lower(), 'btc')
    if _m is None:
        return 0
    await _tap(_m, 'купить btc')
    _m = await _screen(lambda m: 'метод оплаты' in (m.text or '').lower(), 'payment')
    if _m is None:
        return 0
    # Первая кнопка Lucky — SIMCARD с комиссией 30%; сравниваем СБП или банковскую карту.
    _payment = next((name for name in ('сбп', 'т-банк', 'альфа', 'сбер') if name in _bt(_m).lower()), None)
    if _payment is None:
        _ns['lucky_skip_reason'] = '⏭ нет доступного СБП или карты'
        logging.warning('compare lucky: нет доступного СБП или карты')
        return 0
    await _tap(_m, _payment)
    _m = await _screen(lambda m: 'токен' in _bt(m).lower(), 'amount_mode')
    if _m is None:
        return 0
    await _tap(_m, 'токен')
    _m = await _screen(lambda m: 'введите сумм' in (m.text or '').lower()
                      and 'токен' in (m.text or '').lower(), 'amount')
    if _m is None:
        return 0
    await _say(_e, _amt)
    _m = await _screen(lambda m: 'введите адрес' in (m.text or '').lower()
                      and 'кошел' in (m.text or '').lower(), 'wallet')
    if _m is None:
        return 0
    await _say(_e, _W)
    _m = await _screen(lambda m: 'итого' in (m.text or '').lower(), 'quote', 12)
    if _m is None:
        return 0
    _match = re.search(r'итого\*{0,2}[^0-9]*([\d][\d\s,\xa0]*)', (_m.text or '').lower())
    if not _match:
        _ns['lucky_skip_reason'] = '⚠️ обменник не сообщил итоговую цену'
        return 0
    return _int(_match.group(1))


`;

/**
 * Меняет только обход Lucky и его сообщение об отсутствии цены.
 * @param data - Сценарий проекта с существующими нодами сравнения.
 * @returns Копия сценария и идентификаторы изменённых нод.
 */
export function patchLuckyFlow(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const code = nodes.find(node => node.id === 'bot-code-all-exchangers');
  const calc = nodes.find(node => node.id === 'bot-setv-calc-btc');
  if (!code || !calc) throw new Error('Не найдены ноды сравнения Lucky');
  const start = code.data.code.indexOf('async def _lucky():');
  const end = code.data.code.indexOf('async def _litebit():', start);
  if (start < 0 || end < 0) throw new Error('Не найдены границы обхода Lucky');
  const updated = code.data.code.slice(0, start) + luckyFlowCode + code.data.code.slice(end);
  const label = calc.data.assignments.find(item => item.variable === 'lucky_payment_label');
  if (!label) throw new Error('Не найдена подпись цены Lucky');
  const changed = [];
  if (updated !== code.data.code) { code.data.code = updated; changed.push(code.id); }
  if (label.falseValue !== '{lucky_skip_reason}') { label.falseValue = '{lucky_skip_reason}'; changed.push(calc.id); }
  return { data: next, changed };
}
