/** @fileoverview Исключает старые цены из сценария сравнения при сбое подписки и таймауте. */

/**
 * Переносит снимки строк в конец расчёта, чтобы они содержали свежие маркеры и ключи сортировки.
 * @param data - Сценарий проекта с существующей нодой расчёта.
 * @returns Копия сценария и идентификатор изменённой ноды либо пустой список.
 */
export function patchCalcResultOrder(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const calc = nodes.find(node => node.id === 'bot-setv-calc-btc');
  if (!calc) throw new Error('Не найдена нода расчёта результатов');
  const original = calc.data.assignments;
  /**
   * Определяет назначение, которое сохраняет строку итогового сравнения.
   * @param item - Назначение существующей ноды.
   * @returns Нужно ли перенести запись после вычислений.
   */
  const isResult = item => item.mode === 'json_push' && item.variable === 'bot_compare_results';
  const ordered = [...original.filter(item => !isResult(item)), ...original.filter(isResult)];
  const changed = ordered.some((item, index) => item !== original[index]);
  calc.data.assignments = ordered;
  return { data: next, changed: changed ? [calc.id] : [] };
}

/**
 * Добавляет полный сброс результата и ограничивает ожидание общего аккаунта.
 * @param data - Прочитанный сценарий проекта без токенов.
 * @returns Копия сценария и идентификаторы изменённых нод.
 */
