"""@fileoverview Привязка персонального токена к отправителю в личном чате."""

async def _token():
    """Привязка персонального токена к отправителю в личном чате."""
    import re as _re
    _text = _s.pop("text", "").strip()
    _token = _text.partition(" ")[2].strip() if _text.startswith("/") else _text
    _s["pending"] = "auth:token"
    if _token and _s.get("message"):
        try:
            await _s["message"].delete()
        except Exception:
            pass
    if _s.get("chat_id") != user_id:
        _s["answer"] = "Для подключения используйте личный чат."
    elif not _valid(_endpoint):
        _s["answer"] = "Задайте адрес конструктора BOT_BUILDER_URL в окружении бота."
    elif not _token:
        _s["answer"] = "Пришлите персональный токен конструктора с префиксом mcp_ или отмените через /cancel."
    elif not _re.fullmatch(r"mcp_[a-zA-Z0-9._~-]+", _token):
        _s["answer"] = "Не удалось распознать персональный токен. Проверьте его формат."
    else:
        if not _existing or _existing.get("token") != _token:
            _unlink()
        _bind(_token)
        _s.update(pending="", answer="Токен привязан. Проверить доступ можно через /projects.")
        if not _os.getenv("AGENT_STORAGE_KEY"):
            _s["answer"] += " Без ключа хранилища доступ действует до перезапуска."
