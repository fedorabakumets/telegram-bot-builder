"""@fileoverview Локальный OAuth без обращений к внешним сервисам и реальных секретов."""
import asyncio
import base64
import hashlib
import os
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch, AsyncMock
from aiohttp import web, ClientSession
from yarl import URL


class OAuthTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет встроенные шаги на изолированном сервере текущего процесса."""

    async def asyncSetUp(self):
        """Запускает локальный сервер метаданных и выдачи тестовых токенов."""
        root = Path(__file__).resolve().parents[1]
        self.data = {}
        self.ns = {"dp": SimpleNamespace(workflow_data=self.data), "_McpError": ValueError}
        for path in ("mcp_steps/oauth_refresh.py", "oauth_steps/discover.py", "oauth_steps/listener.py"):
            exec((root / path).read_text(encoding="utf-8-sig"), self.ns)
        self.forms, self.registration, self.extra = [], [], {}
        app = web.Application()
        app.router.add_route("*", "/{tail:.*}", self.respond)
        self.runner = web.AppRunner(app, access_log=None)
        await self.runner.setup()
        await web.TCPSite(self.runner, "127.0.0.1", 0).start()
        self.base = "http://127.0.0.1:" + str(self.runner.addresses[0][1])
        self.server = dict(url=self.base + "/mcp", id="1", oauth={})
        self.session = {"servers": [self.server]}
        self.data["agent_sessions"] = {123: self.session}
        self.notify, self.save = AsyncMock(), AsyncMock()
        self.env = patch.dict(os.environ, MCP_ALLOW_PRIVATE="true", OAUTH_PUBLIC_URL=self.base,
                              OAUTH_LISTEN="127.0.0.1:0")
        self.env.start()

    async def asyncTearDown(self):
        """Удаляет все ожидания и закрывает оба HTTP-слушателя."""
        self.env.stop()
        for item in self.data.get("oauth_pending", {}).values():
            item["timer"].cancel()
        if self.data.get("oauth_listener"):
            await self.data["oauth_listener"].cleanup()
        await self.runner.cleanup()

    async def respond(self, request):
        """Возвращает предопределённые ответы OAuth и запоминает отправленные формы."""
        if request.path.endswith("oauth-protected-resource/mcp"):
            return web.json_response(dict(resource=self.base + "/mcp", authorization_servers=[self.base], **self.extra))
        if request.path.endswith("oauth-authorization-server"):
            return web.json_response(dict(issuer=self.base, authorization_endpoint=self.base + "/authorize",
                token_endpoint=self.base + "/token", registration_endpoint=self.base + "/register",
                scopes_supported=["mcp", "offline_access"], code_challenge_methods_supported=["S256"]))
        if request.path == "/register":
            self.registration.append(await request.json())
            return web.json_response(dict(client_id="dyn", client_secret="sample"), status=201)
        if request.path == "/token":
            self.forms.append(dict(await request.post()))
            return web.json_response(dict(access_token="sample"+str(len(self.forms)), expires_in=180, refresh_token="ref"))
        return web.Response(status=404)

    async def begin(self):
        """Запрашивает ссылку и возвращает параметры авторизации."""
        link = await self.ns["_oauth_begin"](self.data, 123, self.session, self.server, self.notify, self.save)
        return URL(link).query

    async def callback(self, **params):
        """Имитирует возврат браузера на одноразовую ссылку."""
        port = self.data["oauth_listener"].addresses[0][1]
        async with ClientSession() as client:
            async with client.get(f"http://127.0.0.1:{port}/oauth/callback", params=params) as res:
                return res.status

    async def test_registration_exchange_refresh(self):
        """Проверяет S256, однократное использование кода и конкурентное продление."""
        q = await self.begin()
        self.assertEqual(self.registration[0]["redirect_uris"], [self.base+"/oauth/callback"])
        self.assertEqual(q["scope"], "mcp offline_access")
        self.assertEqual(q["code_challenge_method"], "S256")
        self.assertEqual(await self.callback(state="other", code="ok"), 400)
        for status in (200, 400):
            self.assertEqual(await self.callback(state=q["state"], code="ok", iss=self.base), status)
        self.assertEqual(len(self.forms), 1)
        self.save.assert_awaited_once()
        challenge = hashlib.sha256(self.forms[0]["code_verifier"].encode()).digest()
        self.assertEqual(base64.urlsafe_b64encode(challenge).decode().rstrip("="), q["code_challenge"])
        self.server["oauth"]["expires_at"] = 1
        await asyncio.gather(*(self.ns["_oauth_refresh"](self.server) for _ in range(4)))
        self.assertEqual(len(self.forms), 2)
        self.assertEqual(self.forms[1]["resource"], self.server["url"])
        self.assertEqual(self.forms[1]["grant_type"], "refresh_token")
        self.assertEqual(self.server["token"], "sample2")

    async def test_ownership_and_issuer(self):
        """Меняет владельца и издателя и проверяет отсутствие обмена кода."""
        self.server["oauth"] = dict(client_id="pre", client_secret="key")
        q = await self.begin()
        self.assertEqual(q["client_id"], "pre")
        self.assertFalse(self.registration)
        self.assertEqual(await self.callback(state=q["state"], code="ok", iss="other"), 400)
        other = await self.begin()
        self.data["agent_sessions"].clear()
        self.assertEqual(await self.callback(state=other["state"], code="ok"), 400)
        self.assertFalse(self.forms)

    async def test_reject_unsupported(self):
        """Проверяет отказ при обязательной привязке токена и локальном адресе."""
        for flag in ("dpop_bound_access_tokens_required", "tls_client_certificate_bound_access_tokens"):
            self.extra = {flag: True}
            with self.assertRaises(self.ns["_OAuthError"]):
                await self.begin()
        self.extra.clear()
        with patch.dict(os.environ, MCP_ALLOW_PRIVATE="false"), self.assertRaises(self.ns["_OAuthError"]):
            await self.begin()
        self.assertFalse(self.registration)

    async def test_no_sensitive_query_or_rebound_issuer(self):
        """Секреты из URL и клиентские реквизиты не попадают в ссылку входа."""
        self.server["url"] = self.base + "/mcp?key=fixture-secret"
        with self.assertRaises(self.ns["_OAuthError"]):
            await self.begin()
        self.server["url"] = self.base + "/mcp"
        with patch.dict(os.environ, OAUTH_PUBLIC_URL=self.base + "?key=fixture-secret"):
            with self.assertRaises(self.ns["_OAuthError"]):
                await self.begin()
        self.server["oauth"] = dict(client_id="known", client_secret="fixture-secret", issuer="https://other.invalid")
        with self.assertRaises(self.ns["_OAuthError"]):
            await self.begin()
        self.server["oauth"] = dict(client_id="echo-fixture-secret", client_secret="fixture-secret")
        with self.assertRaises(self.ns["_OAuthError"]):
            await self.begin()
        self.assertFalse(self.forms)
        self.assertFalse(self.registration)

    async def test_concurrent_replacement(self):
        """Новый вход отменяет прежний обмен, включая уже начатый запрос токена."""
        first = await self.begin()
        waiting, release = asyncio.Event(), asyncio.Event()
        exchange = self.ns["_oauth_tokens"]

        async def hold(*args):
            """Задерживает старый обмен до получения новой одноразовой ссылки."""
            waiting.set()
            await release.wait()
            return await exchange(*args)

        self.ns["_oauth_tokens"] = hold
        task = asyncio.create_task(self.callback(state=first["state"], code="first"))
        await asyncio.wait_for(waiting.wait(), 3)
        latest = await self.begin()
        release.set()
        self.assertEqual(await task, 400)
        self.assertNotIn("token", self.server)
        self.session["mcp_approval"] = {"id": 13}
        self.assertEqual(await self.callback(state=latest["state"], code="latest"), 200)
        self.assertNotIn("mcp_approval", self.session)
        self.save.assert_awaited_once()

    async def test_duplicate_parameters(self):
        """Не обменивает неоднозначный код или запрос с пустым параметром ошибки."""
        state = (await self.begin())["state"]
        self.assertEqual(await self.callback(state=state, code=["one", "two"]), 400)
        self.assertEqual(await self.callback(state=state, code="one", error=""), 400)
        self.assertFalse(self.forms)
