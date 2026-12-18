"""@fileoverview Безопасные подписи вызовов MCP и локальных инструментов."""


def _progress(session):
    """Показывает имя действия без аргументов, содержимого запроса и авторизации."""
    import json
    import re
    function = session["tool_call"]["function"]
    name = function.get("name", "")
    if (not isinstance(name, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", name)
            or name.lower().startswith(("mcp_", "sk-or-"))):
        return "Вызываю инструмент…"
    binding = session.get("mcp_bindings", {}).get(name)
    if name == "call_action" and not binding or (binding and binding.get("builder") and binding["name"] == "call_action"):
        try:
            args = function["arguments"]
            action = (json.loads(args) if isinstance(args, str) else args)["action_id"]
            if re.fullmatch("[a-z][a-z0-9_]{0,95}", action) and not action.startswith("mcp_"):
                name = name.removesuffix("call_action") + action
        except (KeyError, TypeError, ValueError):
            pass
    labels = {
        "web_search": "Ищу в интернете", "fetch_url": "Читаю страницу",
        "list_sections": "Смотрю доступные разделы", "search_actions": "Ищу подходящее действие",
        "describe_actions": "Читаю параметры действий", "call_action": "Выполняю действие",
        "db_list_projects": "Читаю список проектов", "get_project_db": "Читаю сценарий проекта",
        "get_node_schema": "Читаю схему ноды", "get_node_example": "Читаю пример ноды",
        "db_get_node": "Читаю ноду", "db_list_nodes": "Читаю список нод", "db_find_nodes": "Ищу ноды",
        "db_add_node": "Добавляю ноду", "db_update_node": "Изменяю ноду", "db_remove_node": "Удаляю ноду",
        "db_connect_nodes": "Соединяю ноды", "db_apply_ops": "Применяю изменения сценария",
        "update_project_db": "Сохраняю сценарий проекта", "db_list_tables": "Читаю список таблиц",
        "db_list_table_rows": "Читаю строки таблицы", "db_add_table_rows": "Добавляю строки таблицы",
        "db_edit_table_cells": "Изменяю ячейки таблицы", "db_apply_table_ops": "Применяю изменения таблицы",
        "db_get_analytics_v2": "Читаю аналитику", "db_bot_status": "Проверяю состояние бота",
        "db_start_bot": "Запускаю бота", "db_stop_bot": "Останавливаю бота",
        "db_restart_bot": "Перезапускаю бота", "db_bot_logs": "Читаю журнал бота",
    }
    label = labels.get(name.split("__")[-1])
    return f"{label} · {name}" if label else "Вызываю " + name
