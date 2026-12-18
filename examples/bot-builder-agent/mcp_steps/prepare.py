"""@fileoverview Контроль аргументов и одноразовое подтверждение перед обращением к MCP."""


def _prepare():
    import json
    import secrets
    import time
    from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

    if _s.pop("mcp_confirming", False):
        approval = _s.get("mcp_approval")
        choice = _s.get("callback", "")
        if not approval or approval["chat"] != _s["chat_id"] or choice not in ("yes:mcp:" + approval["nonce"], "no:mcp:" + approval["nonce"]):
            _s["answer"] = "Это подтверждение больше не действует."
            return "ask"
        _s.pop("mcp_approval")
        if not choice.startswith("yes:") or approval["expires"] < time.monotonic():
            _s["tool_result"] = "Пользователь не подтвердил операцию. Не повторяй её."
            return "reject"
        binding, args = approval["request"]
        if approval["confirm"]:
            (args["args"] if binding["name"] == "call_action" else args)["confirm"] = True
        _s["mcp_request"] = binding, args
        return "call"

    function = _s["tool_call"]["function"]
    binding = _s.get("mcp_bindings", {}).get(function["name"])
    if not binding:
        raise ValueError()
    args = json.loads(function.get("arguments") or "{}")
    if not isinstance(args, dict):
        raise ValueError()
    json.dumps(args, allow_nan=False)
    schema = binding["schema"]
    if any(field not in args and field != "confirm" for field in schema.get("required", [])):
        raise ValueError()
    for key, value in args.items():
        field = schema.get("properties", {}).get(key)
        if field is None and schema.get("additionalProperties") is False:
            raise ValueError()
        if not isinstance(field, dict):
            continue
        kind = field.get("type")
        kinds = {"string": str, "array": list, "object": dict, "integer": int, "number": (int, float), "boolean": bool}
        if isinstance(kind, str) and kind in kinds and (not isinstance(value, kinds[kind])
                or kind in ("integer", "number") and isinstance(value, bool)):
            raise ValueError()
        if "enum" in field and value not in field["enum"]:
            raise ValueError()
    action = binding["name"]
    target = args
    if binding["builder"] and action == "call_action":
        action = args["action_id"]
        target = args.setdefault("args", {})
        if not isinstance(action, str) or not action or action == "call_action" or not isinstance(target, dict):
            raise ValueError()
    if (binding["key"], action) in _s.get("mcp_waiting", set()):
        _s["tool_result"] = "Задание уже принято. Запросите состояние через pollAction, не повторяйте запуск."
        return "reject"
    dangerous = {"db_delete_project", "db_delete_bot_token", "db_delete_version", "db_prune_versions",
                 "db_stop_bot", "db_restart_all_bots", "db_start_offline_bots"}
    confirm = binding["builder"] and action in dangerous
    if confirm or binding["dangerous"] or target.get("confirm"):
        nonce = secrets.token_hex(8)
        _s["mcp_approval"] = dict(nonce=nonce, chat=_s["chat_id"], expires=time.monotonic()+300,
                                  request=(binding, args), confirm=confirm)
        ids = ", ".join(f"{key}={value}" for key, value in target.items() if key.endswith("_id") and str(value).isdigit())
        _s["answer"] = f"Подтвердите действие {action[:100]} на сервере {binding['server']}. " + ids[:150]
        _s["reply_markup"] = InlineKeyboardMarkup(inline_keyboard=[[
            InlineKeyboardButton(text="Подтвердить", callback_data="yes:mcp:" + nonce),
            InlineKeyboardButton(text="Отменить", callback_data="no:mcp:" + nonce)]])
        return "ask"
    _s["mcp_request"] = binding, args
    return "call"


try:
    mcpdecision = _prepare()
except Exception:
    _s["tool_result"] = "Ошибка MCP. Неизвестный инструмент или неверные аргументы."
    mcpdecision = "reject"
_s["mcp_job"] = "call"
