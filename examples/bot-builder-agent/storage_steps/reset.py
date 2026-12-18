"""@fileoverview Сброс диалога без изменения серверов и проекта."""
_s.update(history=[], answer="История диалога очищена.")
for _field in ("ai", "mcp_request", "mcp_response", "messages", "tool_calls", "tool_call", "tool_result", "mcp_approval", "images", "ai_messages"):
    _s.pop(_field, None)
