"""@fileoverview Вывод результата задачи с разделением длинных сообщений и завершением статуса."""
from textwrap import indent
from graph import code, condition, sheet

SESSION = '_s = dp.workflow_data["agent_sessions"][user_id]\n'
PREPARE = r'''
_text = str(_s.get("answer") or "")
_text = re.sub(r"(?i)(?:\b\d{5,15}:[A-Za-z0-9_-]{30,}|\b(?:mcp_|sk-or-)[\w-]{12,}|Bearer\s+\S+)", "[скрыто]", _text)
import html as _html
_slots = []

def _protect(_match):
    # Код не участвует в разметке таблиц и выделений.
    _block = _match[1] is not None
    _tag = "pre" if _block else "code"
    _body = _match[1].removesuffix("\n") if _block else _match[2]
    _slots.append("<" + _tag + ">" + _html.escape(_body, quote=False) + "</" + _tag + ">")
    return "\x00" + str(len(_slots)-1) + "\x00"

_text = _text.replace("\x00", "").replace("\r\n", "\n")
_text = re.sub(r"(?ms)^\x60{3}[ \t]*[\w+.#-]{0,32}[ \t]*\n(.*?)^\x60{3}[ \t]*$|\x60([^\x60\n]+)\x60", _protect, _text)

def _inline(_part):
    _safe = _html.escape(_part, quote=False)
    for _mark, _tag in (("**","b"), ("__","b"), ("*","i"), ("_","i")):
        _edge = r"\w" if "_" in _mark else r"\*"
        _delimiter = re.escape(_mark)
        _pattern = (rf"(?<![{_edge}])" + _delimiter + r"(?!\s)(.+?)(?<!\s)" + _delimiter + rf"(?![{_edge}])")
        _safe = re.sub(_pattern, rf"<{_tag}>\1</{_tag}>", _safe)
    _safe = re.sub(r"^#{1,6}\s+(.+)$", r"<b>\1</b>", _safe)
    # Перекрещивающиеся теги недопустимы в Telegram.
    _stack = []
    for _end, _tag in re.findall(r"<(/?)([bi])>", _safe):
        if not _end:
            _stack.append(_tag)
        elif not _stack or _stack.pop() != _tag:
            _safe = re.sub(r"</?[bi]>", "", _safe)
            break
    return re.sub(r"\x00(\d+)\x00", lambda m: _slots[int(m[1])], _safe)

def _cells(_line):
    if "|" not in _line:
        return []
    _line = _line.strip().replace("\x01", "").replace(r"\|", "\x01")
    return [v.strip().replace("\x01", "|") for v in _line.removeprefix("|").removesuffix("|").split("|")]

def _separator(_row):
    return bool(_row) and all(re.fullmatch(r":?-{3,}:?", c) for c in _row)

def _table(_rows, _sep):
    _attrs = []
    for _c in _sep:
        _side = ("center" if _c.startswith(":") else "right") if _c.endswith(":") else ("left" if _c.startswith(":") else "")
        _attrs.append(' align="' + _side + '"' if _side else "")
    _parts = ["<table bordered>"]
    for _index, _row in enumerate(_rows):
        _tag = "td" if _index else "th"
        _parts.append("<tr>" + "".join(f"<{_tag}{a}>{v}</{_tag}>" for a,v in zip(_attrs, _row)) + "</tr>")
    return "".join(_parts) + "</table>"

def _format(_lines):
    _rich, _normal = [], []
    _i = 0
    while _i < len(_lines):
        _header = _cells(_lines[_i])
        _sep = _cells(_lines[_i+1]) if _i+1 < len(_lines) else []
        if not (_header and len(_header) == len(_sep) and not _separator(_header) and _separator(_sep)):
            _part = _inline(_lines[_i])
            _rich.append(_part)
            _normal.append(_part)
            _i += 1
            continue
        _rows = [list(map(_inline, _header))]
        _i += 2
        while _i < len(_lines):
            _row = _cells(_lines[_i])
            if len(_row) != len(_header) or _separator(_row):
                break
            _rows.append(list(map(_inline, _row)))
            _i += 1
        _flat = "\n".join(" · ".join(row) for row in _rows)
        _normal.append(_flat)
        _rich.append(_table(_rows, _sep) if len(_header) <= 20 else _flat)
    return "\n".join(_normal), "\n".join(_rich)

def _wrap(_body):
    # Блоки кода и таблицы не вкладываются в абзацы.
    _result = []
    for _part in re.split(r"(<table bordered>.*?</table>|<pre>.*?</pre>)", _body, flags=re.S):
        if _part.startswith(("<table bordered>", "<pre>")):
            _result.append(_part)
        else:
            _result.extend("<p>" + p.replace("\n", "<br>") + "</p>"
                           for p in re.split(r"\n{2,}", _part.strip("\n")) if p.strip())
    return "\n".join(_result)

_s["outgoing"], _body = _format(_text.split("\n"))
_rich = _wrap(_body) if "<table bordered>" in _body else ""
_s["rich_html"] = _rich if len(_rich) <= 32768 else ""
agent_output = "rich" if _s["rich_html"] else "text"
'''

