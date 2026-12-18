"""@fileoverview Изолированный транспорт MCP с проверкой адресов и ответов."""


class _McpError(Exception):
    """Публичное сообщение без адреса, заголовков и тела запроса."""


async def _mcp_rpc(server, method, params, session):
    """Выполняет запрос к одному серверу. После потери ответа вызов инструмента не повторяется."""
    import asyncio
    import ipaddress
    import json
    import os
    import uuid
    import aiohttp
    from yarl import URL
    from aiohttp import ClientTimeout

    url = URL(server["url"]).with_fragment(None)
    if not url.host or url.scheme not in ("http", "https") or url.user is not None:
        raise _McpError("Некорректный адрес сервера MCP")
    allow_private = os.getenv("MCP_ALLOW_PRIVATE", "false").lower() in ("true", "1", "yes")

    def check_ip(address):
        if not allow_private and not ipaddress.ip_address(address).is_global:
            raise _McpError("Локальный адрес MCP запрещён")

    class Resolver(aiohttp.ThreadedResolver):
        async def resolve(self, *args, **kwargs):
            records = await super().resolve(*args, **kwargs)
            for record in records:
                check_ip(record["host"])
            return records

    if aiohttp.helpers.is_ip_address(url.host):
        check_ip(url.host)
    headers = {"Accept": "application/json, text/event-stream"}
    for key, value in server.get("headers", {}).items():
        if key.lower() not in ("host", "content-length", "transfer-encoding", "connection", "proxy-authorization"):
            headers[key] = value
    max_bytes = 8 << 20

    async def stream(response):
        """Собирает многострочные события, не ожидая закрытия долгоживущего соединения."""
        size, name, lines = 0, "message", []
        async for record in response.content:
            size += len(record)
            if size > max_bytes:
                raise _McpError("Ответ MCP слишком большой")
            line = record.decode().rstrip("\r\n")
            if not line:
                if lines:
                    yield name, "\n".join(lines)
                name, lines, size = "message", [], 0
            elif line.startswith("event:"):
                name = line[6:].strip()
            elif line.startswith("data:"):
                lines.append(line[5:].lstrip())
        if lines:
            yield name, "\n".join(lines)

    async def read_message(events, request_id):
        async for kind, body in events:
            if kind == "message":
                payload = json.loads(body)
                if payload.get("id") == request_id:
                    return payload
        raise _McpError("Потерян ответ MCP")

    connector = aiohttp.TCPConnector(resolver=Resolver(), limit=2)
    async with aiohttp.ClientSession(connector=connector, headers=headers, cookie_jar=aiohttp.DummyCookieJar(),
                                     timeout=ClientTimeout(total=120), max_line_size=max_bytes, read_bufsize=max_bytes // 2) as http:
        events, endpoint = None, url

        async def start_sse():
            nonlocal events, endpoint
            response = await http.get(url, headers={"Accept": "text/event-stream"}, allow_redirects=False)
            if response.status != 200:
                raise _McpError(f"MCP HTTP {response.status}")
            events = stream(response)
            kind, path = await anext(events)
            endpoint = url.join(URL(path))
            if kind != "endpoint" or endpoint.origin() != url.origin() or endpoint.user is not None:
                raise _McpError("Недопустимый адрес событий MCP")
            session.clear()

        async def rpc(name, data):
            packet = {"jsonrpc": "2.0", "method": name, "params": data}
            if name != "notifications/initialized":
                packet["id"] = uuid.uuid4().hex
            async with http.post(endpoint, json=packet, headers=session, allow_redirects=False) as response:
                status = response.status
                if status in (401, 403):
                    session.clear()
                    raise _McpError(f"MCP HTTP {status}. Проверьте авторизацию")
                if not 200 <= status < 300:
                    if name == "initialize" and not events and status in (400, 404, 405, 406, 415):
                        response.release()
                        await start_sse()
                        return await rpc(name, data)
                    if status == 404:
                        session.clear()
                    raise _McpError(f"MCP HTTP {status}")
                if name == "initialize" and response.headers.get("MCP-Session-Id"):
                    session["MCP-Session-Id"] = response.headers["MCP-Session-Id"]
                if "id" not in packet:
                    return
                if events or response.content_type == "text/event-stream":
                    payload = await read_message(events or stream(response), packet["id"])
                else:
                    body = bytearray()
                    async for chunk in response.content.iter_chunked(65536):
                        body.extend(chunk)
                        if len(body) > max_bytes:
                            raise _McpError("Ответ MCP слишком большой")
                    payload = json.loads(body)
                if payload.get("id") != packet["id"] or "result" not in payload:
                    raise _McpError("Ошибка MCP JSON-RPC " + str(int(payload.get("error", {}).get("code", -1))))
                return payload["result"]
        async def initialize():
            result = await rpc("initialize", {
                "protocolVersion": "2025-03-26", "capabilities": {},
                "clientInfo": {"name": "bot-builder-agent", "version": "1.0"},
            })
            session["MCP-Protocol-Version"] = result.get("protocolVersion", "2025-03-26")
            await rpc("notifications/initialized", {})

        if method == "close":
            if session.get("MCP-Session-Id"):
                async with http.delete(url, headers=session, allow_redirects=False):
                    pass
            session.clear()
            return
        try:
            if server.get("transport") == "sse":
                await start_sse()
            if "MCP-Protocol-Version" not in session:
                await initialize()
            if method == "tools/call":
                return await rpc(method, params)
            tools, cursor = [], ""
            for page in range(20):
                result = await rpc("tools/list", {"cursor": cursor} if cursor else {})
                tools.extend(result["tools"])
                if not result.get("nextCursor") or cursor == result["nextCursor"]:
                    break
                cursor = result["nextCursor"]
            return tools
        except BaseException:
            session.clear()
            raise
        finally:
            if events:
                session.clear()
