"""@fileoverview Маршруты карточек проектов и ботов, подтверждение и параметры команд MCP."""
from graph import sheet, code, condition

SESSION = '_s = dp.workflow_data["agent_sessions"][user_id]\n'
BUTTONS = '''
from aiogram.types import InlineKeyboardButton as _Button, InlineKeyboardMarkup as _Markup
def _show(_text, *_rows):
    _s["answer"] = _text
    _s["reply_markup"] = _Markup(inline_keyboard=[
        [_Button(text=t, callback_data=c) for t, c in row] for row in _rows if row
    ]) if _rows else None
'''
ROUTE = r'''
import time as _time
_cb = _s.get("callback", "")
_text = _s.get("text", "").strip()
_prev = _s.get("pending", "")
_pid = int(_s.get("project_id") or 0)
_action = _cb or {"projects":"p:list:0","active":"p:list:0","archive":"p:alist:0",
    "create":"p:new","bots":"b:list","connect":"b:add"}.get(_s.get("action"), "")
_action = {"nav:projects":"p:list:0","nav:active":"p:list:0","nav:archive":"p:alist:0",
           "nav:create":"p:new","nav:bots":"b:list","nav:connect":"b:add"}.get(_action, _action)
if not _action and _text:
    _action = {"/bots":"b:list","/projects":"p:list:0"}.get(_text.split()[0].split("@")[0], "")
_s.pop("project_args", None)
_s.pop("project_result", None)
_s["pending"] = ""
project_route = "reply"
_s["answer"] = "Действие устарело. Откройте меню заново."
if _s["chat_id"] != user_id:
    _s["pending"] = _prev
    _s["answer"] = "Управление проектами доступно в личной переписке."
elif not _action and _prev.startswith("project:"):
    _kind, _, _id = _prev[8:].partition(":")
    if _kind in ("create", "rename") and 0 < len(_text) <= 255:
        _s["project_args"] = {"name": _text}
        if _kind == "rename":
            _s["project_args"]["project_id"] = int(_id)
        project_route = _kind
    elif _kind == "token" and re.fullmatch(r"[0-9]{5,15}:[A-Za-z0-9_-]{30,100}", _text):
        _s["project_args"] = {"project_id": int(_id), "token": _text}
        _s["text"] = ""
        try:
            await _s["message"].delete()
        except Exception:
            pass
        project_route = "token"
    else:
        _s["pending"] = _prev
        _s["answer"] = "Проверьте ввод и повторите или нажмите /cancel."
elif _action in ("p:new", "b:add") or re.fullmatch(r"p:ren:[1-9]\d*", _action):
    if _action == "b:add" and not _pid:
        _s.update(project_args={"archived": False}, page=0)
        project_route = "list"
    else:
        _s["pending"], _s["answer"] = (
            (f"project:token:{_pid}", "Пришлите токен бота от BotFather в личном чате.") if _action == "b:add"
            else ("project:create", "Введите название проекта.") if _action == "p:new"
            else ("project:rename:" + _action.split(":")[-1], "Введите новое название проекта."))
        _s["answer"] += " Отмена — /cancel."
elif re.fullmatch(r"p:(?:a?list):\d+", _action):
    _s["project_args"] = {"archived": _action.startswith("p:alist")}
    _s["page"] = int(_action.split(":")[-1])
    project_route = "list"
elif re.fullmatch(r"p:(open|sum|arch|unar|del):[1-9]\d*", _action):
    _, _op, _pid = _action.split(":")
    _s["project_args"] = {"project_id": int(_pid)}
    project_route = {"open":"open", "sum":"summary", "arch":"archive","unar":"unarchive","del":"pdel"}[_op]
elif _action == "b:list":
    if _pid:
        _s["project_args"] = {"project_id":_pid}
        project_route = "bots"
    else:
        _s.update(project_args={"archived": False}, page=0)
        project_route = "list"
elif re.fullmatch(r"b:(card|stat|start|stop|re|logs|del|ret):[1-9]\d*:[1-9]\d*(?::\d+)?", _action):
    _, _op, _pid, _tid, *_days = _action.split(":")
    _s["project_args"] = {"project_id":int(_pid), "token_id":int(_tid)}
    if _op == "stat":
        del _s["project_args"]["project_id"]
    if _op == "logs":
        _s["project_args"]["limit"] = 50
    if _op == "ret" and len(_days) == 1 and int(_days[0]) in (0,7,30,60,90,180,365):
        _s["project_args"]["messages_retention_days"] = int(_days[0])
        project_route = "ret"
    elif _op != "ret" and not _days:
        project_route = "bdel" if _op == "del" else _op
elif _action.startswith(("yes:", "no:")):
    # Старая кнопка не отменяет более свежий запрос подтверждения.
    _choice = _s.get("project_confirmation")
    if _prev != "project:confirm" or not _choice or _choice["key"] != _action.split(":",1)[1]:
        _s["pending"] = _prev
    else:
        _s.pop("project_confirmation")
        if _choice["expires"] <= _time.monotonic() or _choice["chat"] != _s["chat_id"]:
            _s["answer"] = "Подтверждение устарело. Откройте карточку заново."
        elif _action.startswith("yes:"):
            _s["project_args"] = dict(_choice["args"], confirm=True)
            project_route = _choice["op"] + "_confirmed"
        else:
            _s["answer"] = "Действие отменено."
# Двойное нажатие запуска или перезапуска не должно повторно вызвать MCP.
if project_route in ("start", "re"):
    _now = _time.monotonic()
    _recent = {k:v for k,v in _s.get("recent_launches", {}).items() if v > _now}
    if _action in _recent:
        project_route = "reply"
        _s["answer"] = "Запрос уже отправлен. Проверьте статус бота."
    else:
        _recent[_action] = _now + 5
    _s["recent_launches"] = _recent
'''