RICH = '''
_body = _s.pop("rich_html", "")
try:
    from aiogram.types import InputRichMessage as _Rich
    _options = dict(chat_id=_s["chat_id"], rich_message=_Rich(html=_body),
                    reply_markup=_s.get("reply_markup"))
    if _s.get("edit") and _s.get("message"):
        await bot.edit_message_text(message_id=_s["message"].message_id, **_options)
    else:
        await bot.send_rich_message(**_options)
    _s["outgoing"] = ""
except (TypeError, ValueError, AttributeError):
    pass
except Exception as _error:
    logging.warning("Формат таблицы Telegram недоступен: %s", type(_error).__name__)
'''

SEND = r'''
import html as _html
from aiogram.exceptions import TelegramBadRequest as _BadRequest
_text = _s.pop("outgoing", "")
def _plain(_source):
    return _html.unescape(re.sub(r"</?(?:b|i|pre|code)>", "", _source))

def _split(_source):
    # Закрываем и восстанавливаем теги на границах частей, не разрезая HTML-сущности.
    _stack, _part, _units = [], [], 0
    for _match in re.finditer(r"</?(?:b|i|pre|code)>|&(?:lt|gt|amp);|.", _source, flags=re.S):
        _token = _match[0]
        if _token.startswith("<"):
            if _token.startswith("</"):
                _stack.pop()
            else:
                _stack.append(_token[1:-1])
        else:
            _size = 2 if ord(_token[0]) > 65535 else 1
            if _units + _size > 4000:
                yield "".join(_part) + "".join("</"+t+">" for t in reversed(_stack))
                _part = ["<"+t+">" for t in _stack]
                _units = 0
            _units += _size
        _part.append(_token)
    if _units:
        yield "".join(_part)

_edit = _s.get("edit") and _s.get("message")
_parts = list(_split(_text))
for _i, _part in enumerate(_parts):
    _params = dict(chat_id=_s["chat_id"], reply_markup=_s.get("reply_markup") if _i == len(_parts)-1 else None)
    try:
        if _edit:
            await bot.edit_message_text(text=_part, parse_mode="HTML",
                                        message_id=_edit.message_id, **_params)
        else:
            await bot.send_message(text=_part, parse_mode="HTML", **_params)
    except _BadRequest as _err:
        if "message is not modified" not in str(_err):
            await bot.send_message(text=_plain(_part), parse_mode=None, **_params)
    _edit = None
'''
FINISH = '''
_status = _s.pop("status_id", None)
if _status:
    try:
        await bot.delete_message(chat_id=_s["chat_id"], message_id=_status)
    except Exception:
        logging.info("Статус уже закрыт или недоступен.")
if not _s.get("mcp_approval"):
    for _key in ("ai", "images", "tool_call", "tool_result", "project_args", "project_result"):
        _s.pop(_key, None)
_s.update(busy=False, cancelled=False, answer="", text="", callback="", message=None, reply_markup=None)
'''


def register():
    """Выводит результат и передаёт управление сохранению истории."""
    sheet("17 — Ответ пользователю")
    code("agent_reply", SESSION + PREPARE, "reply_format")
    condition("reply_format", "agent_output", {"rich": "reply_table"}, "reply_text")
    code("reply_table", SESSION + RICH, "reply_text")
    # При ошибке отправки всё равно освобождаем сеанс, исключая повторную доставку.
    deliver = "try:\n" + indent(SEND, "    ") + """
except Exception as _failure:
    logging.warning("Не удалось доставить ответ: %s", type(_failure).__name__)
"""
    code("reply_text", SESSION + deliver, "reply_finish")
    code("reply_finish", SESSION + FINISH, "storage_save")
