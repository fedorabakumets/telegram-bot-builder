"""@fileoverview Сборка визуальных маршрутов MCP без внешнего сервиса."""
from pathlib import Path
from interruptible import interruptible
from graph import sheet, code, condition

STEPS = Path(__file__).with_name("mcp_steps")
SESSION = '_s = dp.workflow_data.setdefault("agent_sessions", {}).setdefault(user_id, {})\n'


def source(*names):
    """Встраивает исходники в редактируемое поле Python-ноды при сборке проекта."""
    return SESSION + "\n".join((STEPS / (name + ".py")).read_text(encoding="utf-8-sig") for name in names)


def register():
    """Подключает конструктор, произвольные серверы, выполнение и подтверждение."""
    sheet("08 — MCP-серверы")
    code("servers_start", source("servers"), "servers_route")
    condition("servers_route", "serveraction", {"send": "mcp_send", "oauth": "oauth_start"}, "agent_reply")
    sheet("09 — Получение инструментов")
    code("mcp_discover", SESSION + '_s.update(mcp_job="discover", mcp_lists=[], mcp_waiting=set())', "mcp_send")
    code("mcp_catalog", source("common", "catalog"), "ai_start")
    sheet("10 — Выполнение инструментов")
    code("projects_call", SESSION + '_s["mcp_job"] = "projects"', "mcp_send")
    code("mcp_send", interruptible(source("common", "transport", "oauth_refresh", "send"),
                                   "mcpjob", "stop"), "mcp_return")
    condition("mcp_return", "mcpjob", {
        "discover": "mcp_catalog", "projects": "mcp_result", "call": "mcp_result"}, "agent_reply")
    code("mcp_result", source("common", "result"), "mcp_destination")
    condition("mcp_destination", "mcpjob", {"projects": "projects_result", "stop": "agent_reply"}, "ai_tool_result")
    sheet("11 — Подтверждение действий")
    code("mcp_call", SESSION + '_s["mcp_confirming"] = False', "mcp_check")
    code("mcp_confirm", SESSION + '_s["mcp_confirming"] = True', "mcp_check")
    code("mcp_check", source("prepare"), "mcp_decision")
    condition("mcp_decision", "mcpdecision", {"call": "mcp_send", "reject": "ai_tool_result"}, "agent_reply")
