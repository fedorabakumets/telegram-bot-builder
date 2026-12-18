"""@fileoverview Проверка метаданных сеансов и чтения только активного клиента."""
import unittest
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from telethon_broker_authorizations import read_authorizations, empty_authorizations
from telethon_broker_clients import TelethonClientBroker
from test_telethon_broker_clients import FakeClient, client_is_open


def session(current=False, ip="", **extra):
    """Создаёт ответ Telegram с секретным полем, которое не должно выйти наружу."""
    return SimpleNamespace(current=current, ip=ip, hash=123456, device_model="PC 64bit",
                           app_name="Приложение", platform="Windows", country="Estonia", region="",
                           date_created=None, date_active=datetime(2026, 12, 13, tzinfo=timezone.utc), **extra)


class AuthorizationsTests(unittest.IsolatedAsyncioTestCase):
    """Сверяет выбор полей, ограничения объёма и безопасный жизненный цикл."""

    async def test_empty_ips_do_not_hide_sessions(self):
        """Сохраняет страну, устройство и даты даже при пустом IP всех авторизаций."""
        client = AsyncMock(return_value=SimpleNamespace(authorizations=[session(), session(True)]))
        result = await read_authorizations(client)
        self.assertEqual(result['state'], 'active')
        self.assertEqual(result['total'], 2)
        self.assertTrue(result['sessions'][0]['current'])
        self.assertEqual(result['sessions'][0]['country'], 'Estonia')
        self.assertIsNone(result['sessions'][0]['ip'])
        self.assertNotIn('hash', result['sessions'][0])
        self.assertEqual(len(result['sessions'][0]), 10)
        self.assertIsNone(result['sessions'][0]['id'])
        self.assertEqual(len(result['sessions'][1]['id']), 64)

    async def test_ip_validation_and_bounded_list(self):
        """Принимает IPv6, отбрасывает область IPv6 и ограничивает размер выдачи."""
        client = AsyncMock(return_value=SimpleNamespace(authorizations=[
            session(True, '2001:0db8::1'), session(False, 'fe80::1%eth0'), *[session() for _ in range(300)]]))
        result = await read_authorizations(client)
        self.assertEqual(result['sessions'][0]['ip'], '2001:db8::1')
        self.assertIsNone(result['sessions'][1]['ip'])
        self.assertEqual(result['total'], 302)
        self.assertEqual(len(result['sessions']), 256)

    async def test_inactive_never_opens_and_cache_clears(self):
        """Проверяет отсутствие скрытого подключения и сброс списка при закрытии клиента."""
        client = FakeClient()
        broker = TelethonClientBroker(lambda _config: client)
        self.assertEqual(await broker.authorizations('a'), empty_authorizations('inactive'))
        self.assertEqual(client.opens, 0)
        await broker.execute('a', 'fingerprint', 'config', None, client_is_open)
        reader = AsyncMock(return_value={'state': 'active', 'sessions': [], 'total': 0,
                                         'checkedAt': '2026-12-13T00:00:00Z', 'source': 'telegram'})
        with patch('telethon_broker_clients.read_authorizations', reader):
            await broker.authorizations('a')
            await broker.authorizations('a')
            self.assertEqual(reader.await_count, 1)
            await broker.authorizations('a', refresh=True)
            self.assertEqual(reader.await_count, 2)
        await broker.disconnect('a')
        self.assertNotIn('a', broker.authorization_snapshots)
        self.assertEqual(client.opens, 1)


if __name__ == '__main__':
    unittest.main()
