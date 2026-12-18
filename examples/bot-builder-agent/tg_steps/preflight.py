"""@fileoverview Проверка настроек до чтения хранилища и перед первым запросом модели."""

PREFLIGHT = r'''
import os as _os
from urllib.parse import urlsplit as _split
_s = dp.workflow_data["agent_sessions"][user_id]


def _config_error():
    """Возвращает только имя неверной настройки без её значения и содержимого исключений."""
    for name, low, high in [
        ("AGENT_HISTORY_MESSAGES", 2, None),
        ("AGENT_MAX_ROUNDS", 1, None),
        ("AGENT_MAX_RESULT_CHARS", 200, None),
        ("AI_MAX_TOKENS", 1, None),
        ("AI_TEMPERATURE", 0, 2),
        ("MCP_TOOLS_CACHE_SECONDS", 0, None),
    ]:
        if name not in _os.environ:
            continue
        try:
            value = (float if name == "AI_TEMPERATURE" else int)(_os.environ[name])
            if not (low <= value <= (high if high is not None else 2**63 - 1)):
                return name
        except ValueError:
            return name
    ids = _os.getenv("TELEGRAM_ALLOWED_IDS", "").strip()
    if ids:
        parts = [part.strip() for part in ids.split(",") if part.strip()]
        if not parts or any(not part.isascii() or not part.isdecimal() or len(part) > 19
                            or not 0 < int(part) < 2**63 for part in parts):
            return "TELEGRAM_ALLOWED_IDS"
    auto = _os.getenv("AGENT_AUTO_AUTH_ENABLED", "").lower() in ("true", "1", "yes", "on")
    address = _os.getenv("BOT_BUILDER_URL", "").strip()
    if auto or address:
        try:
            url = _split(address)
            local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1")
            if (not url.hostname or url.username is not None or url.query or url.fragment
                    or any(ch.isspace() for ch in address) or url.port == 0
                    or not (url.scheme == "https" or local)):
                return "BOT_BUILDER_URL"
        except ValueError:
            return "BOT_BUILDER_URL"
    if auto and len(_os.getenv("AGENT_AUTO_AUTH_SECRET", "").encode()) < 32:
        return "AGENT_AUTO_AUTH_SECRET"
    if _os.getenv("AGENT_STORAGE_KEY", "").strip():
        try:
            from cryptography.fernet import Fernet
            Fernet(_os.environ["AGENT_STORAGE_KEY"].strip().encode())
        except Exception:
            return "AGENT_STORAGE_KEY"
    return ""


_bad = _config_error()
agent_config = "blocked" if _bad else "ready"
if _bad:
    _s.update(message=None, text="", callback="", busy=False)
    _notice = "Проверьте настройку " + _bad + "." if _s["chat_id"] == user_id else "Ошибка конфигурации агента."
    await bot.send_message(chat_id=_s["chat_id"], text=_notice)
'''

MODEL_READY = '''
import os as _os
_s = dp.workflow_data["agent_sessions"][user_id]
agent_model_ready = "blocked"
if not _os.getenv("OPENROUTER_API_KEY", "").strip():
    _s["answer"] = "Для запроса модели укажите OPENROUTER_API_KEY в окружении бота."
elif not str(_s.get("model") or _os.getenv("AI_MODEL", "")).strip():
    _s["answer"] = "Выберите модель через /model или укажите AI_MODEL в окружении бота."
else:
    agent_model_ready = "ready"
'''
