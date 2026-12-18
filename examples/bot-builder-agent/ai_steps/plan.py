"""@fileoverview Выделение непрерывной серии независимых чтений перед первой записью."""


def _safe_read(_call):
    """Только явный режим чтения. Неизвестные вызовы остаются на основном маршруте."""
    import json
    _fn = _call["function"]
    _name = _fn["name"]
    _binding = _s.get("mcp_bindings", {}).get(_name)
    if not _binding:
        return _name in ("web_search", "fetch_url") and not any(
            _t["function"]["name"] == _name for _t in _s.get("tools", []))
    if _binding.get("dangerous"):
        return False
    # Обновление токена OAuth и старые SSE-сессии не должны конкурировать.
    if any(_server.get("oauth") or _server.get("transport") == "sse"
           for _server in _s.get("servers", []) if _server.get("name") == _binding.get("server")):
        return False
    try:
        _args = json.loads(_fn["arguments"])
        _action = _binding["name"]
        if not isinstance(_args, dict) or "confirm" in _args:
            return False
        if _action == "call_action":
            if not _binding.get("builder") or not isinstance(_args.get("args", {}), dict):
                return False
            if "confirm" in _args.get("args", {}):
                return False
            _action = _args["action_id"]
        elif not _binding.get("builder") and _binding.get("read_only") is True:
            return True
        return _binding.get("builder") and _action in {
            "list_sections", "search_actions", "describe_actions", "get_node_schema",
            "get_node_example", "get_project_db", "get_prompt_guide", "list_operators",
            "db_list_projects", "db_get_node", "db_list_nodes", "db_find_nodes",
            "db_list_tables", "db_list_table_rows", "db_get_analytics_v2", "db_bot_status", "db_bot_logs",
        }
    except (ValueError, KeyError, TypeError):
        return False


if _s.get("cancelled"):
    _s["answer"] = "Задача остановлена."
    ai_status = "error"
else:
    _count = 0
    for _item in _a["queue"][:4]:
        if not _safe_read(_item):
            break
        _count += 1
    if _count >= 2:
        _a["batch"] = _a["queue"][:_count]
        del _a["queue"][:_count]
        ai_status = "parallel"
    else:
        _s["tool_call"] = _a["queue"].pop(0)
        _s.pop("tool_result", None)
        ai_status = "dispatch"
