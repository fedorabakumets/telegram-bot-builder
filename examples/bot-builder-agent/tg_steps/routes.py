"""@fileoverview Разбор команд, подписей старых клавиатур и маршрутов ожидания ввода."""

ROUTE = r'''
import re as _re, time as _time
_s = dp.workflow_data["agent_sessions"][user_id]
_text, _cb = _s["text"], _s["callback"]
_pending = _s.get("pending") or ""
_group = _s["chat_id"] < 0
if not _cb and _text in _labels:
    _cb = _s["callback"] = "nav:" + _labels[_text]
_cmd = _text.split(maxsplit=1)[0] if _text.startswith("/") else ""
if _cb.startswith("nav:") and _cb[4:] in ("token", "status", "settings", "reset", "logout", "cancel", "back"):
    _cmd = _s["text"] = "/" + ("cancel" if _cb == "nav:back" else _cb[4:])
# Распознаём токен в Markdown и Bearer, не передавая реквизиты в вызов модели.
_access = _re.fullmatch(r"(?is)(?:/token\s+)?(?:```(?:text)?\s*)?(?:bearer\s+)?(mcp_[\w.~-]+)\s*(?:```)?", _text)
if _access and not _pending.startswith("server:"):
    _text = _s["text"] = _access[1]
    _cmd = "/token"
if _cmd or _cb.startswith(("nav:", "menu")) and _cb != "menu:wait":
    _s["pending"] = ""
tg_destination = "reply"
if _group and ((_cmd and _cmd not in ("/start", "/help", "/cancel")) or
               (_cb and _cb not in ("menu", "nav:task", "nav:back", "nav:cancel", "run:stop")) or
               _text.startswith(("mcp_", "Bearer ")) or '"mcpServers"' in _text):
    _s["answer"] = "Настройки и доступ к проектам доступны только в личном чате с ботом."
elif _cmd in ("/start", "/help"):
    tg_destination = _cmd[1:]
elif _cmd == "/cancel":
    for _key in ("logout_request", "mcp_approval", "project_confirmation"):
        _s.pop(_key, None)
    tg_destination = {"project": "projects_menu", "auth": "account", "server": "servers"}.get(_pending.partition(":")[0], "main")
    if tg_destination == "servers":
        _s.update(text="/servers", callback="")
elif _cmd == "/logout":
    tg_destination = "logout"
elif _cb.startswith(("yes:logout:", "no:logout:")):
    _nonce, _chat, _until = _s.get("logout_request") or ("", 0, 0)
    if _nonce and _nonce == _cb.split(":", 2)[2] and _chat == _s["chat_id"] and _until > _time.monotonic():
        _s.pop("logout_request")
        if _cb.startswith("yes:"):
            _s.update(callback="yes:logout", pending="")
            tg_destination = "storage"
        else:
            _s["answer"] = "Подключение сохранено."
    else:
        _s["answer"] = "Подтверждение устарело. Повторите /logout."
elif _cb.startswith(("yes:mcp:", "no:mcp:")):
    tg_destination = "confirm"
elif _cb == "run:stop":
    _s["answer"] = "Сейчас нечего останавливать."
elif _cb in ("menu", "menu:main", "menu:chat"):
    tg_destination = "main"
elif _cb in ("menu:account", "nav:account"):
    tg_destination = "account"
elif _cb in ("menu:projects", "menu:bots"):
    tg_destination = _cb[5:] + "_menu"
elif _cb == "menu:wait":
    tg_destination = "wait"
elif _cb == "nav:task":
    tg_destination = "task_group" if _group else "task"
elif _cmd in ("/projects", "/bots") or _cb in ("nav:projects", "nav:bots", "nav:create", "nav:active", "nav:archive", "nav:connect") or _cb.startswith(("p:", "b:", "yes:pdel:", "no:pdel:", "yes:stop:", "no:stop:", "yes:bdel:", "no:bdel:")):
    tg_destination = "projects"
elif _cmd == "/servers" or _cb in ("nav:servers", "menu:servers") or _cb.startswith(("s:", "yes:sdel:", "no:sdel:")):
    tg_destination = "servers"
elif "{" in _text and (_cmd == "/token" or '"mcpServers"' in _text or
                       ('"url"' in _text and _text.startswith(("{", "```")))):
    if not _pending.startswith("server:"):
        _s["pending"] = ""
    tg_destination = "servers"
elif _pending.startswith("server:") and not _cb and not _cmd:
    tg_destination = "servers"
elif _cmd in ("/status", "/model", "/settings", "/reset", "/token") or _text.startswith("mcp_"):
    tg_destination = "storage"
elif _cmd:
    _s["answer"] = "Неизвестная команда. Откройте /help."
elif _cb:
    _s["answer"] = "Не понял кнопку."
elif _pending:
    tg_destination = {"project": "projects", "server": "servers", "auth": "storage"}.get(_pending.partition(":")[0], "reply")
    if tg_destination == "reply":
        _s["answer"] = "Завершите действие кнопкой под сообщением или нажмите /cancel."
else:
    if _re.search(r"(?i)\bmcp_[\w.~-]{8,}|\b\d{5,15}:[\w-]{25,}|\bBearer\s+\S{8,}", _text):
        _s.update(answer="Сообщение похоже на секрет. Подключайте токены через меню в личном чате.", text="")
    else:
        _s.pop("mcp_approval", None)
        tg_destination = "files"
'''
