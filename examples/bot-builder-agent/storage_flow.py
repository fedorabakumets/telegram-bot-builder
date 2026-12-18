"""@fileoverview Хранение данных пользователя и безопасная авторизация конструктора."""
from pathlib import Path
from graph import sheet, add, code, condition

STEPS = Path(__file__).parent / "storage_steps"


def source(*parts):
    """Встраивает код в граф, не оставляя у бота зависимостей от файлов сборки."""
    result = '_s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})\n' + '\n'.join(
        (STEPS / (name + ".py")).read_text(encoding="utf-8-sig") for name in parts)
    if parts[-1] in ("authorize", "token", "logout"):
        result += "\n" + ("agent_access = " if parts[-1] == "authorize" else "") + "await _" + parts[-1] + "()"
    if parts[-1] == "restore":
        result += "\nagent_restored = await _restore()"
    return result


def table(name, operation, target=None):
    """Ключ владельца всегда берётся из Telegram, а не из запроса модели."""
    data = dict(tableName="agent_" + name, operation=operation)
    if operation == "read":
        data.update(where=[dict(column="telegram_id", operator="equals", value="{agent_owner}")],
                    resultFormat="all_rows", saveResultTo="agent_saved_" + name)
    else:
        data.update(key="telegram_id", onConflict="update",
                    row=dict(telegram_id="{agent_owner}", payload="{agent_blob_" + name + "}"))
    add("storage_" + operation + "_" + name, "bot_table", data, target)


def register():
    """Восстанавливает изолированный сеанс один раз и сохраняет после ответа."""
    sheet("02 — Авторизация")
    code("storage_load", """
        _s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})
        agent_owner = str(user_id) if _s["chat_id"] > 0 else f"{user_id}@{_s['chat_id']}"
        agent_loaded = "yes" if _s.get("loaded") else "no"
        user_data.pop("agent_saved_state", None)
        user_data.pop("agent_saved_history", None)
    """, "storage_cached")
    condition("storage_cached", "agent_loaded", {"yes": "storage_scope_key"}, "storage_read_state")
    code("storage_scope_key", '_s = dp.workflow_data["agent_sessions"][user_id]\nagent_scope = "group" if _s["chat_id"] < 0 else "private"', "storage_scope")
    condition("storage_scope", "agent_scope", {"group":"tg_route"}, "storage_auth")
    code("storage_auth", source("access", "authorize"), "storage_access")
    condition("storage_access", "agent_access", {"ready": "tg_route"}, "agent_reply")
    code("storage_action", source("route"), "storage_route")
    condition("storage_route", "agent_action", {
        "token": "storage_token", "logout": "storage_logout", "reset": "storage_reset",
        "model": "storage_model", "settings": "storage_settings",
    }, "storage_status")
    code("storage_token", source("access", "token"), "agent_reply")
    code("storage_logout", source("access", "logout"), "agent_reply")
    code("storage_status", source("status"), "agent_reply")
    sheet("03 — Настройки агента")
    code("storage_model", source("model"), "agent_reply")
    code("storage_settings", source("settings"), "agent_reply")
    sheet("14 — История диалогов")
    table("state", "read", "storage_read_history")
    table("history", "read", "storage_restore")
    code("storage_restore", source("codec", "legacy", "migrate", "restore"), "storage_restored")
    condition("storage_restored", "agent_restored", {"yes": "storage_scope_key"}, "storage_locked")
    add("storage_locked", "message", {"messageText": "Не удалось прочитать профиль. Проверьте ключ хранилища и доступность таблиц."})
    code("storage_reset", source("reset"), "agent_reply")
    code("storage_save", source("sanitize", "codec", "save"), "storage_upsert_state")
    table("state", "upsert", "storage_upsert_history")
    table("history", "upsert")
