"""@fileoverview Приём апдейтов, фильтрация групповых сообщений и одноразовый выход."""

EVENT = r'''
import os as _os, re as _re
_s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})
_msg = callback_query.message
_cb = str(user_data.get("callback_data") or "") if IS_CALLBACK else ""
_text = "" if IS_CALLBACK else (_msg.text or _msg.caption or "").strip()
_chat = _msg.chat.id
_parts = _text.split(maxsplit=1)
_head = _parts[0] if _parts else ""
_command, _, _target = _head.partition("@")
_directed = True
tg_event = "end"
if IS_MIDDLEWARE:
    user_data["_stop_processing"] = True
if not IS_CALLBACK and _msg.chat.type in ("group", "supergroup"):
    _reply = getattr(getattr(_msg, "reply_to_message", None), "from_user", None)
    _directed = bool(_reply and _reply.id == bot.id) or bool(_re.match(r"^агент(?:$|[\s,:;.!?—–-])", _text, _re.I))
    if _command.startswith("/") and len(_command) > 1:
        _directed = not _target or _target.lower() == ((await bot.me()).username or "").lower()
    for _ent in (_msg.entities or _msg.caption_entities or []):
        if _ent.type == "text_mention" and _ent.user and _ent.user.id == bot.id:
            _directed = True
        if _ent.type == "mention":
            _name = _ent.extract_from(_msg.text or _msg.caption or "")
            if _name.lower() == "@" + ((await bot.me()).username or "").lower():
                _directed = True
_allow = _os.getenv("TELEGRAM_ALLOWED_IDS", "").strip()
if not _directed or callback_query.from_user.is_bot:
    pass
elif _allow and str(user_id) not in {_id.strip() for _id in _allow.split(",")}:
    await bot.send_message(_chat, "Нет доступа.")
elif _s.get("busy"):
    # Кнопка прежней версии без идентификатора не останавливает новую задачу.
    if _cb == "run:stop" and not _s.get("stop_key") and _s.get("chat_id") == _chat:
        _s["cancelled"] = True
        if _s.get("web_task"):
            _s["web_task"].cancel()
        await bot.send_message(_chat, "Останавливаю.")
    else:
        await bot.send_message(_chat, "Уже работаю над предыдущим запросом.")
elif IS_MIDDLEWARE and _msg.text and _command.startswith("/") and _command[1:] in KNOWN_COMMANDS:
    user_data.pop("_stop_processing", None)
else:
    if _command.startswith("/"):
        _text = _command.lower() + (" " + _parts[1] if len(_parts) > 1 else "")
    _s.update(chat_id=_chat, message=_msg, text=_text, callback=_cb, answer="", edit=False, reply_markup=None)
    tg_event = "accept"
# Убираем текст из общего словаря движка после чтения, в том числе токены.
user_data.pop("message_text", None)
'''

GATE = '''
from aiogram.types import InlineKeyboardMarkup as _Markup, InlineKeyboardButton as _Button
import secrets as _secrets, time as _time
_s = dp.workflow_data["agent_sessions"][user_id]
_nonce = _secrets.token_urlsafe(10)
_s["logout_request"] = (_nonce, _s["chat_id"], _time.monotonic() + 300)
_s["answer"] = "Отключить доступ и очистить историю диалога? Автоматическое подключение можно восстановить только во вкладке «Агент»."
_s["reply_markup"] = _Markup(inline_keyboard=[[
    _Button(text="Да", callback_data="yes:logout:" + _nonce),
    _Button(text="Нет", callback_data="no:logout:" + _nonce),
]])
'''
