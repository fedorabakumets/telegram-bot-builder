"""@fileoverview Исполнение MCP-узлов с настоящим локальным транспортом и фиктивным сервером."""
import json
import os
from pathlib import Path
import sys
import textwrap
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from aiohttp import web
from aiohttp.test_utils import TestServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import graph
import mcp_flow


class TestMCP(unittest.IsolatedAsyncioTestCase):
    """Проверяет компактный и полный профили без реальных секретов и подключений."""

    async def asyncSetUp(self):
        graph.reset()
        mcp_flow.register()
        self.calls, self.events = [], []
        self.failure = None
        self.outcome = "prepared"
        self.names = ["list_sections", "search_actions", "describe_actions", "call_action"]
        app = web.Application()
        app.router.add_route("*", "/mcp", self.respond)
        self.server = TestServer(app)
        await self.server.start_server()
        self.addAsyncCleanup(self.server.close)
        self.url = str(self.server.make_url("/mcp"))
        self.s = dict(chat_id=7, servers=[dict(id=1, builder=True, name="builder", url=self.url, token="test-local-only")])
        self.dp = SimpleNamespace(workflow_data={"agent_sessions": {7: self.s}})
        env = patch.dict(os.environ, {"MCP_ALLOW_PRIVATE": "true", "MCP_TOOLS_CACHE_SECONDS": "300"})
        env.start()
        self.addCleanup(env.stop)

    async def respond(self, request):
        if request.headers.get("Authorization") != "Bearer test-local-only":
            return web.Response(status=401)
        if request.method == "DELETE":
            self.events.append("DELETE")
            return web.Response(status=204)
        packet = await request.json()
        method = packet["method"]
        self.events.append(method)
        if method != "initialize" and request.headers.get("MCP-Session-Id") != "demo":
            return web.Response(status=404)
        if method == "notifications/initialized":
            return web.Response(status=202)
        if method == "initialize":
            result = dict(protocolVersion="2025-03-26")
        elif method == "tools/list":
            result = dict(tools=[dict(name=n, inputSchema={"type":"object"}) for n in self.names])
        else:
            self.calls.append(packet["params"])
            if self.failure == "disconnect":
                request.transport.close()
                return web.Response(status=500)
            execution = dict(outcome=self.outcome, persistence=dict(confirmed=self.outcome == "saved"))
            if self.outcome == "pending":
                execution["pollAction"] = "db_bot_status"
                if packet["params"]["arguments"].get("action_id") == "db_bot_status":
                    execution = dict(outcome="read")
            result = dict(isError=self.failure == "tool", structuredContent=dict(data={"id":5}, execution=execution))
        response = dict(jsonrpc="2.0", id=packet["id"], result=result)
        if method == "tools/list":
            return web.Response(content_type="text/event-stream", text="data: " + json.dumps(response) + "\n\n")
        return web.json_response(response, headers={"MCP-Session-Id":"demo"})

    async def run_nodes(self, *names):
        for name in names:
            source = graph._nodes[name]["data"]["code"]
            env = dict(dp=self.dp, user_id=7)
            exec("async def execute():\n"+textwrap.indent(source, "    ")+"\n    return locals()", env)
            self.local = await env["execute"]()

    async def discover(self):
        await self.run_nodes("mcp_discover", "mcp_send", "mcp_catalog")

    async def test_project_profiles_and_session(self):
        self.s.update(project_tool="db_list_projects", project_args={"limit":4})
        await self.run_nodes("projects_call", "mcp_send", "mcp_result")
        self.assertEqual(self.s["project_result"], {"id":5})
        self.assertEqual(self.calls[0]["arguments"]["action_id"], "db_list_projects")
        self.names.append("db_list_projects")
        self.s["mcp_catalog"].clear()
        await self.run_nodes("projects_call", "mcp_send", "mcp_result")
        self.assertEqual(self.calls[-1]["name"], "db_list_projects")
        self.assertEqual(self.events.count("initialize"), 1)
        self.s.update(callback="s:toggle:1")
        await self.run_nodes("servers_start", "mcp_send")
        self.assertIn("DELETE", self.events)

    async def test_confirmation(self):
        await self.discover()
        self.assertEqual(len(self.s["tools"]), 4)
        args = dict(action_id="db_delete_project", args={"project_id":5})
        self.s["tool_call"] = {"function":dict(name="builder__call_action", arguments=json.dumps(args))}
        await self.run_nodes("mcp_call", "mcp_check")
        self.assertEqual(self.local["mcpdecision"], "ask")
        self.assertFalse(self.calls)
        self.s["callback"] = "yes:mcp:" + self.s["mcp_approval"]["nonce"]
        await self.run_nodes("mcp_confirm", "mcp_check", "mcp_send", "mcp_result")
        self.assertTrue(self.calls[-1]["arguments"]["args"]["confirm"])
        self.assertIn("не сохранены", self.s["tool_result"])
        await self.run_nodes("mcp_confirm", "mcp_check")
        self.assertEqual(self.local["mcpdecision"], "ask")
        self.assertEqual(len(self.calls), 1)

    async def test_failures(self):
        await self.discover()
        self.s.update(project_tool="db_list_projects", project_args={})
        self.failure = "disconnect"
        await self.run_nodes("projects_call", "mcp_send", "mcp_result")
        self.assertTrue(self.s["project_error"])
        self.assertEqual(len(self.calls), 1)
        self.failure = "tool"
        await self.run_nodes("projects_call", "mcp_send", "mcp_result")
        self.assertTrue(self.s["project_error"])
        self.assertEqual(self.events.count("initialize"), 2)
        self.s["servers"][0]["token"] = "wrong-token"
        await self.discover()
        self.assertFalse(self.s["tools"])
        self.assertIn("401", self.s["failures"][0])
        self.assertNotIn("wrong-token", str(self.s["failures"]))

    async def test_cancel_and_saved(self):
        await self.discover()
        self.s["tool_call"] = {"function": dict(name="builder__call_action", arguments=json.dumps(
            {"action_id":"db_stop_bot", "args":{"project_id":7}}))}
        await self.run_nodes("mcp_call", "mcp_check")
        self.s["callback"] = "no:mcp:"+self.s["mcp_approval"]["nonce"]
        await self.run_nodes("mcp_confirm", "mcp_check")
        self.assertEqual(self.local["mcpdecision"], "reject")
        self.assertFalse(self.calls)
        self.s["tool_call"]["function"]["arguments"] = '{"action_id":"save","args":{}}'
        self.outcome = "saved"
        await self.run_nodes("mcp_call", "mcp_check", "mcp_send", "mcp_result")
        self.assertIn("Сохранение подтверждено", self.s["tool_result"])

    async def test_dynamic_servers_and_private_network(self):
        spec = {"url":self.url, "headers":{"Authorization":"Bearer test-local-only"}}
        self.s.update(servers=[], text=json.dumps({"mcpServers":{"test":spec, "test!":spec}}))
        await self.run_nodes("servers_start")
        self.assertEqual(len(self.s["servers"]), 2)
        with patch.dict(os.environ, {"MCP_ALLOW_PRIVATE":"false"}):
            await self.discover()
            self.assertEqual(len(self.s["failures"]), 2)
            self.assertEqual(self.events, [])
        await self.discover()
        self.assertEqual(len(self.s["tools"]), 8)
        self.assertIn("test__call_action_2", self.s["mcp_bindings"])
        self.assertNotIn("test-local-only", str(self.s["tools"]))

    async def test_legacy_sse(self):
        import asyncio
        queue = asyncio.Queue()

        async def open_stream(request):
            response = web.StreamResponse(headers={"Content-Type":"text/event-stream"})
            await response.prepare(request)
            await response.write(b"event: endpoint\ndata: /events\n\n")
            while True:
                data = await queue.get()
                await response.write(b"event: message\ndata: "+json.dumps(data).encode()+b"\n\n")
                if "tools" in data["result"]:
                    return response

        async def receive(request):
            packet = await request.json()
            if "id" in packet:
                value = {} if packet["method"] == "initialize" else {"tools":[{"name":"read"}]}
                await queue.put(dict(id=packet["id"], result=value, jsonrpc="2.0"))
            return web.Response(status=202)

        app = web.Application()
        app.router.add_get("/sse", open_stream)
        app.router.add_post("/events", receive)
        server = TestServer(app)
        await server.start_server()
        self.addAsyncCleanup(server.close)
        self.s["servers"] = [dict(id=2, name="legacy", url=str(server.make_url("/sse")))]
        await self.discover()
        self.assertIn("legacy__read", self.s["mcp_bindings"], self.s["failures"])
    async def test_result_redaction(self):
        """Секреты подключения не передаются модели даже при отражении их сервером."""
        self.s["servers"][0].update(url=self.url + "?token=hidden-value",
                                    oauth=dict(client_secret="hidden-client", refresh_token="hidden-refresh"))
        self.s.update(mcp_job="call", mcp_response=dict(content=[
            dict(type="text", text="hidden-client hidden-refresh hidden-value test-local-only")]))
        await self.run_nodes("mcp_result")
        self.assertNotIn("hidden-", self.s["tool_result"])
        self.assertNotIn("test-local-only", self.s["tool_result"])

    async def test_auto_expiry_and_stop(self):
        """Отзыв автотокена помечает запись просроченной и завершает выполнение до нового запроса."""
        self.s["servers"][0].update(auto=True, expires=9000000000, token="wrong-token")
        await self.discover()
        self.assertEqual(self.s["servers"][0]["expires"], 0)
        self.s["servers"][0].update(token="test-local-only")
        await self.discover()
        self.failure = "disconnect"
        self.s.update(ai={"turn":1}, tool_call={"function":dict(name="builder__call_action",
                       arguments=json.dumps(dict(action_id="db_create_project", args={"name":"Test"})))})
        await self.run_nodes("mcp_call", "mcp_check", "mcp_send", "mcp_result")
        self.assertEqual(self.local["mcpjob"], "stop")
        self.assertNotIn("ai", self.s)
        self.assertEqual(len(self.calls), 1)
        self.assertIn("остановлена", self.s["answer"])

    async def test_missing_receipt(self):
        """Неоднозначная запись не возвращается в цикл повторных действий."""
        for outcome in ("partial", "unknown", "unverified", "saved", None):
            self.s.update(mcp_job="call", ai={}, mcp_response=dict(structuredContent=dict(execution={
                "outcome":outcome, "effect":"write", "persistence":{"confirmed":False}})))
            await self.run_nodes("mcp_result")
            self.assertEqual(self.local["mcpjob"], "stop")
            self.assertNotIn("ai", self.s)
        self.s.update(mcp_response={"isError":True, "content":[]})
        await self.run_nodes("mcp_result")
        self.assertEqual(self.local["mcpjob"], "call")
        self.assertIn("Ошибка инструмента", self.s["tool_result"])

    async def test_poll_only(self):
        """В компактном профиле после запуска проверяется статус, исходный запуск не повторяется."""
        self.outcome = "pending"
        await self.discover()
        self.s.update(tool_call={"function":dict(name="builder__call_action",
                       arguments=json.dumps(dict(action_id="db_start_bot", args={"token_id":17})))})
        await self.run_nodes("mcp_call", "mcp_check", "mcp_send", "mcp_result")
        self.assertEqual([x["arguments"]["action_id"] for x in self.calls], ["db_start_bot", "db_bot_status"])
        self.assertEqual(self.calls[-1]["arguments"]["args"], {"token_id":17})
        self.assertIn("Проверка состояния", self.s["tool_result"])
        await self.run_nodes("mcp_call", "mcp_check")
        self.assertEqual(self.local["mcpdecision"], "reject")

    async def test_short_parameters(self):
        """Короткая версия URL не портит числа в ответе, секретные параметры скрыты."""
        self.s["servers"][0]["url"] += "?v=1&api_key=xyz%20abc"
        self.s.update(mcp_job="call", mcp_response={"structuredContent":{"id":51, "text":"xyz abc xyz%20abc"}})
        await self.run_nodes("mcp_result")
        value = json.loads(self.s["tool_result"])
        self.assertEqual(value["id"], 51)
        self.assertEqual(value["text"], "[скрыто] [скрыто]")

    async def test_protect_server_changes(self):
        """Запрещает приватный адрес при добавлении и удаление по устаревшей кнопке."""
        self.s["text"] = self.url
        with patch.dict(os.environ, {"MCP_ALLOW_PRIVATE":"false"}):
            await self.run_nodes("servers_start")
        self.assertEqual(len(self.s["servers"]), 1)
        self.s.update(callback="s:delete:1")
        await self.run_nodes("servers_start")
        self.s["callback"] = self.s["reply_markup"].inline_keyboard[0][0].callback_data
        self.s["servers"][0] = dict(self.s["servers"][0], name="Замена")
        await self.run_nodes("servers_start")
        self.assertEqual(len(self.s["servers"]), 1)
        self.s.update(callback="s:delete:1")
        await self.run_nodes("servers_start")
        self.s["callback"] = self.s["reply_markup"].inline_keyboard[0][0].callback_data
        await self.run_nodes("servers_start")
        self.assertEqual(self.s["servers"], [])
