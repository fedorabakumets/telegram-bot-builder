"""@fileoverview Формирует отдельные данные профиля и истории для узлов таблиц."""
_profile = {k: _s[k] for k in ("builder_identity", "project_id", "model", "settings", "disconnect_pending", "env_disabled") if k in _s}
_profile = _clean(_profile)
if _cipher:
    _profile["servers"] = [s for s in _s.get("servers", []) if not s.get("env_bound")]
    _profile["pending"] = _s.get("pending", "")
agent_owner = str(user_id) if _s.get("chat_id", user_id) > 0 else f"{user_id}@{_s['chat_id']}"
agent_blob_state = _encode("state", _profile)
agent_blob_history = _encode("history", _history)
