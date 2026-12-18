"""@fileoverview Проверка защищённого HTTP-чтения IP без запуска сессий Telegram."""
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from aiohttp.test_utils import TestClient, TestServer

from telethon_account_broker import build_app
from telethon_broker_clients import BrokerError

SECRET = "synthetic_connection_info_secret_12345"
ACTIVE = {"state": "active", "ip": "203.0.113.7", "checkedAt": "2026-12-13T04:00:00+00:00", "source": "telegram"}


class ConnectionInfoHttpTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет контракт маршрута отдельно от производственного Telegram-клиента."""

    async def asyncSetUp(self):
        """Подменяет брокер и запускает только локальный HTTP-сервер теста."""
        self.broker = SimpleNamespace(connection_info=AsyncMock(return_value=ACTIVE), close=AsyncMock())
        self.factory = Mock(side_effect=AssertionError("Нельзя создавать Telegram-клиента"))
        self.parser = AsyncMock(side_effect=AssertionError("Не нужен разбор секретов"))
        self.blocked = set()
        replacement = patch("telethon_account_broker.TelethonClientBroker", return_value=self.broker)
        replacement.start()
        self.addCleanup(replacement.stop)
        app = build_app(SECRET, self.factory, self.parser, self.blocked)
        self.http = TestClient(TestServer(app))
        await self.http.start_server()
        self.addAsyncCleanup(self.http.close)
        self.headers = {"Authorization": f"Bearer {SECRET}"}

    async def test_authenticated_read_does_not_parse_or_connect(self):
        """Возвращает только контракт IP через существующий брокер без секретов конфигурации."""
        response = await self.http.post("/v1/connection-info", headers=self.headers, json={"accountId": 6})
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.json(), {"result": ACTIVE})
        self.assertEqual(response.headers["Cache-Control"], "private, no-store")
        self.broker.connection_info.assert_awaited_once_with("6", refresh=False)
        self.factory.assert_not_called()
        self.parser.assert_not_awaited()

    async def test_requires_internal_authentication(self):
        """Отказ выдаётся до обращения к состоянию брокера."""
        for headers in ({}, {"Authorization": "Bearer invalid"}):
            response = await self.http.post("/v1/connection-info", headers=headers, json={"accountId": 6})
            self.assertEqual(response.status, 401)
        self.broker.connection_info.assert_not_awaited()

    async def test_refresh_and_inactive_state(self):
        """Передаёт ручное обновление, но не превращает отсутствие клиента в подключение."""
        inactive = {"state": "inactive", "ip": None, "checkedAt": None, "source": "telegram"}
        self.broker.connection_info.return_value = inactive
        response = await self.http.post("/v1/connection-info", headers=self.headers,
                                        json={"accountId": "6", "refresh": True})
        self.assertEqual(await response.json(), {"result": inactive})
        self.broker.connection_info.assert_awaited_once_with("6", refresh=True)
        self.factory.assert_not_called()

    async def test_rejects_secrets_invalid_json_and_non_boolean_refresh(self):
        """Не принимает скрытые параметры подключения и неоднозначные флаги."""
        for document in ({"accountId": 6, "sessionString": "synthetic"}, {"accountId": True},
                         {"accountId": 6, "refresh": 1}, {"accountId": 6, "refresh": None}, []):
            with self.subTest(document=document):
                response = await self.http.post("/v1/connection-info", headers=self.headers, json=document)
                self.assertEqual(response.status, 400)
        response = await self.http.post("/v1/connection-info", headers=self.headers,
                                        data="broken", skip_auto_headers={"Content-Type"})
        self.assertEqual(response.status, 400)
        self.broker.connection_info.assert_not_awaited()
        self.parser.assert_not_awaited()

    async def test_blocked_account_and_safe_failure(self):
        """Не читает заблокированный аккаунт и сохраняет безопасный код ошибки брокера."""
        self.blocked.add("6")
        response = await self.http.post("/v1/connection-info", headers=self.headers, json={"accountId": 6})
        self.assertEqual(response.status, 409)
        self.assertEqual((await response.json())["code"], "ACCOUNT_BLOCKED")
        self.broker.connection_info.assert_not_awaited()
        self.blocked.clear()
        self.broker.connection_info.side_effect = BrokerError("FLOOD_WAIT", "Повторите позже", 429)
        response = await self.http.post("/v1/connection-info", headers=self.headers, json={"accountId": 6})
        self.assertEqual(response.status, 429)
        self.assertEqual((await response.json())["code"], "FLOOD_WAIT")

    async def test_internal_exception_does_not_expose_secret(self):
        """Скрывает внутренние сообщения с возможными приватными данными."""
        self.broker.connection_info.side_effect = RuntimeError("synthetic_private_session")
        response = await self.http.post("/v1/connection-info", headers=self.headers, json={"accountId": 6})
        self.assertEqual(response.status, 500)
        result = await response.json()
        self.assertEqual(result["code"], "BROKER_FAILED")
        self.assertNotIn("synthetic_private_session", str(result))


if __name__ == "__main__":
    unittest.main()
