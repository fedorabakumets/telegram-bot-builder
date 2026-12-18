"""@fileoverview Локальные ответы OpenRouter и MCP без доступа к внешней сети."""
import asyncio
import json
import os
import sys
from contextlib import asynccontextmanager
from unittest.mock import patch

from aiohttp import ClientSession, web


def restrict_network(event, args):
    """Запрещает DNS и TCP за пределами loopback даже для неизвестных библиотек."""
    if event not in {"socket.connect", "socket.getaddrinfo"}:
        return
    address = args[1][0] if event == "socket.connect" else args[0]
    if address not in {"127.0.0.1", "::1", "localhost"}:
        raise AssertionError(f"Внешняя сеть в тесте запрещена: {address}")


def calls(*names):
    """Формирует OpenAI-совместимый ответ с вызовами инструментов."""
    return dict(role="assistant", content=None, tool_calls=[
        dict(id=f"call_{i}", type="function", function=dict(name="botcraft_builder__" + name, arguments="{}"))
        for i, name in enumerate(names)
    ])


class Services:
    """Разделяет журнал запросов и управляемую очередь ответов модели."""
    def __init__(self):
        self.queue, self.requests, self.rpc, self.violations = [], [], [], []
        self.profile = ["db_list_projects", "get_profile"]
        self.failure = None
        self.waiting, self.release = asyncio.Event(), asyncio.Event()

    async def openrouter(self, request):
        """Принимает настоящий HTTP-запрос и выдаёт один запрограммированный ответ."""
        body = await request.json()
        self.requests.append(body)
        if request.headers.get("Authorization") != "Bearer local-model-test":
            self.violations.append("Не задан ключ модели")
        if "mcp_FAKE" in json.dumps(body):
            self.violations.append("Утечка токена в модель")
        item = self.queue.pop(0) if self.queue else "Ответ модели"
        if item == "suspend":
            self.waiting.set()
            await self.release.wait()
            item = "Этот ответ не должен быть доставлен"
        if isinstance(item, int):
            return web.Response(status=item)
        if item == "invalid":
            return web.Response(text="{", content_type="application/json")
        if isinstance(item, str):
            item = dict(role="assistant", content=item)
        return web.json_response({"choices":[{"message":item, "finish_reason":"stop"}]})

    async def mcp(self, request):
        """Проверяет авторизацию, последовательность MCP и возврат структурированных данных."""
        if request.method == "DELETE":
            return web.Response(status=204)
        packet = await request.json()
        name = packet["method"]
        self.rpc.append(packet)
        if not request.headers.get("Authorization", "").startswith("Bearer mcp_FAKE"):
            self.violations.append("Отсутствует авторизация MCP")
            return web.Response(status=401)
        if name == "notifications/initialized":
            return web.Response(status=202)
        if name == "initialize":
            result = dict(protocolVersion="2025-03-26", capabilities={"tools":{}},
                          serverInfo=dict(name="fixture", version="1"))
        elif name == "tools/list":
            result = {"tools":[dict(name=n, description=n, inputSchema={"type":"object", "properties":{}})
                               for n in self.profile]}
        elif name == "tools/call":
            if self.failure:
                return web.Response(status=self.failure)
            data = {"projects":[{"id":123, "name":"TestProject123"}]}
            result = {"content":[{"type":"text", "text":json.dumps(data)}],
                      "structuredContent":{"data":data, "execution":{"outcome":"read"}}}
        else:
            raise AssertionError(name)
        return web.json_response(dict(jsonrpc="2.0", id=packet["id"], result=result),
                                 headers={"MCP-Session-Id":"local-test"})

    @asynccontextmanager
    async def serve(self):
        """Подменяет адрес модели, оставляя настоящую передачу JSON через aiohttp."""
        sys.addaudithook(restrict_network)
        app = web.Application()
        app.router.add_post("/model", self.openrouter)
        app.router.add_route("*", "/mcp", self.mcp)
        server = web.AppRunner(app, access_log=None)
        await server.setup()
        site = web.TCPSite(server, "127.0.0.1", 0)
        await site.start()
        base = f"http://127.0.0.1:{server.addresses[0][1]}"
        os.environ["BOT_BUILDER_URL"] = base + "/mcp"
        original = ClientSession._request

        async def route(session, method, url, **kwargs):
            if str(url) == "https://openrouter.ai/api/v1/chat/completions":
                if self.queue and self.queue[0] == "timeout":
                    self.queue.pop(0)
                    raise asyncio.TimeoutError()
                url = base + "/model"
            return await original(session, method, url, **kwargs)

        try:
            with patch.object(ClientSession, "_request", route):
                yield
        finally:
            await server.cleanup()
