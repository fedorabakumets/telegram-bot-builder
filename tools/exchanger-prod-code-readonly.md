# Код продовой ноды обменников

Снимок read-only проекта 9, нода `bot-code-all-exchangers`, получен 2 декабря 2026 года через MCP.

```python
# botcraft:shared-account-workflow
import asyncio
import re
import time as _time

_comparison_cache = {}


async def _comparison_messages(entity, limit=8):
    """Возвращает актуальные новые и отредактированные ответы текущего обхода."""
    return sorted(_comparison_cache.get(entity, {}).values(), key=lambda message: getattr(message, '_comparison_received_at', 0), reverse=True)[:limit]


# Сумма в BTC с защитой от неподставленного шаблона вида '{user_btc}'
_raw = str(user_data.get('user_btc') or '0.001').replace(' ', '')
_m0 = re.search(r'\d+(?:[.,]\d+)?', _raw)
_amt = _m0.group(0).replace(',', '.') if _m0 else '0.001'
_W = 'bc1q5at58r5qlwuclpvk4hv0c0wughe69evxle068q'
_pid = int(user_data.get('compare_progress_msg_id') or 0)
_chat = callback_query.message.chat.id if callback_query and getattr(callback_query, 'message', None) else user_id
_t0 = _time.time()
_ttl = str(user_data.get('compare_title') or '💱 Сравнение курсов ботов')
_PAY = r'(?:к оплате|итого|составит)[^\d]*([\d][\d\s,\xa0]{2,})'
_FR = {'банан': '🍌', 'морков': '🥕', 'апельсин': '🍊', 'кив': '🥝', 'яблок': '🍏', 'лимон': '🍋', 'вишн': '🍒', 'виноград': '🍇', 'груш': '🍐', 'арбуз': '🍉', 'персик': '🍑', 'клубник': '🍓', 'ананас': '🍍', 'манго': '🥭', 'помидор': '🍅', 'баклажан': '🍆', 'кукуруз': '🌽', 'перец': '🌶', 'огур': '🥒', 'картош': '🥔', 'лук': '🧅', 'чеснок': '🧄', 'гриб': '🍄', 'авокадо': '🥑', 'кокос': '🥥', 'дын': '🍈'}

# Табличный конфиг: e=entity, p=prestart, f=первое сообщение, s=шаги, r=регулярка итога, n=обязательные слова, src=где искать, pick=first/min
_CFG = {
    'shaxta': {'e': '@shaxta24_bot', 'f': '/start', 's': [('buy', 'купить'), ('btc', 'btc'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': r'сумма\s*\u2796?\s*\*{0,2}([\d][\d\s,\xa0]{2,})', 'n': ['получению']},
    'vortex': {'e': '@vrtxbtc_bot', 'p': '/start', 'f': '🚀 Купить ВТС', 's': [('dir', 'обычн'), ('pay', 'сбп')], 'r': _PAY, 'n': []},
    'capitalist': {'e': '@btccapital_bot', 'f': '/start', 's': [('buy', 'купить'), ('btc', 'btc'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': _PAY, 'n': []},
    'sanchez': {'e': '@Sanchez_exchange_bot', 'f': '/start', 's': [('buy', 'купить'), ('pay', ('сбп', 'т-банк')), ('ready', 'готов'), ('btc', 'btc')], 'r': _PAY, 'n': []},
    'casper': {'e': '@casper_btc_bot', 'f': '/start', 's': [('btc', 'btc'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': r'[—–-]\s*([\d][\d\s,\xa0]{2,})\s*₽', 'n': [], 'src': 'both', 'pick': 'min'},
    # Love: цена лежит в кнопках «🔄СБП 8603₽», а «Эквивалент» в тексте — курс без наценки
    'love': {'e': '@Exchange_Love_Bot', 'f': '/start', 's': [('buy', 'купить втс')], 'r': r'сбп\s*([\d][\d\s,\xa0]{2,})\s*₽', 'n': [], 'src': 'buttons', 'to': 30},
    'monopoly': {'e': '@MPL_BTC_BOT', 'f': '/start', 's': [('buy', 'купить btc'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': r'\(([\d][\d\s,\xa0]{2,})\s*руб', 'n': [], 'src': 'both', 'pick': 'min'},
    'cf': {'e': '@Crypto_Flow_exchange_bot', 'f': '/start', 's': [('btc', 'btc'), ('buy', 'купить btc')], 'r': r'заплатите[^\d]*(\d[\d\s\xa0]*)', 'n': ['заплатите']},
    # CrazyBTC: «Bigmafia BTC» — внутренний баланс, нужен именно «Внешний BTC»
    'crazy': {'e': '@BTCrzyBOT', 'f': '/start', 's': [('buy', 'купить btc'), ('ext', 'внешний'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': r'сбп\s*[·—–-]\s*([\d][\d\s,\xa0]{2,})\s*₽', 'n': [], 'src': 'buttons'},
    'inf': {'e': '@Infinity_exchange_bot', 'f': '/start', 's': [('buy', 'купить'), ('btc', 'btc'), ('next', 'далее'), ('pay', 'сбп'), ('pay2', 'карт')], 'r': r'сбп[^\d]*([\d][\d\s,\xa0]{2,})', 'n': [], 'src': 'both', 'to': 50},
    'viron': {'e': '@popol_ni_bot', 'f': '/start', 's': [('buy', 'купить'), ('btc', 'btc'), ('prov', ('провайдер 5', 'ручные реквизиты', 'провайдер 1')), ('pay', 'сбп')], 'r': r'(?:сумма к оплате|к оплате|итого)[^\d]*([\d][\d\s,\xa0]{2,})', 'n': [], 'src': 'both', 'to': 60},
    # Imperia: «Итого к оплате: 8,600.33 ₽» — берём целую часть до точки
    'imperia': {'e': '@IMPERIA_OBMENA_BOT', 'f': '/start', 's': [('buy', 'карты в кошел'), ('btc', 'btc')], 'r': r'итого к оплате[^\d]*([\d][\d,\s\xa0]*)', 'n': [], 'to': 40},
}
_bots = [('lucky', 'Lucky'), ('litebit', 'LiteBit'), ('love', 'Love'), ('shaxta', 'Shaxta'), ('vortex', 'Vortex'), ('capitalist', 'Capitalist'), ('sanchez', 'Sanchez'), ('casper', 'CASPER'), ('scooby', 'Scooby'), ('monopoly', 'MPL BTC'), ('cf', 'CryptoFlow'), ('crazy', 'CrazyBTC'), ('inf', 'INFINITY'), ('viron', 'VIRON'), ('imperia', 'Imperia')]
# Легаси-имена переменных, которых ждёт нода форматирования
_AL = {'vortex': 'vortex_payment_raw', 'sanchez': 'sanchez_payment_rub', 'cf': 'cf_payment_rub'}
# Love временно исключён из опроса; конфигурация сохранена для возврата
_DISABLED_BOTS = {'love', 'imperia'}
_bots = [(key, name) for key, name in _bots if key not in _DISABLED_BOTS]
_st = {k: '⏳' for k, _ in _bots}
_c = [0]


async def _prog():
    if not _pid or bot is None:
        return
    _e = int(_time.time() - _t0)
    _l = '\n'.join(f'{_st[_k]} {_n}' for _k, _n in _bots)
    _x = f'{_ttl}\n\n📊 <b>СБП/Карта → Bitcoin</b>\n₿ Сумма: <b>{_amt} BTC</b>\n\n⚡ Опрашиваю… <b>{_c[0]}/{len(_bots)}</b>\n🕐 Прошло: <b>{_e // 60:02d}:{_e % 60:02d}</b>\n\n{_l}'
    try:
        await bot.edit_message_text(_x, chat_id=_chat, message_id=_pid, parse_mode='HTML')
    except Exception:
        pass


def _bt(_m):
    if not _m or not _m.buttons:
        return ''
    return ' | '.join(b.text for r in _m.buttons for b in r if b.text)


def _int(_s):
    _d = re.sub(r'\D', '', _s or '')
    return int(_d) if _d else 0


async def _hit(_b):
    """Ожидает callback без фоновой задачи, продолжающей нагрузку после таймаута."""
    await asyncio.wait_for(_b.click(), timeout=20)


async def _say(_e, _x):
    _m = await client.send_message(_e, _x)
    return _m.id if _m else 0


async def _find(_e, _p, _to=8, _a=0):
    _dl = _time.time() + _to
    while _time.time() < _dl:
        for _m in (await _comparison_messages(_e, limit=8)):
            if _m.out:
                continue
            try:
                if _p(_m):
                    return _m
            except Exception:
                pass
        await asyncio.sleep(0.4)
    return None


async def _tap(_m, _x, _lo=True):
    """Жмёт кнопку по подстроке. Возвращает подпись нажатой кнопки или ''."""
    if not _m or not _m.buttons:
        return ''
    _fb = None
    for _r in _m.buttons:
        for _b in _r:
            _s = _b.text or ''
            if not ((_x in _s.lower()) if _lo else (_x in _s)):
                continue
            if getattr(_b, 'data', None) is not None:
                await _hit(_b)
                return _s
            if _fb is None:
                _fb = _b
    if _fb is not None:
        await _hit(_fb)
        return _fb.text or '?'
    return ''


async def _tap1(_m):
    if not _m or not _m.buttons:
        return ''
    for _r in _m.buttons:
        for _b in _r:
            if getattr(_b, 'data', None) is not None:
                await _hit(_b)
                return _b.text or '?'
    return ''


async def _cap(_k, _m):
    """Капча двух видов: «Выбери Банан» и «Нажмите кнопку с эмодзи: 🍊»."""
    _raw2 = _m.text or ''
    _t = _raw2.lower()
    if 'выбер' not in _t and 'нажмите' not in _t:
        return ''
    _lb = _bt(_m)
    for _w, _em in _FR.items():
        if _w in _t and _em in _lb:
            logging.info(f'compare {_k}: captcha {_w}')
            return await _tap(_m, _em, False)
    for _r in (_m.buttons or []):
        for _b in _r:
            _lab = (_b.text or '').strip()
            if _lab and len(_lab) <= 4 and _lab in _raw2:
                logging.info(f'compare {_k}: captcha emoji {_lab}')
                return await _tap(_m, _lab, False)
    return ''


async def _scan(_e, _b0, _re, _need, _src='text', _pick='first'):
    _vals = []
    for _m in (await _comparison_messages(_e, limit=8)):
        if _m.out:
            continue
        _hay = []
        if _src != 'buttons':
            _hay.append((_m.text or '').lower())
        if _src != 'text':
            _hay.append(_bt(_m).lower())
        for _t in _hay:
            if not all(_w in _t for _w in _need):
                continue
            _f = [_v for _v in (_int(_x) for _x in re.findall(_re, _t)) if _v > 0]
            if not _f:
                continue
            if _pick == 'first':
                return _f[0]
            _vals += _f
    return min(_vals) if _vals else None


# Рублёвый эквивалент для предварительного ограничения выбранной суммы
def _shaxta_amount_rub(_data, _btc):
    """Определяет сумму запроса; для BTC использует курс текущего запроса."""
    try:
        if _data.get('compare_input_mode') == 'rub':
            return float(str(_data.get('user_amount') or '0').replace(' ', '').replace(',', '.'))
        _rate = float(str(_data.get('btc_rub') or '0').replace(' ', '').replace(',', '.'))
        _rub = float(str(_data.get('user_amount') or '0').replace(' ', '').replace(',', '.'))
        # Восстанавливаем исходные рубли только при совпадении конвертации до восьми знаков
        if _data.get('rate_source') == 'coingecko' and _rate > 0 and _rub > 0:
            if abs(float(_btc) - round(_rub / _rate, 8)) < 1e-12:
                return _rub
        return float(_btc) * _rate
    except (TypeError, ValueError):
        return 0


def _shaxta_limit_reply(_text):
    """Распознаёт ответ об ограничении суммы в рублях."""
    return bool(re.search(r'менее\s+11[\s\xa0]*000', _text.lower()) and 'руб' in _text.lower())


_SHAXTA_SKIP = '⏭ лимит: сумма от 10 000 ₽'
_ns['shaxta_skip_reason'] = '⚠️ нет данных'
_ns['vortex_skip_reason'] = '⚠️ нет данных'
_shaxta_rub = _shaxta_amount_rub(user_data, _amt)



def _exchange_limit_reply(_key, _text):
    """Распознаёт отказ по лимиту Шахты или ограничение Vortex для новых пользователей."""
    if _key == 'shaxta':
        return _shaxta_limit_reply(_text)
    _text = _text.lower()
    return (_key == 'vortex' and 'новые пользователи' in _text
            and bool(re.search(r'больше\s+10(?:к|[\s\xa0]*000)', _text)) and 'руб' in _text)


def _exchange_limit_reason(_key):
    """Возвращает причину пропуска с учётом фактического ограничения обменника."""
    return ('⏭ лимит: до 10 000 ₽ для новых пользователей' if _key == 'vortex'
            else '⏭ лимит: сумма обмена должна быть меньше 11 000 ₽')


async def _walk_poll(_k, _cf, _reply_state):
    _e = _cf['e']
    _src = _cf.get('src', 'text')
    _pick = _cf.get('pick', 'first')
    if _cf.get('p'):
        await _say(_e, _cf['p'])
        await asyncio.sleep(1)
    _b0 = await _say(_e, _cf['f'])
    _reply_state['start_id'] = _b0
    _dn = set()
    # Отличаем ответ на сумму от начального приглашения к вводу
    _amount_sent_id = 0
    _dl = _time.time() + _cf.get('to', 45)
    # Подпись экрана на момент последнего действия: фолбек ввода суммы
    # ждёт не паузу, а смену экрана — опрос каждые 0.5 с
    _asig = None
    _lact = _time.time()
    while _time.time() < _dl:
        _v = await _scan(_e, _b0, _cf['r'], _cf['n'], _src, _pick)
        if _v is not None:
            return _v
        _ms = [_m for _m in (await _comparison_messages(_e, limit=4)) if not _m.out]
        if not _ms:
            await asyncio.sleep(0.5)
            continue
        # Останавливаемся по новому сообщению о лимите после отправки суммы
        if _k in ('shaxta', 'vortex') and _amount_sent_id and any(
            _exchange_limit_reply(_k, _m.text or '') for _m in _ms
        ):
            _ns[f'{_k}_skip_reason'] = _exchange_limit_reason(_k)
            logging.info(f'compare {_k}: пропуск по ответу о лимите')
            return 0
        _t = ' \n '.join((_m.text or '') for _m in _ms).lower()
        _btall = ' | '.join(_bt(_m) for _m in _ms if _m.buttons)
        _sig = (_t[:70], _btall[:70])
        if 'captcha' not in _dn:
            _ok = ''
            for _m in _ms:
                if _m.buttons:
                    _ok = await _cap(_k, _m)
                    if _ok:
                        break
            if _ok:
                _dn.add('captcha')
                _asig, _lact = _sig, _time.time()
                await asyncio.sleep(1.0)
                continue
        # Адрес и сумму шлём только по прямому запросу: у Imperia есть экран
        # «выберите криптовалюту для отправки на ваш кошелек» — это не запрос адреса
        _asks = any(_word in _t for _word in ('введи', 'укажи', 'пришли', 'напиш', 'отправ'))
        if _k == 'sanchez':
            _asks = bool(re.search(r'введите сумму', (_ms[0].text or '').lower()))
        if ('кошел' in _t or 'адрес' in _t) and _asks and 'w' not in _dn:
            _dn.add('w')
            _asig, _lact = _sig, _time.time()
            await _say(_e, _W)
            await asyncio.sleep(1.0)
            continue
        if 'сумм' in _t and _asks and 'a' not in _dn:
            _dn.add('a')
            _asig, _lact = _sig, _time.time()
            _reply_state['amount_sent'] = True
            _amount_sent_id = await _say(_e, f'{_amt} btc' if _k == 'sanchez' else _amt)
            await asyncio.sleep(1.0)
            continue
        # Нужная кнопка часто лежит не в самом новом сообщении — смотрим все свежие
        _act = False
        for _lb, _nd in _cf['s']:
            if _lb in _dn:
                continue
            for _m in _ms:
                # Выбираем доступный рублёвый способ: СБП, иначе Т-Банк
                _needles = _nd if isinstance(_nd, tuple) else (_nd,)
                _matched = next((_needle for _needle in _needles if _needle in _bt(_m).lower()), None)
                if not _m.buttons or _matched is None:
                    continue
                _hitlbl = await _tap(_m, _matched)
                if _hitlbl:
                    _dn.add(_lb)
                    _act = True
                    _asig, _lact = _sig, _time.time()
                    logging.info(f'compare {_k}: клик [{_lb}] -> {_hitlbl!r}')
                    break
            if _act:
                await asyncio.sleep(0.4)
                break
        if _act:
            continue
        # Все кнопки нажаты, а подсказки про сумму не было (Vortex пишет
        # только «Минимальная сумма»). Отправляем сумму сами, но лишь когда бот
        # уже перерисовал экран после клика — иначе ввод улетит в пустоту
        if 'a' not in _dn and all(_lb in _dn for _lb, _ in _cf['s']):
            _redrawn = _asig is None or _sig != _asig
            if _redrawn or _time.time() - _lact > 10:
                _dn.add('a')
                _asig, _lact = _sig, _time.time()
                _reply_state['amount_sent'] = True
                _amount_sent_id = await _say(_e, f'{_amt} btc' if _k == 'sanchez' else _amt)
                logging.info(f'compare {_k}: сумма без подсказки (redrawn={_redrawn})')
                await asyncio.sleep(1.0)
                continue
        await asyncio.sleep(0.5)
    logging.info(f'compare {_k}: timeout {sorted(_dn)}')
    return (await _scan(_e, _b0, _cf['r'], _cf['n'], _src, _pick)) or 0



async def _walk(_k, _cf):
    """Ловит новые и изменённые ответы через события единственного общего клиента."""
    if _k not in ('shaxta', 'vortex'):
        return await _walk_poll(_k, _cf, {})
    _reply_state = {'amount_sent': False, 'start_id': 0}
    _limit_seen = asyncio.Event()

    async def _on_limit_reply(_event):
        """Принимает событие текущего запроса, включая редактирование ответа о лимите."""
        _message = _event.message
        if (_reply_state['amount_sent'] and not _message.out
                and _exchange_limit_reply(_k, _message.text or '')):
            _ns[f'{_k}_skip_reason'] = _exchange_limit_reason(_k)
            logging.info(f'compare {_k}: пропуск по событию о лимите')
            _limit_seen.set()

    _builders = [events.NewMessage(chats=_cf['e'], incoming=True),
                 events.MessageEdited(chats=_cf['e'], incoming=True)]
    _tasks = []
    try:
        for _builder in _builders:
            client.add_event_handler(_on_limit_reply, _builder)
        _poll_task = asyncio.create_task(_walk_poll(_k, _cf, _reply_state))
        _limit_task = asyncio.create_task(_limit_seen.wait())
        _tasks = [_poll_task, _limit_task]
        await asyncio.wait(_tasks, return_when=asyncio.FIRST_COMPLETED)
        return 0 if _limit_seen.is_set() else await _poll_task
    finally:
        for _builder in _builders:
            client.remove_event_handler(_on_limit_reply, _builder)
        for _task in _tasks:
            if not _task.done():
                _task.cancel()
        if _tasks:
            await asyncio.gather(*_tasks, return_exceptions=True)


async def _lucky():
    _e = '@LuckyExchange_Bot'
    _a = await _say(_e, '/start')
    _m = await _find(_e, lambda m: 'Купить' in _bt(m), 8, _a)
    await _tap(_m, 'купить')
    await asyncio.sleep(0.8)
    _m = await _find(_e, lambda m: 'Купить BTC' in _bt(m), 8, _a)
    await _tap(_m, 'купить btc')
    await asyncio.sleep(0.8)
    _m = await _find(_e, lambda m: m.text and 'метод оплаты' in m.text.lower(), 8, _a)
    await _tap1(_m)
    await asyncio.sleep(1)
    _m = await _find(_e, lambda m: 'токен' in _bt(m).lower(), 10, _a)
    await _tap(_m, 'токен')
    await asyncio.sleep(1.2)
    await _say(_e, _amt)
    await asyncio.sleep(1.2)
    _a = await _say(_e, _W)
    _rx = r'итого\*{0,2}[^0-9]*([\d][\d\s,\xa0]*)'
    _m = await _find(_e, lambda m: m.text and 'Итого' in m.text, 14, _a)
    _mm = re.search(_rx, ((_m.text if _m else '') or '').lower())
    if _mm:
        return _int(_mm.group(1))
    return (await _scan(_e, _a, _rx, ['итого'])) or 0


async def _litebit():
    _e = '@litebitbit_bot'
    await _say(_e, '/start')
    await asyncio.sleep(0.9)
    await _say(_e, '📈 Купить')
    await asyncio.sleep(0.6)
    await _say(_e, '🔄 Купить BTC')
    await asyncio.sleep(0.6)
    _a = await _say(_e, _amt)
    _m = await _find(_e, lambda m: re.search(r'\(\d+\s*руб', _bt(m)), 14, _a)
    _p = [int(_x) for _x in re.findall(r'\((\d+)\s*руб', _bt(_m))] if _m else []
    return min(_p) if _p else 0


async def _scooby():
    # ScoobyChange отвечает только на inline-запрос
    _r = await client.inline_query('@scdoo_bot', f'buy_btc {_amt}')
    for _it in (_r or []):
        _blob = f"{getattr(_it, 'title', '') or ''} {getattr(_it, 'description', '') or ''}".lower()
        _mm = re.search(r'оплате[^\d]*([\d][\d\s,\xa0]{2,})', _blob)
        if _mm:
            return _int(_mm.group(1))
    return 0


_fns = {'lucky': _lucky, 'litebit': _litebit, 'scooby': _scooby}


def _put(_k, _p):
    _ns[f'{_k}_payment'] = _p
    if _k in _AL:
        _ns[_AL[_k]] = _p
    _ns[f'{_k}_btc'] = float(_amt) if _p > 0 else 0
    _ns[f'{_k}_rate'] = int(round(_p / float(_amt))) if _p > 0 and float(_amt) > 0 else 0
    _ns[f'btc_flag_{_k}'] = '✅' if _p > 0 else '⚠️'
    _st[_k] = '⏭' if _k in ('shaxta', 'vortex') and str(_ns.get(f'{_k}_skip_reason', '')).startswith('⏭') else ('✅' if _p > 0 else '⚠️')
    _c[0] += 1


_q = [_k for _k, _ in _bots]


_compare_stopped = [False]
_ns['compare_limit_notice'] = ''


async def _wrk():
    while _q:
        _k = _q.pop(0)
        if _compare_stopped[0]:
            _put(_k, 0)
            continue
        _lim = _CFG.get(_k, {}).get('to', 40) + 20
        try:
            if _k in ('shaxta', 'vortex') and _shaxta_rub >= 10000:
                # Оба обменника пропускаются от 10 000 рублей; подписи задаются отдельно
                _limit_rub = 10000
                _ns[f'{_k}_skip_reason'] = '⏭ лимит: сумма от 11 000 ₽' if _k == 'vortex' else _SHAXTA_SKIP
                logging.info(f'compare {_k}: пропуск суммы от {_limit_rub} RUB')
                _p = 0
            else:
                _p = await asyncio.wait_for(_fns[_k]() if _k in _fns else _walk(_k, _CFG[_k]), timeout=_lim)
        except Exception as _err:
            if getattr(_err, 'code', None) == 'FLOOD_WAIT':
                _compare_stopped[0] = True
                _ns['compare_limit_notice'] = '⏸ Telegram временно ограничил запросы аккаунта. Опрос остановлен; показаны только уже полученные цены.'
            logging.error(f'compare {_k}: {type(_err).__name__}: {_err}')
            _p = 0
        _put(_k, _p)
        logging.info(f'compare {_k}: payment={_p} ({int(_time.time() - _t0)}s)')
        await _prog()


await _prog()
_comparison_bindings = []
try:
    for _key, _ in _bots:
        _entity = _CFG.get(_key, {}).get('e') or {'lucky': '@LuckyExchange_Bot', 'litebit': '@litebitbit_bot'}.get(_key)
        if not _entity:
            continue

        async def _record_reply(event, _target=_entity):
            """Обновляет bounded-кэш текущего диалога по настоящему событию брокера."""
            _cache = _comparison_cache.setdefault(_target, {})
            event.message._comparison_received_at = _time.monotonic()
            _cache[event.message.id] = event.message
            while len(_cache) > 16:
                del _cache[min(_cache, key=lambda _id: getattr(_cache[_id], '_comparison_received_at', 0))]

        for _builder in (events.NewMessage(chats=_entity), events.MessageEdited(chats=_entity)):
            client.add_event_handler(_record_reply, _builder)
            _comparison_bindings.append((_record_reply, _builder))
    await client.ensure_event_subscription()
    await asyncio.gather(*[_wrk() for _ in range(2)], return_exceptions=True)
finally:
    for _callback, _builder in _comparison_bindings:
        client.remove_event_handler(_callback, _builder)
    # Итог без служебных цен и без вычисления экономии по отсутствующим данным.
    _valid_payments = [int(float(_ns.get(_AL.get(_key, f'{_key}_payment')) or 0)) for _key, _ in _bots]
    _valid_payments = [value for value in _valid_payments if value > 0]
    _ns['compare_min_pay'] = min(_valid_payments) if _valid_payments else 0
    _ns['compare_max_pay'] = max(_valid_payments) if _valid_payments else 0
    _ns['compare_savings'] = _ns['compare_max_pay'] - _ns['compare_min_pay'] if _valid_payments else 0
    _minimum_text = format(_ns['compare_min_pay'], ',').replace(',', ' ')
    _saving_text = format(_ns['compare_savings'], ',').replace(',', ' ')
    _ns['compare_summary'] = (f'💚 Дешевле всего: <b>{_minimum_text} ₽</b>\n📊 Разброс цен: до <b>{_saving_text} ₽</b> экономии'
                              if _valid_payments else '⚠️ Пока нет доступных цен. Сравнить стоимость и рассчитать экономию невозможно.')
    if _ns.get('compare_limit_notice'):
        _ns['compare_summary'] = _ns['compare_limit_notice'] + '\n\n' + _ns['compare_summary']
    _ns['compare_in_progress'] = '0'

logging.info(f'compare: done in {int(_time.time() - _t0)}s')
```
