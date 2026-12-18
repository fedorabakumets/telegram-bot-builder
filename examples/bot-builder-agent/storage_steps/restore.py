"""@fileoverview Восстановление только постоянных полей, без сообщений Telegram и выполняющихся задач."""
async def _restore():
    """Восстанавливает профиль без передачи секретов в переменные бота."""
    agent_restored = "no"
    try:
        _profile = await _read_profile()
        _history = _decode("history", [])
        if _key and not _cipher:
            raise ValueError()
        if not isinstance(_profile, dict) or not isinstance(_history, list):
            raise ValueError()
        _s.update(model=_profile.get("model") or _os.getenv("AI_MODEL", ""),
                  history=_history, settings=_profile.get("settings") or {},
                  project_id=int(_profile.get("project_id") or 0),
                  builder_identity=_profile.get("builder_identity"),
                  servers=_profile.get("servers", []), pending=_profile.get("pending") or "",
                  disconnect_pending=bool(_profile.get("disconnect_pending")),
                  env_disabled=bool(_profile.get("env_disabled")), loaded=True)
        agent_restored = "yes"
    except Exception:
        _s["loaded"] = False
    return agent_restored
