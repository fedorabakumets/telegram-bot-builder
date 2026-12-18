"""@fileoverview Проверка выбора IP авторизации без сети, секретов и открытия соединений."""

import asyncio
import unittest
from datetime import datetime
from types import SimpleNamespace

from telethon.errors import AuthKeyDuplicatedError, AuthKeyUnregisteredError, FloodWaitError, SessionRevokedError
from telethon.tl.functions.account import GetAuthorizationsRequest
from telethon_broker_connection_info import read_connection_info, unavailable_connection_info


class FakeClient:
    """Имитирует только Telegram RPC, не предоставляя методы подключения клиента."""

    def __init__(self, authorizations=None, error=None):
        """Запоминает управляемый ответ и число обращений к Telegram API."""
        self.authorizations = authorizations or []
        self.error = error
        self.requests = []

    async def __call__(self, request):
        """Возвращает заданный список авторизаций либо поднимает тестовую ошибку."""
        self.requests.append(request)
        if self.error is not None:
            raise self.error
        return SimpleNamespace(authorizations=self.authorizations)


class ConnectionInfoTests(unittest.IsolatedAsyncioTestCase):
    """Проверяет ограниченный контракт и сохранение ошибок жизненного цикла."""

    async def test_selects_current_instead_of_first_and_drops_other_fields(self):
        """Чужой IP, хеш и название устройства не выходят в результат."""
        client = FakeClient([
            SimpleNamespace(current=False, ip="198.51.100.2", hash="чужой хеш"),
            SimpleNamespace(current=True, ip="203.0.113.7", hash="секрет", device_model="устройство"),
        ])
        result = await read_connection_info(client)
        self.assertEqual(set(result), {"state", "ip", "checkedAt", "source"})
        self.assertEqual(result["ip"], "203.0.113.7")
        self.assertEqual(result["state"], "active")
        self.assertEqual(result["source"], "telegram")
        self.assertIsNotNone(datetime.fromisoformat(result["checkedAt"]).tzinfo)
        self.assertEqual(len(client.requests), 1)
        self.assertIsInstance(client.requests[0], GetAuthorizationsRequest)

    async def test_supports_ipv6(self):
        """Проверяет и нормализует полный IPv6 без подмены адресом прокси."""
        client = FakeClient([SimpleNamespace(current=True, ip="2001:0db8:0:0:0:0:0:1")])
        self.assertEqual((await read_connection_info(client))["ip"], "2001:db8::1")

    async def test_missing_ambiguous_and_invalid_addresses_are_unavailable(self):
        """Не подставляет первое устройство и отклоняет неоднозначный либо повреждённый IP."""
        cases = [[], [SimpleNamespace(current=False, ip="203.0.113.1")],
                 [SimpleNamespace(current=True, ip="203.0.113.1")] * 2]
        cases.extend([SimpleNamespace(current=True, ip=value)]
                     for value in ("", "not-an-ip", "1.2.3.999", "fe80::1%eth0", None, 42))
        for authorizations in cases:
            with self.subTest(authorizations=authorizations):
                self.assertEqual(await read_connection_info(FakeClient(authorizations)), unavailable_connection_info())

    async def test_general_failure_does_not_expose_exception_or_break_connection(self):
        """Ошибку необязательного измерения превращает в отсутствие сведений без текста исключения."""
        result = await read_connection_info(FakeClient(error=RuntimeError("пароль и ключ")))
        self.assertEqual(result, unavailable_connection_info())

    async def test_lifecycle_and_flood_errors_propagate(self):
        """Брокер продолжает получать ошибки отзыва авторизации и ограничения запросов."""
        for error in (AuthKeyDuplicatedError(None), AuthKeyUnregisteredError(None),
                      SessionRevokedError(None), FloodWaitError(None, capture=3)):
            with self.subTest(error=type(error).__name__), self.assertRaises(type(error)):
                await read_connection_info(FakeClient(error=error))

    async def test_cancellation_is_not_swallowed(self):
        """Отмена запроса не превращается в успешный ответ без IP."""
        with self.assertRaises(asyncio.CancelledError):
            await read_connection_info(FakeClient(error=asyncio.CancelledError()))


if __name__ == "__main__":
    unittest.main()
