"""@fileoverview Удаление чувствительных данных перед записью истории."""
import os as _os
import re as _re
from urllib.parse import unquote_plus as _unquote, urlsplit as _urlsplit

_secrets = {v for k, v in _os.environ.items() if v and len(v) > 5 and
            (k.endswith(("_KEY", "_TOKEN", "_SECRET", "_PASSWORD")) or k.startswith("AGENT_MCP_TOKEN_"))}
for _item in _s.get("servers", []):
    _oauth = _item.get("oauth") or {}
    # Короткие несекретные параметры URL не изменяют числа в истории.
    for _pair in _urlsplit(_item.get("url") or "").query.split("&"):
        _name, _, _raw = _pair.partition("=")
        _decoded = _unquote(_raw)
        if len(_decoded) >= 16 or _re.search("token|secret|key|auth|pass|sign|credential|session|code|sig|bearer|pat|access", _unquote(_name), _re.I):
            _secrets.update((_raw, _decoded))
    for _value in [_item.get("token"), *(_item.get("headers") or {}).values(),
                   _oauth.get("client_secret"), _oauth.get("refresh_token")]:
        if isinstance(_value, str) and _value:
            _secrets.add(_value)
            if _value.lower().startswith(("bearer ", "basic ")):
                _secrets.add(_value.partition(" ")[2])

def _clean(value):
    """Из истории исключаются двоичные вложения и реквизиты подключения."""
    if isinstance(value, dict):
        return {k: _clean(v) for k, v in value.items() if not _re.search(
            r"(?i)^(authorization|token|access_token|refresh_token|client_secret|password|api[_-]?key|secret|headers|image_url)$", k)}
    if isinstance(value, list):
        return [_clean(v) for v in value if not isinstance(v, dict) or v.get("type") != "image_url"]
    if isinstance(value, str):
        for secret in _secrets:
            if secret:
                value = value.replace(secret, "[скрыто]")
        return _re.sub(r"(?i)(?:mcp_|sk-|bearer\s+)[a-z0-9._~+/-]{6,}|\d{6,}:[\w-]{25,}|data:image/[^\s]+", "[скрыто]", value)
    return value

_limit = max(1, int(_os.getenv("AGENT_HISTORY_MESSAGES", "40")))
_history = _clean(_s.get("history", [])[-_limit:])
while _history and _history[0].get("role") == "tool":
    _history.pop(0)
_s["history"] = _history
