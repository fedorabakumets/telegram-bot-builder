"""@fileoverview Восстановление персонального доступа и повтор отложенного отключения."""

async def _authorize():
    """Операторский токен и ручная привязка имеют приоритет перед обменом."""
    _env = _os.getenv("AGENT_MCP_TOKEN_" + str(user_id), "").strip()
    _text = _s.get("text", "").strip()
    _cb = _s.get("callback", "")
    _cmd = _text.partition(" ")[0]
    _bypass = (_cmd in ("/token", "/logout", "/status", "/cancel", "/servers")
               or _text.startswith(("mcp_", "{", "```")) or _s.get("pending", "").startswith(("auth:token", "server:"))
               or _cb.startswith(("yes:logout", "no:logout", "yes:sdel:", "no:sdel:", "s:", "menu:servers",
                                  "nav:servers", "nav:account", "nav:token", "nav:status", "nav:logout", "nav:cancel")))
    _s["auth_status"] = "manual"
    if _s.get("disconnect_pending"):
        _res = await _signed("disconnect")
        _s["disconnect_pending"] = _res not in ("ok", "revoked")
        _s["auth_status"] = "unavailable" if _s["disconnect_pending"] else "revoked"
    elif _existing and not _existing.get("auto") and not _existing.get("env_bound"):
        _s["auth_status"] = "ok"
    elif _env.startswith("mcp_") and not _s.get("env_disabled") and _valid(_endpoint):
        if not _existing or _existing.get("token") != _env or _existing["url"] != _endpoint:
            _bind(_env, env_bound=True)
        _s["auth_status"] = "ok"
    elif _auto and _existing and _existing.get("auto") and _existing.get("url") == _endpoint and _existing.get("expires", 0) > _time.time() + 300:
        _s["auth_status"] = "ok"
    elif _bypass:
        if _existing:
            _s["auth_status"] = "unavailable"
    else:
        if _existing:
            _unlink(clear=False)
        if _auto:
            _s["auth_status"] = await _signed("telegram")
            if _s["auth_status"] == "revoked":
                _unlink()
    if _auto and not _bypass and _s["auth_status"] != "ok":
        _s["answer"] = ("Подключение отключено. Включите его во вкладке «Агент» конструктора."
                        if _s["auth_status"] == "revoked" else
                        "Автоматическое подключение временно недоступно. Повторите позже или используйте /token.")
        return "blocked"
    return "ready"