export function patchFreshComparisonResults(data) {
  const next = structuredClone(data);
  const nodes = next.sheets?.flatMap(sheet => sheet.nodes ?? []) ?? next.nodes ?? [];
  const code = nodes.find(node => node.id === 'bot-code-all-exchangers');
  const init = nodes.find(node => node.id === 'bot-setv-init');
  if (!code || !init) throw new Error('Не найдены ноды запуска сравнения');
  const clearProgress = `    _ns['compare_in_progress'] = '0'
    # Внешняя отмена обходит сохранение пространства имён в общем раннере.
    try:
        await set_user_var(user_id, 'compare_in_progress', '0')
    except Exception as _comparison_save_error:
        logging.error(f'compare: не удалось снять флаг опроса: {_comparison_save_error}')
`;
  if (code.data.code.includes('# Сброс результатов текущего запроса')) {
    if (code.data.code.includes("await set_user_var(user_id, 'compare_in_progress', '0')")) return { data: next, changed: [] };
    code.data.code = code.data.code.replace("    _ns['compare_in_progress'] = '0'\n", clearProgress);
    return { data: next, changed: [code.id] };
  }
  /** Маркеры занимают несколько строк и должны совпадать при любом формате переноса. */
  const source = code.data.code.replace(/\r\n/g, '\n');
  const config = source.match(/^_bots = \[(.*)\]$/m)?.[1];
  if (!config) throw new Error('Не найден список обменников');
  const keys = [...config.matchAll(/\('([^']+)',/g)].map(match => match[1]);
  const defaults = {};
  /** Собираем служебные поля по реальным назначениям существующих нод. */
  for (const node of nodes) for (const assignment of node.data?.assignments ?? []) {
    const name = assignment.variable;
    if (!keys.some(key => name?.startsWith(`${key}_`))) continue;
    if (/payment|commission|_btc(?:_|$)|_rate(?:_|$)|sort_key|display_rate|marker|skip_reason/.test(name)) {
      defaults[name] = /label|skip_reason/.test(name) ? '⚠️ нет данных' : /marker/.test(name) ? '⚠️' : '0';
    }
  }
  /** Покрываем также выходы опроса, которые не представлены отдельными назначениями. */
  for (const key of keys) {
    for (const suffix of ['payment', 'btc', 'rate']) defaults[`${key}_${suffix}`] = '0';
    defaults[`btc_flag_${key}`] = '⚠️';
    defaults[`${key}_skip_reason`] = '⚠️ нет данных';
  }
  Object.assign(defaults, {
    vortex_payment_raw: '0', sanchez_payment_rub: '0', cf_payment_rub: '0',
    compare_min_pay: '0', compare_max_pay: '0', compare_savings: '0',
    compare_summary: '⚠️ Пока нет доступных цен. Сравнить стоимость и рассчитать экономию невозможно.',
    compare_limit_notice: '', bot_compare_results: '[]', bot_rates_text: '',
  });
  /** До проверки согласованности рублёвого ввода показываем только выбранную сумму BTC. */
  const header = init.data.assignments.find(item => item.variable === 'compare_btc_rate_line');
  if (header) Object.assign(header, { mode: 'text', value: '₿ Сумма: <b>{user_btc} BTC</b>' });
  for (const [variable, value] of Object.entries(defaults)) {
    const existing = init.data.assignments.find(item => item.variable === variable);
    const assignment = { id: existing?.id ?? `fresh_${variable}`, variable, mode: 'text', value };
    if (existing) Object.assign(existing, assignment);
    else init.data.assignments.push(assignment);
  }
  const reset = '# Сброс результатов текущего запроса: прежние цены не являются ответом Telegram.\n'
    + Object.entries(defaults).map(([name, value]) => `_ns[${JSON.stringify(name)}] = ${JSON.stringify(value)}`).join('\n')
    + '\n';
  const begin = source.indexOf('await _prog()\n_comparison_bindings = []');
  if (begin < 0) throw new Error('Не найдено начало подписки на события');
  const headerGuard = `# Рубли в заголовке допустимы только при совпадении с текущим запросом BTC.
_ns['compare_btc_rate_line'] = f'₿ Сумма: <b>{_amt} BTC</b>'
try:
    _header_rub = float(str(user_data.get('user_amount') or '0').replace(' ', '').replace(',', '.'))
    _header_rate = float(str(user_data.get('btc_rub') or '0').replace(' ', '').replace(',', '.'))
    if (user_data.get('rate_source') == 'coingecko' and _header_rub > 0 and _header_rate > 0
            and abs(round(_header_rub / _header_rate, 8) - float(_amt)) < 0.000000005):
        _header_rub_text = format(_header_rub, ',.0f').replace(',', ' ')
        _header_rate_text = format(_header_rate, ',.0f').replace(',', ' ')
        _ns['compare_btc_rate_line'] = (f'💰 {_header_rub_text} ₽ → ₿ <b>{_amt} BTC</b>\\n'
            f'📈 Курс CoinGecko: <b>{_header_rate_text}</b> ₽ за BTC · курс актуален на момент запроса')
except (TypeError, ValueError, OverflowError):
    pass
`;
  let patched = source.slice(0, begin) + reset + headerGuard + source.slice(begin);
  patched = patched.replace('_comparison_bindings = []\ntry:', '_comparison_bindings = []\n_comparison_workers = []\ntry:');
  const work = '    await client.ensure_event_subscription()\n    await asyncio.gather(*[_wrk() for _ in range(2)], return_exceptions=True)\nfinally:';
  if (!patched.includes(work)) throw new Error('Изменилась структура подписки и запуска опроса');
  patched = patched.replace(work, `    await asyncio.wait_for(client.ensure_event_subscription(), timeout=12)
    _comparison_workers = [asyncio.create_task(_wrk()) for _ in range(2)]
    await asyncio.wait_for(asyncio.gather(*_comparison_workers), timeout=150)
except asyncio.TimeoutError:
    _ns['compare_limit_notice'] = '⏱ Опрос завершён по таймауту. Показаны только цены текущего запроса.'
    logging.warning('compare: таймаут текущего опроса')
except asyncio.CancelledError:
    _ns['compare_limit_notice'] = '⏸ Опрос прерван. Показаны только цены текущего запроса.'
    raise
except Exception as _comparison_error:
    _ns['compare_limit_notice'] = '⚠️ Не удалось завершить опрос Telegram. Показаны только цены текущего запроса.'
    logging.error(f'compare: сбой опроса {type(_comparison_error).__name__}: {_comparison_error}')
finally:`);
  patched = patched.replace('finally:\n    for _callback, _builder in _comparison_bindings:', `finally:
    # Сбой одного воркера не должен оставлять остальные запросы в фоне.
    for _worker in _comparison_workers:
        if not _worker.done():
            _worker.cancel()
    if _comparison_workers:
        await asyncio.gather(*_comparison_workers, return_exceptions=True)
    for _callback, _builder in _comparison_bindings:`);
  patched = patched.replace("    _ns['compare_in_progress'] = '0'\n", clearProgress);
  code.data.code = patched;
  return { data: next, changed: [init.id, code.id] };
}
