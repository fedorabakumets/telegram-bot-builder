"""@fileoverview Отключение аккаунта проекта через локальный брокер без обращения к Telegram."""

import asyncio
import unittest
from unittest.mock import AsyncMock

from aiohttp.test_utils import TestClient, TestServer

from telethon_account_broker import build_app
from test_telethon_broker_events import EventClient
from test_telethon_broker_http import ProfileClient, SECRET


class TrackedClient(ProfileClient, EventClient):
    """Имитирует соединение с подписками и отдельно отслеживает недопустимый выход из Telegram."""

    def __init__(self):
        """Создаёт независимые счётчики клиента и набор подписок."""
        ProfileClient.__init__(self)
        EventClient.__init__(self)
        self.log_out = AsyncMock()


class DisconnectTest(unittest.IsolatedAsyncioTestCase):
    """Проверяет границы отключения одной карточки при параллельной работе."""

    async def asyncSetUp(self):
        """Поднимает тестовый HTTP-сервис без реальных сессий."""
        self.clients = []
        self.started = asyncio.Event()
        self.resume = asyncio.Event()

        def create(_config):
            """Регистрирует только фактически созданные соединения."""
            client = TrackedClient()
            self.clients.append(client)
            return client

        async def parse(document):
            """Разделяет вымышленные авторизации по карточкам."""
            if document.get("slow"):
                self.started.set()
                await self.resume.wait()
            return str(document["accountId"]), "config", None

        self.http = TestClient(TestServer(build_app(SECRET, create, parse)))
        self.addAsyncCleanup(self.http.close)
        await self.http.start_server()

    async def post(self, operation, account, **fields):
        """Вызывает только тестовый сервер с внутренним синтетическим секретом."""
        return await self.http.post("/v1/" + operation, headers={"Authorization": f"Bearer {SECRET}"},
                                    json={"accountId": account, **fields})

    async def disconnect(self, account):
        """Проверяет ответ об отключении и возвращает признак наличия клиента."""
        response = await self.post("disconnect", account)
        self.assertEqual(response.status, 200)
        result = await response.json()
        disconnected = result["result"]["disconnected"]
        self.assertIsInstance(disconnected, bool)
        self.assertEqual(result, {"result": {"disconnected": disconnected}})
        return disconnected

    async def test_pause_during_configuration(self):
        """Отложенный запрос не возвращает клиент после паузы, новый запрос разрешён."""
        request = asyncio.create_task(self.post("verify", 1, slow=True))
        await asyncio.wait_for(self.started.wait(), 2)
        self.assertFalse(await self.disconnect(1))
        self.resume.set()
        self.assertEqual((await request).status, 409)
        self.assertEqual(self.clients, [])
        self.assertEqual((await self.post("verify", 1)).status, 200)

    async def test_disconnect_is_local_and_repeatable(self):
        """Повтор безопасен, другая карточка остаётся активной, сессия Telegram не отзывается."""
        self.assertFalse(await self.disconnect(1))
        self.assertEqual(self.clients, [])
        for account in (1, 2):
            self.assertEqual((await self.post("verify", account)).status, 200)
        first, second = self.clients
        self.assertTrue(first.handlers)
        results = await asyncio.gather(self.disconnect(1), self.disconnect("1"))
        self.assertTrue(any(results))
        self.assertFalse(await self.disconnect(1))
        self.assertEqual(first.closes, 1)
        self.assertFalse(first.connected)
        self.assertFalse(first.handlers)
        first.log_out.assert_not_called()
        self.assertTrue(second.connected)
        self.assertTrue(second.handlers)
        self.assertEqual((await self.post("verify", 1)).status, 200)
        self.assertEqual(len(self.clients), 3)
        self.assertTrue(self.clients[-1].connected)

    async def test_unauthorized_or_malformed_disconnect_is_rejected(self):
        """Нельзя закрыть соединение без прав или передав логическое значение вместо номера."""
        self.assertEqual((await self.post("verify", 1)).status, 200)
        denied = await self.http.post("/v1/disconnect", json={"accountId": 1})
        self.assertEqual(denied.status, 401)
        invalid = await self.post("disconnect", True)
        self.assertEqual(invalid.status, 400)
        self.assertEqual((await invalid.json())["code"], "INVALID_ACCOUNT_ID")
        self.assertTrue(self.clients[0].connected)
        self.assertTrue(await self.disconnect(1))

    async def test_failed_disconnect_requires_retry(self):
        """Сбой закрытия виден вызывающей стороне, повтор освобождает тот же клиент."""
        self.assertEqual((await self.post("verify", 5)).status, 200)
        client = self.clients[0]
        client.disconnect_error = True
        try:
            response = await self.post("disconnect", 5)
            self.assertEqual(response.status, 503)
            self.assertEqual((await response.json())["code"], "DISCONNECT_FAILED")
            self.assertTrue(client.connected)
            self.assertEqual((await self.post("verify", 5)).status, 409)
        finally:
            client.disconnect_error = False
        self.assertTrue(await self.disconnect(5))
        self.assertEqual(client.closes, 1)
        self.assertEqual(self.clients, [client])