CONFIRM = '''
_op = user_data["project_route"]
_args = _s["project_args"]
import secrets as _secrets, time as _time
_key = _op + ":" + _secrets.token_urlsafe(12)
_s["project_confirmation"] = {"op":_op, "args":dict(_args), "key":_key,
                              "expires":_time.monotonic()+300, "chat":_s["chat_id"]}
_s["pending"] = "project:confirm"
_target = {"pdel":"Удалить проект", "bdel":"Удалить подключение бота", "stop":"Остановить бота"}[_op]
_show(_target + " №" + str(_args.get("token_id", _args["project_id"])) + "?",
      [("Да", "yes:" + _key), ("Нет", "no:" + _key)])
'''

PROJECT_CARD = '''
_p = _s["project_id"] = int(_s["project_args"]["project_id"])
_show(f"Активный проект №{_p}. Выберите действие.",
      [("Сводка",f"p:sum:{_p}"), ("Переименовать", f"p:ren:{_p}")],
      [("В архив",f"p:arch:{_p}"), ("Из архива",f"p:unar:{_p}")],
      [("Боты","b:list"), ("Удалить", f"p:del:{_p}")],
      [("К списку", "p:list:0")])
'''

BOT_CARD = '''
_a = _s["project_args"]
_s["project_id"] = int(_a["project_id"])
_ref = str(_a["project_id"]) + ":" + str(_a["token_id"])
_show("Бот №" + str(_a["token_id"]) + ". Срок хранения сообщений указан в днях.",
      [("Статус","b:stat:"+_ref), ("Запустить","b:start:"+_ref)],
      [("Остановить","b:stop:"+_ref), ("Перезапустить","b:re:"+_ref)],
      [("Логи","b:logs:"+_ref), ("Удалить","b:del:"+_ref)],
      *[[(str(d),f"b:ret:{_ref}:{d}") for d in days] for days in ((0,7,30,60),(90,180,365))],
      [("К списку","b:list")])
'''


