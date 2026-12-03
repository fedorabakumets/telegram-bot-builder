/** @fileoverview Стабилизирует Crypto Flow при редактировании меню и устаревании callback-кнопок. */

/** Диалог использует только текущие события и останавливается на предварительном расчёте. */
export const cryptoFlowCode = String.raw`async def _cf():
    """Получает цену Crypto Flow, не повторяя неопределённо завершившиеся нажатия."""
    from datetime import datetime as _cf_datetime
    _e = '@Crypto_Flow_exchange_bot'
    _started = int(_time.time()) - 1
    _comparison_cache.pop(_e, None)
    _ns['cf_skip_reason'] = '⚠️ обменник не завершил расчёт'

    def _fresh(_message):
        """Отбрасывает события прошлого обхода, сохраняя свежие правки старого сообщения."""
        _stamp = getattr(_message, 'edit_date', None) or getattr(_message, 'date', None)
        if _stamp is None:
            return False
        try:
            _value = _stamp.timestamp() if hasattr(_stamp, 'timestamp') else _cf_datetime.fromisoformat(str(_stamp).replace('Z', '+00:00')).timestamp()
            return _value >= _started
        except (TypeError, ValueError, OverflowError):
            return False

    async def _screen(_predicate, _stage, _timeout=12):
        """Ждёт нужный свежий экран вместо любого похожего сообщения из кэша."""
        _deadline = _time.time() + _timeout
        while _time.time() < _deadline:
            for _message in await _comparison_messages(_e, limit=16):
                if _message.out or not _fresh(_message):
                    continue
                _text = (_message.text or '').lower()
                if 'минимальн' in _text and 'попробуйте ввести другую сумму' in _text:
                    _ns['cf_skip_reason'] = '⏭ сумма ниже лимита обменника'
                    return None
                if _predicate(_message):
                    return _message
            await asyncio.sleep(.3)
        _ns['cf_skip_reason'] = '⚠️ обменник не ответил на текущий шаг'
        logging.warning(f'compare cf: нет ответа на шаге {_stage}')
        return None

    async def _click(_message, _needle):
        """Повторяет только заведомо ненажатую устаревшую кнопку, не повторяя таймауты."""
        for _attempt in range(2):
            try:
                logging.info(f'compare cf: click {_needle!r} message_id={_message.id}')
                return bool(await _tap(_message, _needle))
            except Exception as _error:
                _code = getattr(_error, 'code', None)
                if isinstance(_error, asyncio.TimeoutError) or _code in ('BROKER_TIMEOUT', 'TELEGRAM_FAILED'):
                    # Callback может уже изменить меню, даже если Telegram не прислал подтверждение.
                    logging.warning('compare cf: callback без подтверждения; проверяю следующий экран')
                    return True
                if _code != 'BUTTON_NOT_FOUND' or _attempt:
                    raise
                logging.warning(f'compare cf: обновляю устаревшую кнопку message_id={_message.id}')
                _current = await client.get_messages(_e, ids=_message.id)
                if isinstance(_current, (list, tuple)):
                    _current = _current[0] if _current else None
                _comparison_cache.get(_e, {}).pop(_message.id, None)
                if _current is not None and _fresh(_current):
                    _current._comparison_received_at = _time.monotonic()
                    _comparison_cache.setdefault(_e, {})[_current.id] = _current
                if _current is None or not _fresh(_current) or _needle not in _bt(_current).lower():
                    _current = await _screen(lambda m: _needle in _bt(m).lower(), 'refresh_button')
                if _current is None:
                    return False
                _message = _current
        return False

    _sent = await _say(_e, '/start')
    logging.info(f'compare cf: /start message_id={_sent}')
    _message = await _screen(lambda m: any((b.text or '').strip().lower() == '🪙 btc'
                                         for row in (m.buttons or []) for b in row), 'currency')
    if _message is None or not await _click(_message, '🪙 btc'):
        return 0
    _message = await _screen(lambda m: 'купить btc' in _bt(m).lower(), 'buy')
    if _message is None or not await _click(_message, 'купить btc'):
        return 0
    _message = await _screen(lambda m: 'введите' in (m.text or '').lower()
                            and 'количество btc' in (m.text or '').lower(), 'amount')
    if _message is None:
        return 0
    await _say(_e, _amt)
    _message = await _screen(lambda m: 'заплатите' in (m.text or '').lower()
                            and 'получите' in (m.text or '').lower(), 'quote', 18)
    if _message is None:
        return 0
    _text = (_message.text or '').lower()
    _pay = re.search(r'заплатите[^\d]*([\d][\d\s\xa0]*(?:[.,]\d+)?)\s*(?:rub|₽)', _text)
    _btc = re.search(r'получите[^\d]*([\d]+(?:[.,][\d]+)?)\s*btc', _text)
    if not _pay or not _btc or abs(float(_btc.group(1).replace(',', '.')) - float(_amt)) > 1e-9:
        _ns['cf_skip_reason'] = '⚠️ ответ обменника не соответствует запрошенной сумме'
        return 0
    return int(round(float(re.sub(r'[\s\xa0]', '', _pay.group(1)).replace(',', '.'))))


`;

/**
 * Меняет только обход Crypto Flow и понятную причину отсутствия его цены.
 * @param data - Актуальный сценарий проекта.
 * @returns Копия сценария и идентификаторы изменённых нод.
 */
export function patchCryptoFlowDialog(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const node = nodes.find(item => item.id === 'bot-code-all-exchangers');
  const calc = nodes.find(item => item.id === 'bot-setv-calc-btc');
  if (!node || !calc) throw new Error('Не найдены ноды сравнения Crypto Flow');
  if (node.data.code.includes('async def _cf():')) return {data:next,changed:[]};
  const anchor = 'async def _love():';
  if (!node.data.code.includes(anchor)) throw new Error('Не найдена точка подключения обработчика');
  node.data.code = node.data.code.replace(anchor,cryptoFlowCode+anchor)
    .replace(/^_fns = \{/m,"_fns = {'cf': _cf, ");
  const config = node.data.code.match(/^\s*'cf':[^\n]*$/m)?.[0];
  if (!config) throw new Error('Не найдена конфигурация Crypto Flow');
  node.data.code = node.data.code.replace(config, /'to':\s*\d+/.test(config)
    ? config.replace(/'to':\s*\d+/,"'to': 75") : config.replace(/}\s*,?$/,", 'to': 75},"));
  const label = calc.data.assignments.find(item=>item.variable==='cf_payment_label');
  if (!label) throw new Error('Не найдена подпись цены Crypto Flow');
  label.falseValue = '{cf_skip_reason}';
  return {data:next,changed:[node.id,calc.id]};
}
