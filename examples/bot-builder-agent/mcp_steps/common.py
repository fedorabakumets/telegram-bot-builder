"""@fileoverview Маршрутизация запросов между серверами и подготовка смешанного каталога инструментов."""
import hashlib as _hash
import json as _json
import os as _os
import asyncio as _async
import re as _re
import time as _time


def _fingerprint(server):
    """Отделяет сессии даже при изменении только одного заголовка подключения."""
    key = [server.get(k) for k in ("id", "name", "url", "token", "headers", "transport", "enabled")]
    return _hash.sha256(_json.dumps(key, sort_keys=True).encode()).hexdigest()



def _redact(value):
    """Убирает из текстового ответа известные реквизиты до передачи модели."""
    from urllib.parse import unquote_plus, urlsplit
    for srv in _s.get("servers", []):
        oauth = srv.get("oauth") or {}
        secrets = [oauth.get("client_secret"), oauth.get("refresh_token"), srv.get("token"), *(srv.get("headers") or {}).values()]
        # Версии и страницы вроде ?v=1 нельзя удалять из каждого идентификатора.
        for pair in urlsplit(srv.get("url") or "").query.split("&"):
            key, _, raw = pair.partition("=")
            decoded = unquote_plus(raw)
            if len(decoded) >= 16 or _re.search("token|secret|key|auth|pass|sign|credential|session|code|sig|bearer|pat|access", unquote_plus(key), _re.I):
                secrets.extend((raw, decoded))
        for secret in secrets:
            if secret:
                value = value.replace(secret, "[скрыто]")
                if secret.lower().startswith(("basic ", "bearer ")) and secret.partition(" ")[2]:
                    value = value.replace(secret.partition(" ")[2], "[скрыто]")
    return _re.sub(r"(?i)(?:mcp_|sk-or-v1-|bearer +)[a-z0-9._~+/-]{8,}|\d{6,}:[\w-]{25,}", "[скрыто]", value)
