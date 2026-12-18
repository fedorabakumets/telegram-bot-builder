"""@fileoverview Формат хранения с привязкой к владельцу и назначению данных."""
import base64 as _b64
import os as _os
import json as _json

_owner = str(user_id) if _s.get("chat_id", user_id) > 0 else f"{user_id}@{_s['chat_id']}"
_key = _os.getenv("AGENT_STORAGE_KEY", "").strip()
_cipher = None
if _key:
    try:
        from cryptography.fernet import Fernet as _Fernet
        _cipher = _Fernet(_key.encode())
    except Exception:
        pass

def _encode(kind, data):
    """Не допускает незаметного перехода к открытому формату при неверном ключе."""
    raw = _json.dumps([_owner, kind, data], ensure_ascii=False, separators=(",", ":")).encode()
    if _key:
        if _cipher is None:
            raise ValueError("Проверьте AGENT_STORAGE_KEY и доступность cryptography")
        return "v1:" + _cipher.encrypt(raw).decode()
    return "public:" + _b64.urlsafe_b64encode(raw).decode()

def _decode(kind, default):
    """Игнорирует чужие строки и проверяет владельца внутри полезной нагрузки."""
    rows = user_data.pop("agent_saved_" + kind, []) or []
    for row in reversed(rows):
        # При чтении по подписи bot_table возвращает исходные имена колонок.
        if "telegram_id" in row and str(row["telegram_id"]) != _owner:
            continue
        if "telegram_id" not in row and _owner not in map(str, row.values()):
            continue
        payload = row.get("payload")
        if payload is None:
            candidates = [v for v in row.values() if isinstance(v, str) and v.startswith(("v1:", "public:"))]
            if len(candidates) != 1:
                raise ValueError("Не удалось однозначно определить данные строки")
            payload = candidates[0]
        version, value = payload.split(":", 1)
        if version == "v1" and _cipher:
            raw = _cipher.decrypt(value.encode())
        elif version == "public":
            raw = _b64.urlsafe_b64decode(value)
        else:
            raise ValueError("Неизвестный формат")
        owner, saved_kind, data = _json.loads(raw)
        if owner != _owner or saved_kind != kind:
            raise ValueError("Не совпадает владелец или вид записи")
        if version == "public" and kind == "state":
            for key in ("servers", "mcp_token", "mcp_url", "auto_access"):
                data.pop(key, None)
        return data
    return default
