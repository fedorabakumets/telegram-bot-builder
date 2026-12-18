"""@fileoverview Встроенная авторизация MCP через OAuth и одноразовую ссылку."""
from pathlib import Path
from graph import sheet, code


def register():
    """Встраивает обработчики и слушатель в сценарий без внешнего приложения."""
    root = Path(__file__).parent
    sheet("08 — MCP-серверы")
    sources = ("mcp_steps/oauth_refresh.py", "oauth_steps/discover.py", "oauth_steps/listener.py", "oauth_steps/start.py")
    code("oauth_start", "\n".join((root / p).read_text(encoding="utf-8-sig") for p in sources), "agent_reply")
