"""@fileoverview Привязка доступа к Telegram-отправителю и подписанный обмен конструктора."""
import os as _os
import time as _time
import json as _json
import hashlib as _hashlib
import hmac as _hmac
import secrets as _secrets
import datetime as _dt
from urllib.parse import urlsplit as _split

_endpoint = _os.getenv("BOT_BUILDER_URL", "").strip()
_auto = _os.getenv("AGENT_AUTO_AUTH_ENABLED", "").lower() in ("true", "1", "yes", "on")
_existing = next((_v for _v in _s.get("servers", []) if _v.get("builder")), None)

def _valid(raw):
    """Секреты отправляются по HTTPS или на локальный адрес разработки."""
    try:
        url = _split(raw)
        return bool(url.hostname and not url.username and not url.password and not url.query and not url.fragment
                    and (url.scheme == "https" or (url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1"))))
    except ValueError:
        return False

def _unlink(clear=True):
    """Сбрасывает состояние конструктора, сохраняя пользовательские серверы."""
    _s["servers"] = [s for s in _s.get("servers", []) if not s.get("builder")]
    for key in ("mcp_sessions", "mcp_catalog", "mcp_approval", "mcp_bindings", "tools",
                "project_args", "project_result", "project_confirm", "messages", "tool_calls"):
        _s.pop(key, None)
    if clear:
        _s.update(project_id=0, history=[], pending="")
        for key in ("ai", "project_confirmation", "mcp_request", "mcp_response", "mcp_server", "mcp_lists",
                    "builder_identity", "tool_call", "tool_result", "images", "ai_messages"):
            _s.pop(key, None)

def _bind(token, **fields):
    """Заменяет запись конструктора, не конфликтуя с идентификаторами внешних серверов."""
    # Обновление токена одной автоматической привязки сохраняет диалог.
    # При смене подключения старые данные в новый контекст не переносятся.
    identity = _hashlib.sha256(_json.dumps([_endpoint, fields.get("connection_id") or token]).encode()).hexdigest()
    if fields.get("auto") or fields.get("env_bound"):
        _unlink(clear=identity != _s.get("builder_identity"))
    else:
        _unlink(clear=False)
    _s["builder_identity"] = identity
    ident = max([int(s.get("id") or 0) for s in _s["servers"]] + [0]) + 1
    _s["servers"].insert(0, dict(name="botcraft_builder", id=ident, enabled=True, builder=True,
                                 token=token, url=_endpoint, **fields))
    _s.update(auth_status="ok", disconnect_pending=False, env_disabled=False)

async def _signed(action):
    """Отправляет каноническое тело с одноразовой подписью и проверяет владельца ответа."""
    import aiohttp
    secret = _os.getenv("AGENT_AUTO_AUTH_SECRET", "").encode()
    if not _valid(_endpoint) or len(secret) < 32:
        return "unavailable"
    url = _split(_endpoint)
    path = "/api/auth/agent/" + action
    who = callback_query.from_user
    if who.id != user_id or getattr(who, "is_bot", False):
        return "unavailable"
    payload = {"id": user_id}
    if action == "telegram":
        payload["firstName"] = getattr(who, "first_name", "") or ""
        if getattr(who, "last_name", ""):
            payload["lastName"] = who.last_name
        if getattr(who, "username", ""):
            payload["username"] = who.username
    body = _json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode()
    stamp, nonce = str(int(_time.time())), _secrets.token_hex(16)
    canonical = "\n".join(("POST", path, stamp, nonce, _hashlib.sha256(body).hexdigest())).encode()
    headers = {"Content-Type": "application/json", "X-Agent-Timestamp": stamp, "X-Agent-Nonce": nonce,
               "X-Agent-Id": _os.getenv("AGENT_AUTO_AUTH_ID", "bot-builder-agent"),
               "X-Agent-Signature": _hmac.new(secret, canonical, "sha256").hexdigest()}
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as session:
            async with session.post(url._replace(path=path).geturl(), data=body, headers=headers,
                                    allow_redirects=False) as response:
                raw = bytearray()
                async for chunk in response.content.iter_chunked(8192):
                    raw.extend(chunk)
                    if len(raw) > 8192:
                        return "unavailable"
                result = _json.loads(raw)
                if response.status != 200:
                    return "revoked" if result.get("error") == "CONNECTION_REVOKED" else "unavailable"
        if action == "disconnect":
            return "ok" if result.get("success") is True else "unavailable"
        expires = _dt.datetime.fromisoformat(result["expiresAt"].replace("Z", "+00:00")).timestamp()
        if (result["ownerId"] != user_id or result["connectionId"] <= 0 or
                not result["token"].startswith("mcp_") or expires <= _time.time()):
            return "unavailable"
        _bind(result["token"], auto=True, expires=expires, connection_id=result["connectionId"])
        return "ok"
    except Exception:
        return "unavailable"