RESULT = r'''
_tool = _s.pop("project_tool", "")
_data = _s.pop("project_result", None)
_err = _s.pop("project_error", "")
_args = _s.pop("project_args", {})
_args.pop("token", None)
_execution = _s.pop("project_execution", {}) or {}
if not isinstance(_execution, dict):
    _execution = {"outcome": "unknown"}
_write = _tool not in ("db_project_summary", "db_list_projects", "db_list_bot_tokens", "db_bot_status", "db_bot_logs")
if isinstance(_data, str):
    try:
        _data = json.loads(_data)
    except ValueError:
        pass
_obj = _data if isinstance(_data, dict) else {}
_outcome = _execution.get("outcome", _obj.get("outcome"))
_persistence = _execution.get("persistence", _obj.get("persistence"))
_confirmed = isinstance(_persistence, dict) and _persistence.get("confirmed") is True
_has_metadata = bool(_execution) or _persistence is not None or _outcome is not None
_list_name = {"db_list_projects":"projects", "db_list_bot_tokens":"tokens"}.get(_tool)
_items = _obj.get(_list_name)
def _valid_id(_v):
    """Проверяет идентификатор перед формированием кнопок Telegram."""
    return isinstance(_v, int) and not isinstance(_v, bool) and 0 < _v < 2**63
_created = _obj.get("projectId") or _obj.get("id")
_legacy_ok = _obj.get("ok") is True or _obj.get("success") is True
_back = [("Проекты","nav:projects"),("Боты","nav:bots")]
if _err or _obj.get("error") or _obj.get("ok") is False or _obj.get("success") is False:
    _show("Не удалось выполнить операцию. Проверьте подключение и доступ к проекту." if _tool == "db_add_bot_token"
          else str(_err or _obj.get("error") or "Операция не выполнена.")[:1000], _back)
elif _write and _has_metadata and (_outcome != "saved" or not _confirmed):
    _show("Данные подготовлены, но не сохранены." if _outcome == "prepared"
          else "Сохранение не подтверждено. Проверьте состояние перед повтором.", _back)
elif _outcome in ("error", "unknown", "partial", "pending"):
    _show("Сервер не подтвердил результат. Проверьте состояние перед повтором.", _back)
elif _list_name and (not isinstance(_items, list) or not all(
        isinstance(i, dict) and _valid_id(i.get("id")) for i in _items)):
    _show("Не удалось разобрать список проектов или ботов. Проверьте ответ сервера.", _back)
elif _tool == "db_list_projects":
    _page = _s.get("page", 0)
    if _page * 10 >= len(_items):
        _page = 0
    _prefix = "p:alist:" if _args.get("archived") else "p:list:"
    _rows = [[(str(i.get("name") or "Без имени")[:40], "p:open:"+str(i["id"]))] for i in _items[_page*10:_page*10+10]]
    _nav = []
    if _page:
        _nav.append(("←", _prefix+str(_page-1)))
    if (_page + 1)*10 < len(_items):
        _nav.append(("Ещё →", _prefix+str(_page+1)))
    _show("\n".join(f"{i['id']}. {i.get('name','')}" for i in _items[_page*10:_page*10+10]) or "Список пуст.", *_rows, _nav,
          [("Создать","p:new"), ("Активные","p:list:0"),("Архив","p:alist:0")], [("Меню","menu")])
elif _tool == "db_list_bot_tokens":
    _pid = _args["project_id"]
    _rows = []
    for _item in _items:
        _title = str(_item.get("name") or "Бот")
        if _item.get("botUsername"):
            _title += " @" + str(_item["botUsername"]).lstrip("@")
        _rows.append([(_title[:40], f"b:card:{_pid}:{_item['id']}")])
    _show(f"Боты проекта №{_pid}" if _rows else "К проекту ещё не подключены боты.", *_rows,
          [("Подключить","b:add"), ("Меню","menu")])
elif _tool == "db_create_project" and not _valid_id(_created):
    _show("Не получен ID созданного проекта. Проверьте список перед повтором.", _back)
elif _tool == "db_create_project":
    _s["project_id"] = _created
    _show("Проект создан и выбран. Теперь опишите задачу.", [("Открыть", "p:open:"+str(_s["project_id"]))])
elif _tool == "db_add_bot_token":
    _saved = _confirmed or _legacy_ok or _valid_id(_obj.get("tokenId") or _obj.get("id"))
    _show("Бот подключён." if _saved else "Подключение не подтверждено.", [("Боты","b:list")])
elif _tool == "db_delete_project" and not (_confirmed or _legacy_ok):
    _show("Удаление проекта не подтверждено. Проверьте список перед повтором.", _back)
else:
    if _tool == "db_delete_project" and _s.get("project_id") == _args.get("project_id"):
        _s["project_id"] = 0
    def _safe(_v):
        if isinstance(_v, dict):
            return {k:_safe(v) for k,v in _v.items() if not re.search("token$|secret|authorization|password|api_key", k, re.I)}
        if isinstance(_v, list):
            return [_safe(v) for v in _v]
        return _v
    _result = _data if isinstance(_data, str) else json.dumps(_safe(_data), ensure_ascii=False, indent=2)
    _show(_result if _data else "Сервер не подтвердил операцию.", _back)
'''

PROJECTS = {"list":"list_projects", "summary":"project_summary", "create":"create_project",
            "rename":"rename_project", "archive":"archive_project", "unarchive":"unarchive_project",
            "pdel_confirmed":"delete_project"}
BOTS = {"bots":"list_bot_tokens", "token":"add_bot_token", "stat":"bot_status", "start":"start_bot",
        "stop_confirmed":"stop_bot", "re":"restart_bot", "logs":"bot_logs", "ret":"set_messages_retention",
        "bdel_confirmed":"delete_bot_token"}


def register():
    """Каждая команда вынесена на холст, транспорт и показ результата общие."""
    sheet("12 — Управление проектами")
    code("projects_start", SESSION + ROUTE, "project_action")
    routes = {key: "project_" + value for key, value in (PROJECTS | BOTS).items()}
    routes.update(open="project_card", card="bot_card", pdel="project_verify",
                  stop="project_verify", bdel="project_verify")
    condition("project_action", "project_route", routes, "agent_reply")
    code("project_card", SESSION + BUTTONS + PROJECT_CARD, "agent_reply")
    for action in PROJECTS.values():
        code("project_" + action, SESSION + f'_s["project_tool"] = "db_{action}"', "projects_call")
    code("projects_result", SESSION + BUTTONS + RESULT, "agent_reply")
    sheet("13 — Управление ботами")
    code("bot_card", SESSION + BUTTONS + BOT_CARD, "agent_reply")
    for action in BOTS.values():
        code("project_" + action, SESSION + f'_s["project_tool"] = "db_{action}"', "projects_call")
    sheet("11 — Подтверждение действий с проектом")
    code("project_verify", SESSION + BUTTONS + CONFIRM, "agent_reply")
