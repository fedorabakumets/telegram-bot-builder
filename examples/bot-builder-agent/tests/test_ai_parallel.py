"""@fileoverview Параллельное чтение с локального сервера MCP и барьер подтверждения."""
import asyncio
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_mcp
import ai


def tool(index, name="list_sections", args=None):
    """Формирует вызов из каталога локального сервера."""
    return dict(id=str(index), type="function", function=dict(
        name="builder__" + name, arguments=json.dumps(args or {"index": index})))


class TestParallel(unittest.IsolatedAsyncioTestCase):
    """Использует тот же сервер и обработчики запросов, что и последовательные тесты MCP."""
    run_nodes = test_mcp.TestMCP.run_nodes
    discover = test_mcp.TestMCP.discover

    async def asyncSetUp(self):
        await test_mcp.TestMCP.asyncSetUp(self)
        ai.register()
        self.outcome = "read"
        self.active = self.peak = 0
        await self.discover()
        self.state = dict(queue=[], messages=[], transcript=[], max_chars=12000, turn=1, rounds=16)
        self.s["ai"] = self.state

    async def respond(self, request):
        """Завершает запросы в обратном порядке, чтобы проверить сортировку результатов."""
        if request.method == "POST":
            packet = await request.json()
            if packet.get("method") == "tools/call":
                self.active += 1
                self.peak = max(self.active, self.peak)
                try:
                    index = packet["params"]["arguments"].get("index", 1)
                    await asyncio.sleep(0.01 * (7 - index))
                    return await test_mcp.TestMCP.respond(self, request)
                finally:
                    self.active -= 1
        return await test_mcp.TestMCP.respond(self, request)

    async def test_batches(self):
        self.state["queue"] = [tool(i) for i in range(6)]
        self.state["queue"].append(tool(6, "call_action", dict(action_id="db_delete_project", args={"project_id":5})))
        for size in (4, 2):
            await self.run_nodes("ai_next_tool")
            self.assertEqual(self.local["ai_status"], "parallel")
            self.assertEqual(len(self.state["batch"]), size)
            await self.run_nodes("ai_parallel")
            self.assertEqual(self.local["ai_status"], "collected", self.s.get("answer"))
            await self.run_nodes("ai_tool_result")
        self.assertEqual(self.peak, 4)
        self.assertEqual([msg["tool_call_id"] for msg in self.state["messages"]], list("012345"))
        self.assertEqual(self.state["messages"], self.state["transcript"])
        await self.run_nodes("ai_next_tool", "mcp_call", "mcp_check")
        self.assertEqual(self.local["mcpdecision"], "ask")
        self.assertEqual(len(self.calls), 6)

    async def test_no_write_on_failure(self):
        self.failure = "disconnect"
        self.state["queue"] = [tool(1), tool(2), tool(3, "call_action", {"action_id":"db_add_node"})]
        await self.run_nodes("ai_next_tool", "ai_parallel")
        self.assertEqual(self.local["ai_status"], "error")
        self.assertNotIn("ai", self.s)
        self.assertTrue(all(call["name"] == "list_sections" for call in self.calls))

    async def test_boundary(self):
        self.state["queue"] = [tool(1), tool(2, "call_action", {"action_id":"db_add_node"}), tool(3)]
        await self.run_nodes("ai_next_tool")
        self.assertEqual(self.local["ai_status"], "dispatch")
        self.assertEqual(self.s["tool_call"]["id"], "1")
        self.assertEqual([c["id"] for c in self.state["queue"]], ["2", "3"])

    async def test_mixed(self):
        """Локальный поиск и компактный профиль MCP возвращают разные результаты в том же порядке."""
        import test_extras
        self.state["queue"] = [
            {"id": "q", "function": {"name": "web_search", "arguments": '{"query":"клиент"}'}},
            tool(2, "call_action", {"action_id":"db_list_projects", "args":{}}),
        ]
        result = test_extras._Response([{"title": "Каталог", "url": "https://example.org"}])
        with patch("aiohttp.ClientSession.get", return_value=result):
            await self.run_nodes("ai_next_tool", "ai_parallel", "ai_tool_result")
        first, second = self.state["messages"]
        self.assertIn("Каталог", first["content"])
        self.assertNotIn("Каталог", second["content"])
        self.assertEqual(second["tool_call_id"], "2")
        self.assertEqual(self.local["ai_status"], "request")
