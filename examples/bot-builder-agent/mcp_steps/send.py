"""@fileoverview Передача запросов MCP с отдельным кэшем инструментов каждого пользователя."""
async def _request(server, method, params):
    """Не передаёт секреты модели и не хранит клиентские соединения между шагами."""
    from urllib.parse import urlsplit, urlunsplit
    if server.get("oauth") and method != "close":
        await _oauth_refresh(server)
    url = urlsplit(server["url"])
    path = url.path.rstrip("/")
    if server.get("builder") and not path.endswith("/mcp"):
        path += "/mcp"
        url = url._replace(path=path)
    headers = dict(server.get("headers") or {})
    if server.get("token"):
        headers["Authorization"] = "Bearer " + server["token"]
    key = _fingerprint(server)
    session = _s.setdefault("mcp_sessions", {}).setdefault(key, {})
    cache = _s.setdefault("mcp_catalog", {})
    if method == "tools/list" and cache.get(key, (0,))[0] > _time.monotonic():
        return cache[key][1]
    config = dict(server, url=urlunsplit(url), headers=headers)
    try:
        try:
            result = await _mcp_rpc(config, method, params, session)
        except Exception as error:
            if server.get("auto") and server.get("builder") and "HTTP 401" in str(error):
                server["expires"] = 0
                session.clear()
                _s["auth_status"] = "unavailable"
            if server.get("oauth") and "HTTP 401" in str(error):
                await _oauth_refresh(server, force=True)
                if method == "tools/list":
                    return await _mcp_rpc(dict(config, headers=dict(headers, Authorization="Bearer " + server["token"])), method, params, {})
            if method != "tools/list" or (isinstance(error, _McpError) and "404" not in str(error)):
                raise
            session.clear()
            result = await _mcp_rpc(config, method, params, session)
    except BaseException:
        cache.pop(key, None)
        raise
    if method == "tools/list":
        cache[key] = (_time.monotonic() + int(_os.getenv("MCP_TOOLS_CACHE_SECONDS", "300")), result)
    if method == "close":
        cache.pop(key, None)
        _s["mcp_sessions"].pop(key, None)
    return result


async def _poll_status(server, action, arguments, reply):
    """Проверяет только известные операции чтения один раз, не повторяя исходную запись."""
    if not server.get("builder") or reply.get("isError"):
        return
    structured = reply.get("structuredContent") or {}
    if not isinstance(structured, dict):
        return
    execution = structured.get("execution") or (reply.get("_meta") or {}).get("botcraft") or {}
    poll = execution.get("pollAction")
    if execution.get("outcome") != "pending" or not poll:
        return
    expected = {"db_start_bot": "db_bot_status", "db_restart_bot": "db_bot_status",
                "db_start_offline_bots": "db_bot_status", "db_restart_all_bots": "db_get_restart_all_job",
                "db_start_chat_access_check": "db_get_chat_access_check", "db_start_broadcast": "db_get_broadcast"}
    if expected.get(action) != poll:
        return
    required = {"db_bot_status": ("token_id",), "db_get_restart_all_job": ("project_id", "job_id"),
                "db_get_chat_access_check": ("project_id", "token_id"),
                "db_get_broadcast": ("project_id", "resource_id")}
    data = structured.get("data") or {}
    if not isinstance(data, dict):
        return
    fields = {}
    for key in required[poll]:
        camel = key[:-3] + "Id"
        value = arguments.get(key, data.get(key, data.get(camel)))
        if key == "job_id":
            import uuid
            value = str(uuid.UUID(str(value)))
        elif type(value) is not int or value <= 0:
            return
        fields[key] = value
    catalog = {item["name"] for item in await _request(server, "tools/list", {})}
    if poll in catalog:
        request = {"name": poll, "arguments": fields}
    elif "call_action" in catalog:
        request = {"name": "call_action", "arguments": {"action_id": poll, "args": fields}}
    else:
        return
    result = await _request(server, "tools/call", request)
    if not result.get("isError"):
        _s["mcp_poll_result"] = result.get("structuredContent") or result.get("content")


async def _send_job():
    """Ограничивает параллелизм каталога и не повторяет вызовы инструментов."""
    job = _s["mcp_job"]
    if job == "discover":
        pool = _async.Semaphore(4)

        async def list_one(server):
            async with pool:
                try:
                    return server, await _async.wait_for(_request(server, "tools/list", {}), 18)
                except Exception as exc:
                    return server, str(exc) if isinstance(exc, _McpError) else "нет соединения"

        enabled = [s for s in _s.get("servers", []) if s.get("enabled", True)]
        _s["mcp_lists"] = await _async.gather(*(list_one(s) for s in enabled))
        return
    if job in ("close", "probe"):
        server = _s.pop("mcp_server")
        if job == "close":
            try:
                await _async.wait_for(_request(server, "close", {}), 5)
            except Exception:
                pass
        else:
            _s.get("mcp_catalog", {}).pop(_fingerprint(server), None)
            tools = await _async.wait_for(_request(server, "tools/list", {}), 20)
            _s["answer"] = f"Соединение установлено. Доступно инструментов: {len(tools)}."
        return
    if job == "projects":
        server = next((s for s in _s.get("servers", []) if s.get("builder") and s.get("enabled", True)), None)
        if not server:
            raise _McpError("Подключите конструктор через /token")
        tools = await _request(server, "tools/list", {})
        names = {t["name"] for t in tools}
        name, args = _s["project_tool"], _s["project_args"]
        if name not in names:
            if "call_action" not in names:
                raise _McpError("Действие недоступно в текущем профиле MCP")
            name, args = "call_action", {"action_id": name, "args": args}
    else:
        binding, args = _s.pop("mcp_request")
        server = next((s for s in _s["servers"] if s.get("enabled", True) and _fingerprint(s) == binding["key"]), None)
        if not server:
            raise _McpError("Подключение изменилось. Обновите список инструментов")
        name = binding["name"]
    action = args["action_id"] if name == "call_action" and server.get("builder") else name
    fields = args["args"] if name == "call_action" and server.get("builder") else args
    response = await _request(server, "tools/call", {"name": name, "arguments": args})
    _s["mcp_response"] = response
    _s["mcp_action"] = (_fingerprint(server), action)
    try:
        await _async.wait_for(_poll_status(server, action, fields, response), 12)
    except Exception:
        # Не подменяем квитанцию уже принятой операции ошибкой проверки статуса.
        _s["mcp_poll_result"] = None


_s.pop("mcp_response", None)
_s.pop("mcp_action", None)
_s.pop("mcp_poll_result", None)
_s["mcp_error"] = ""
try:
    await _async.wait_for(_send_job(), 150)
except Exception as _exc:
    _s["mcp_error"] = str(_exc) if isinstance(_exc, _McpError) else "Соединение MCP прервано. Проверьте состояние до повтора."
    if _s["mcp_job"] == "probe":
        _s["answer"] = _s["mcp_error"]
mcpjob = _s["mcp_job"]
