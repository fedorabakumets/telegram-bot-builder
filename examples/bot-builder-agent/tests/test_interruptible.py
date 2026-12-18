"""@fileoverview Остановка активного сетевого запроса сигналом нативной кнопки."""
import asyncio
import os
from pathlib import Path
import sys
import textwrap
import unittest
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ai
import graph
import mcp_flow
import telegram_flow


class TestInterruptible(unittest.IsolatedAsyncioTestCase):
    """Проверяет изолированное прерывание и отсутствие повторов побочных действий."""

    def setUp(self):
        graph.reset()
        telegram_flow.register()
        ai.register()
        mcp_flow.register()
        self.session = dict(busy=True, stop_key="current", mcp_job="call", mcp_request=("old", {}),
                            ai=dict(model="demo", messages=[], temperature=0, tokens=50, final=False, tools=[]))
        self.variables = {7: {"agent_stop_id": "stale"}, 8: {"agent_stop_id": "current"}}
        self.dp = SimpleNamespace(workflow_data={"agent_sessions": {7: self.session}})

    async def execute(self, name):
        """Запускает код из графа, сохраняя изоляцию локальных переменных."""
        source = graph._nodes[name]["data"]["code"]
        env = dict(user_id=7, dp=self.dp, all_user_data=self.variables)
        exec("async def execute():\n" + textwrap.indent(source, "    ") + "\n    return locals()", env)
        return await env["execute"]()

    async def test_cancel_during_openrouter(self):
        """Чужая и устаревшая кнопки не должны отменять задачу."""
        started, stopped = asyncio.Event(), asyncio.Event()

        class Pending:
            """Ожидает отмены вместо получения ответа от сервера."""

            async def __aenter__(self):
                started.set()
                try:
                    await asyncio.sleep(45)
                finally:
                    stopped.set()

            async def __aexit__(self, *args):
                pass

        with patch.dict(os.environ, {"OPENROUTER_API_KEY": "test-key"}), patch(
                "aiohttp.ClientSession.post", return_value=Pending()) as send:
            request = asyncio.create_task(self.execute("ai_request"))
            await asyncio.wait_for(started.wait(), timeout=4)
            self.assertFalse(request.done())
            self.variables[7]["agent_stop_id"] = "current"
            result = await asyncio.wait_for(request, timeout=1)
        self.assertTrue(stopped.is_set())
        self.assertEqual(send.call_count, 1)
        self.assertEqual(result["ai_status"], "error")
        self.assertEqual(self.session["answer"], "Задача остановлена.")
        self.assertNotIn("ai", self.session)

    async def test_stop_before_mcp(self):
        """Нажатие перед вызовом не оставляет доступных для повторения аргументов."""
        self.variables[7]["callback_data"] = "run:stop:current"
        self.assertEqual((await self.execute("mcp_send"))["mcpjob"], "stop")
        self.assertNotIn("mcp_request", self.session)
        self.assertTrue(self.session["cancelled"])
        keys = list(graph._nodes)
        self.assertLess(keys.index("tg_cb_stop"), keys.index("tg_cb_run"))
