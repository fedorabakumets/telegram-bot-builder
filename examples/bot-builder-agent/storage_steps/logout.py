"""@fileoverview Подтверждённое отключение доступа с повтором при сбое сети."""

async def _logout():
    """Подтверждённое отключение доступа с повтором при сбое сети."""
    _s["disconnect_pending"] = bool(_s.get("disconnect_pending") or (_existing and _existing.get("auto")))
    _unlink()
    _s.update(env_disabled=True, auth_status="manual", answer="Доступ отключён. История и выбор проекта очищены.")
    if _s["disconnect_pending"]:
        _s["disconnect_pending"] = await _signed("disconnect") not in ("ok", "revoked")
        if _s["disconnect_pending"]:
            _s["answer"] += " Сервер недоступен. Повторю отключение при следующем обращении."
