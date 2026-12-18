"""@fileoverview Проверка работы ботов во время длительного определения IP сессии."""
import asyncio
import unittest
from unittest.mock import patch

from telethon_broker_clients import TelethonClientBroker
from test_telethon_broker_clients import FakeClient, client_is_open


class ConnectionParallelTest(unittest.IsolatedAsyncioTestCase):
    """Проверяет независимость основного допуска от запроса информации о подключении."""

    async def test_bot_operation_does_not_wait_for_ip_rpc(self):
        """Долгий GetAuthorizations не удерживает блокировку обычных операций бота."""
        client = FakeClient()
        broker = TelethonClientBroker(lambda _config: client)
        await broker.execute('a', 'session', 'config', None, client_is_open)
        started, finish = asyncio.Event(), asyncio.Event()
        async def read(_client):
            """Ждёт внешнего разрешения перед возвратом результата IP."""
            started.set()
            await finish.wait()
            return {"state": "active", "ip": "203.0.113.8", "checkedAt": "2026-12-13T00:00:00Z", "source": "telegram"}
        with patch('telethon_broker_connection_state.read_connection_info', read):
            task = asyncio.create_task(broker.connection_info('a'))
            try:
                await started.wait()
                result = await asyncio.wait_for(
                    broker.execute('a', 'session', 'config', None, client_is_open), timeout=1)
                self.assertTrue(result)
                self.assertFalse(task.done())
                self.assertEqual(client.opens, 1)
            finally:
                finish.set()
                await task
                await broker.close()


if __name__ == '__main__':
    unittest.main()
