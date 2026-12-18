"""@fileoverview Выбор действия по проверенной команде, подтверждению или ожидаемому вводу."""
_text = _s.get("text", "").strip()
_command = _text.split(maxsplit=1)[0].lower() if _text else ""
agent_action = "status"
if _s.get("callback") == "yes:logout":
    agent_action = "logout"
elif _command in ("/token", "/model", "/settings", "/status", "/reset"):
    agent_action = _command[1:]
elif _text.startswith("mcp_"):
    agent_action = "token"
elif _s.get("pending", "").startswith("auth:"):
    agent_action = _s["pending"].partition(":")[2]
_s["pending"] = ""
