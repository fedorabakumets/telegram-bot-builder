"""@fileoverview Листы работы с изображениями, поиском в интернете и статусами выполнения."""
from pathlib import Path
from interruptible import interruptible
from graph import sheet, code, condition

_ROOT = Path(__file__).parent / "extra_steps"
_SESSION = '_s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})\n'
_STOP = """
from aiogram.types import InlineKeyboardMarkup as _Markup, InlineKeyboardButton as _Button
import secrets as _secrets
_stop_key = _s.setdefault("stop_key", _secrets.token_hex(16))
_stop = _Markup(inline_keyboard=[[_Button(text="Остановить", callback_data="run:stop:" + _stop_key)]])
"""


def source(*steps):
    """Включает исходники прямо в узел без зависимости от файлов сборки во время работы."""
    return _SESSION + "\n".join((_ROOT / (part + ".py")).read_text(encoding="utf-8-sig") for part in steps)


def register():
    """Связывает ввод пользователя и вызовы инструментов с основным циклом."""
    sheet("15 — Файлы и вложения")
    code("files_start", source("images") + """
_s.update(busy=True, cancelled=False, images=[])
_s.pop("stop_key", None)
_msg = _s.get("message")
_s["text"] = (_s.get("text") or getattr(_msg, "caption", None) or getattr(_msg, "text", "") or "").strip()
_s["images"] = await _load_images(bot, _msg)
files_route = "ok"
if not _s["text"] and not _s["images"]:
    _s["answer"] = "Пришлите текст или изображение до 6 МБ."
    files_route = "error"
elif not _s["text"]:
    _s["text"] = "Что на изображении?"
""", "files_check")
    condition("files_check", "files_route", {"ok": "status_start"}, "agent_reply")

    sheet("16 — Веб-поиск")
    code("web_start", interruptible(source("search", "page", "download", "web") + """
_task = asyncio.create_task(_web_call(_s["tool_call"]))
_s["web_task"] = _task
try:
    _s["tool_result"] = await asyncio.wait_for(_task, timeout=115)
except asyncio.CancelledError:
    if not _s.get("cancelled"):
        raise
    _s["tool_result"] = "Остановил."
except Exception:
    _s["tool_result"] = "Поиск или загрузка страницы недоступны."
finally:
    _s.pop("web_task", None)
web_result = "ok"
""", "web_result"), "web_route")
    condition("web_route", "web_result", {"ok": "ai_tool_result"}, "agent_reply")

    sheet("17 — Статусы выполнения")
    code("status_start", _SESSION + _STOP + """
_s["web_tools"] = [
    dict(type="function", function=dict(name=_name, description=_description, parameters=dict(
        type="object", properties={_key: dict(type="string", description=_hint)}, required=[_key])))
    for _name, _description, _key, _hint in [
        ("web_search", "Ищет свежие факты и краткие выжимки. Для деталей открой fetch_url.",
         "query", "Запрос словами человека, 3–8 слов, без подмены темы."),
        ("fetch_url", "Открывает страницу и читает её текст. Используй для ссылок и после поиска.",
         "url", "Полный URL из сообщения или результатов поиска.")]]
_s["status_id"] = 0
try:
    _sent = await asyncio.wait_for(bot.send_message(_s["chat_id"], "Думаю…", reply_markup=_stop), 8)
    _s["status_id"] = _sent.message_id
except Exception:
    pass
""", "mcp_discover")
    code("tool_status", source("status") + _STOP + """
_name = _s["tool_call"]["function"]["name"]
tool_route = "mcp"
if _name in ("web_search", "fetch_url") and not any(
    _t.get("function", {}).get("name") == _name for _t in _s.get("tools", [])):
    tool_route = "web"
if _s.get("status_id"):
    try:
        await asyncio.wait_for(bot.edit_message_text(
            chat_id=_s["chat_id"], message_id=_s["status_id"], text=_progress(_s),
            reply_markup=_stop, parse_mode=None), 8)
    except Exception:
        pass
if _s.get("cancelled"):
    _s["answer"] = "Остановил."
    tool_route = "stop"
""", "tool_dispatch")
    condition("tool_dispatch", "tool_route", {"web": "web_start", "mcp": "mcp_call"}, "agent_reply")
