"""@fileoverview Однократный перенос подключений прежнего агента из защищённого профиля."""

def _migrate(profile):
    """Переносит личную привязку один раз, сохраняя приоритет уже настроенного сервера."""
    import hashlib
    from datetime import datetime
    from urllib.parse import urlsplit
    if str(profile.get("telegram_user_id", user_id)) != str(user_id):
        raise ValueError("Другой владелец")
    if "active_project_id" in profile:
        profile.setdefault("project_id", profile.pop("active_project_id"))
    servers = profile.get("servers") or []
    profile["servers"] = servers
    token = str(profile.pop("mcp_token", "") or "").strip()
    if not token or any(s.get("builder") for s in servers):
        return
    if not _cipher or _owner != str(user_id):
        raise ValueError("Привязка требует защищённого личного профиля")
    url = str(profile.pop("mcp_url", "") or "").strip() or _os.getenv("BOT_BUILDER_URL", "").strip()
    addr = urlsplit(url)
    local = addr.scheme == "http" and addr.hostname in ("localhost", "127.0.0.1", "::1")
    if not addr.hostname or addr.username is not None or addr.fragment or (addr.scheme != "https" and not local):
        raise ValueError("Нужен безопасный адрес конструктора")
    server = dict(id=max((int(s["id"]) for s in servers), default=0)+1, name="botcraft-builder",
                  enabled=bool(profile.get('builder_enabled', True)), builder=True, transport="streamable", token=token, url=url)
    auto = profile.pop("auto_access", None) or {}
    if str(auto.get("telegram_user_id", user_id)) != str(user_id):
        raise ValueError("Привязка другого пользователя")
    if auto.get("token_hash") == hashlib.sha256(token.encode()).hexdigest():
        server.update(auto=True, connection_id=int(auto["connection_id"]),
                      expires=datetime.fromisoformat(auto["expires_at"].replace("Z", "+00:00")).timestamp())
        profile["disconnect_pending"] = bool(auto.get("pending_disconnect"))
    profile["builder_identity"] = hashlib.sha256(
        _json.dumps([url, server.get("connection_id") or token]).encode()).hexdigest()
    if not profile.get("disconnect_pending"):
        servers.insert(0, server)
    else:
        profile["project_id"] = 0
